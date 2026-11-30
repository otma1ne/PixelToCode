import { ModelOutput } from "@pixeltocode/schema";
import OpenAI from "openai";
import { zodResponseFormat, zodTextFormat } from "openai/helpers/zod";

export interface ProviderRequest {
  system: string;
  user: string;
  imageDataUrl: string;
  /** Extra text for a second attempt. */
  retryNote?: string;
}

export interface ProviderUsage {
  inputTokens: number;
  cachedInputTokens: number;
  outputTokens: number;
}

export interface ProviderResponse {
  text: string;
  usage: ProviderUsage;
  /** True when the answer was cut, for example by the output token limit. */
  incomplete: boolean;
}

export class ProviderTimeoutError extends Error {}
export class ProviderError extends Error {}
/** The model service is overloaded or rate limited: worth trying again a bit later. */
export class ProviderBusyError extends ProviderError {}

/** The one interface the pipeline knows. Implemented for OpenAI and Google Gemini. */
export interface ModelProvider {
  generate(request: ProviderRequest, signal?: AbortSignal): Promise<ProviderResponse>;
}

export interface OpenAIProviderOptions {
  apiKey: string;
  model: string;
  baseURL?: string;
  timeoutMs: number;
  maxOutputTokens: number;
}

const FORMAT = zodTextFormat(ModelOutput, "component");

export function createOpenAIProvider(options: OpenAIProviderOptions): ModelProvider {
  const client = new OpenAI({
    apiKey: options.apiKey,
    baseURL: options.baseURL,
    timeout: options.timeoutMs,
    maxRetries: 0,
  });

  return {
    async generate(request, signal) {
      try {
        const response = await client.responses.create(
          {
            model: options.model,
            instructions: request.system,
            input: [
              {
                role: "user",
                content: [
                  {
                    type: "input_text",
                    text: request.retryNote
                      ? `${request.user}\n\n${request.retryNote}`
                      : request.user,
                  },
                  { type: "input_image", image_url: request.imageDataUrl, detail: "high" },
                ],
              },
            ],
            text: { format: FORMAT },
            max_output_tokens: options.maxOutputTokens,
            // Screenshots and code are not kept on OpenAI's side for later retrieval.
            store: false,
          },
          { signal },
        );
        return {
          text: response.output_text,
          incomplete: response.status === "incomplete",
          usage: {
            inputTokens: response.usage?.input_tokens ?? 0,
            cachedInputTokens: response.usage?.input_tokens_details?.cached_tokens ?? 0,
            outputTokens: response.usage?.output_tokens ?? 0,
          },
        };
      } catch (err) {
        if (err instanceof OpenAI.APIConnectionTimeoutError) {
          throw new ProviderTimeoutError("The model did not answer in time");
        }
        if (err instanceof OpenAI.APIError && BUSY_STATUSES.has(err.status ?? 0)) {
          throw new ProviderBusyError(`OpenAI returned status ${err.status}`);
        }
        if (err instanceof OpenAI.APIError) {
          // Only the status is kept: the raw message can echo request details.
          throw new ProviderError(`OpenAI returned status ${err.status ?? "unknown"}`);
        }
        throw new ProviderError(err instanceof Error ? err.name : "Unknown provider error");
      }
    },
  };
}

export interface GeminiProviderOptions {
  apiKey: string;
  model: string;
  /** Tried in order when the main model is busy (429, 500, 503, 504) and stays busy after a retry. */
  fallbackModels?: string[];
  reasoningEffort: "none" | "low" | "medium" | "high";
  /** Send the JSON schema as a decoding constraint. Off by default: it made free-tier calls hang. */
  strictSchema: boolean;
  baseURL?: string;
  /** Total time for one generate call, retries and fallbacks included. */
  timeoutMs: number;
  maxOutputTokens: number;
  /**
   * Time limit of one call to the main model when fallback models are set, so a call that hangs
   * still leaves time for a fallback. Default 50 s.
   */
  mainTimeoutMs?: number;
  /** Pause before the main model is tried again. Tests set it to 0. */
  busyRetryDelayMs?: number;
}

/** Statuses that mean "overloaded or rate limited, try again later". */
const BUSY_STATUSES = new Set([429, 500, 503, 504]);
/** A retry or fallback starts only when at least this much of the time budget is left. */
const MIN_ATTEMPT_MS = 15_000;

/** Google's own Gemini API (generateContent). */
export const GEMINI_BASE_URL = "https://generativelanguage.googleapis.com/v1beta";

const OUTPUT_SCHEMA = zodResponseFormat(ModelOutput, "component").json_schema.schema;
const SCHEMA_TEXT = JSON.stringify(OUTPUT_SCHEMA);
const THINKING_LEVEL = { none: "minimal", low: "low", medium: "medium", high: "high" } as const;

interface GeminiAnswer {
  candidates?: {
    content?: { parts?: { text?: string; thought?: boolean }[] };
    finishReason?: string;
  }[];
  usageMetadata?: {
    promptTokenCount?: number;
    cachedContentTokenCount?: number;
    candidatesTokenCount?: number;
    thoughtsTokenCount?: number;
  };
}

class GeminiHttpError extends Error {
  constructor(
    readonly status: number,
    readonly detail: string,
  ) {
    super(`Gemini returned status ${status}`);
  }
}

export function createGeminiProvider(options: GeminiProviderOptions): ModelProvider {
  const base = options.baseURL ?? GEMINI_BASE_URL;
  const fallbacks = [...new Set(options.fallbackModels ?? [])].filter((m) => m !== options.model);
  // The main model, the main model again after a pause, then each fallback model.
  const plan = [options.model, options.model, ...fallbacks];
  const retryDelay = options.busyRetryDelayMs ?? 2_000;
  const mainTimeout = options.mainTimeoutMs ?? 50_000;
  // By default the schema goes in the instructions and Gemini is asked for plain JSON; the
  // pipeline validates the answer and retries once. With strictSchema, the schema constrains
  // decoding, and a refused request shape falls back to the plain form.
  let simple = !options.strictSchema;

  async function call(
    model: string,
    request: ProviderRequest,
    plain: boolean,
    timeoutMs: number,
    signal?: AbortSignal,
  ) {
    const comma = request.imageDataUrl.indexOf(",");
    const mimeType = request.imageDataUrl.slice(5, request.imageDataUrl.indexOf(";"));
    const text = request.retryNote ? `${request.user}\n\n${request.retryNote}` : request.user;
    const body = {
      systemInstruction: {
        parts: [
          {
            text: plain
              ? `${request.system}\n\nThe JSON object must follow this JSON schema:\n${SCHEMA_TEXT}`
              : request.system,
          },
        ],
      },
      contents: [
        {
          role: "user",
          parts: [
            { text },
            { inlineData: { mimeType, data: request.imageDataUrl.slice(comma + 1) } },
          ],
        },
      ],
      generationConfig: {
        responseMimeType: "application/json",
        maxOutputTokens: options.maxOutputTokens,
        thinkingConfig: { thinkingLevel: THINKING_LEVEL[options.reasoningEffort] },
        ...(plain ? {} : { responseJsonSchema: OUTPUT_SCHEMA }),
      },
    };
    const timeout = AbortSignal.timeout(timeoutMs);
    const res = await fetch(`${base}/models/${encodeURIComponent(model)}:generateContent`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-goog-api-key": options.apiKey },
      body: JSON.stringify(body),
      signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
    });
    if (!res.ok) {
      let detail = res.statusText;
      try {
        const err = (await res.json()) as { error?: { message?: string } };
        detail = err.error?.message ?? detail;
      } catch {
        // Keep the status text.
      }
      throw new GeminiHttpError(res.status, detail);
    }
    return (await res.json()) as GeminiAnswer;
  }

  async function callModel(
    model: string,
    request: ProviderRequest,
    timeoutMs: number,
    signal?: AbortSignal,
  ) {
    try {
      return await call(model, request, simple, timeoutMs, signal);
    } catch (err) {
      if (simple || !(err instanceof GeminiHttpError) || err.status !== 400) throw err;
      logGeminiError(model, err.status, err.detail, "retrying with plain JSON");
      simple = true;
      return await call(model, request, true, timeoutMs, signal);
    }
  }

  async function answerWithRetries(request: ProviderRequest, signal?: AbortSignal) {
    const deadline = Date.now() + options.timeoutMs;
    let busy: GeminiHttpError | null = null;
    // Why the previous attempt failed: an HTTP status, or "timeout".
    let lastFailure: number | "timeout" | null = null;
    for (let i = 0; i < plan.length; i++) {
      const model = plan[i] as string;
      if (i > 0) {
        // A quota (429) or a model that did not answer at all: trying it again right away does not help.
        if (i === 1 && (lastFailure === 429 || lastFailure === "timeout")) continue;
        const wait = i === 1 ? retryDelay : 0;
        if (deadline - Date.now() - wait < MIN_ATTEMPT_MS) break;
        if (wait > 0) await sleep(wait, signal);
      }
      const remaining = deadline - Date.now();
      // The main model gets part of the budget, so a hanging call leaves time for a fallback.
      const limit = i < 2 && fallbacks.length > 0 ? Math.min(remaining, mainTimeout) : remaining;
      const next = plan[i + 1];
      try {
        return await callModel(model, request, limit, signal);
      } catch (err) {
        if (err instanceof Error && err.name === "TimeoutError" && !signal?.aborted) {
          logGeminiError(
            model,
            null,
            `no answer after ${limit} ms`,
            next ? `trying ${next}` : "failed",
          );
          lastFailure = "timeout";
          continue;
        }
        if (!(err instanceof GeminiHttpError)) throw err;
        // A fallback model the key cannot use is skipped.
        const skippable = BUSY_STATUSES.has(err.status) || (i >= 2 && err.status === 404);
        if (!skippable) throw err;
        logGeminiError(model, err.status, err.detail, next ? `trying ${next}` : "failed");
        lastFailure = err.status;
        if (BUSY_STATUSES.has(err.status)) busy = err;
      }
    }
    if (busy) throw new ProviderBusyError(busy.message);
    throw new ProviderTimeoutError("The model did not answer in time");
  }

  return {
    async generate(request, signal) {
      try {
        const answer = await answerWithRetries(request, signal);
        const candidate = answer.candidates?.[0];
        const usage = answer.usageMetadata;
        return {
          text: (candidate?.content?.parts ?? [])
            .filter((p) => !p.thought && typeof p.text === "string")
            .map((p) => p.text)
            .join(""),
          incomplete: candidate?.finishReason === "MAX_TOKENS",
          usage: {
            inputTokens: usage?.promptTokenCount ?? 0,
            cachedInputTokens: usage?.cachedContentTokenCount ?? 0,
            // Thinking tokens are billed as output.
            outputTokens: (usage?.candidatesTokenCount ?? 0) + (usage?.thoughtsTokenCount ?? 0),
          },
        };
      } catch (err) {
        if (err instanceof ProviderError || err instanceof ProviderTimeoutError) throw err;
        if (err instanceof Error && err.name === "TimeoutError") {
          logGeminiError(options.model, null, `no answer after ${options.timeoutMs} ms`, "failed");
          throw new ProviderTimeoutError("The model did not answer in time");
        }
        if (err instanceof GeminiHttpError) {
          logGeminiError(options.model, err.status, err.detail, "failed");
          throw new ProviderError(err.message);
        }
        const message = err instanceof Error ? `${err.name}: ${err.message}` : "unknown";
        logGeminiError(options.model, null, message, "failed");
        throw new ProviderError(err instanceof Error ? err.name : "Unknown provider error");
      }
    },
  };
}

/** Waits, but stops early when the request is cancelled. */
function sleep(ms: number, signal?: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    if (signal?.aborted) return reject(signal.reason);
    const done = () => {
      signal?.removeEventListener("abort", stop);
      resolve();
    };
    const timer = setTimeout(done, ms);
    const stop = () => {
      clearTimeout(timer);
      reject(signal?.reason);
    };
    signal?.addEventListener("abort", stop, { once: true });
  });
}

/**
 * Server log only, never sent to the browser. Google's error messages name the cause
 * (unknown model, quota, invalid key) and do not contain the key or the request content.
 */
function logGeminiError(model: string, status: number | null, message: string, outcome: string) {
  console.error(
    JSON.stringify({
      event: "provider_error",
      provider: "gemini",
      model,
      outcome,
      status,
      message: message.slice(0, 300),
    }),
  );
}
