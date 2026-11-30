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
  reasoningEffort: "none" | "low" | "medium" | "high";
  /** Send the JSON schema as a decoding constraint. Off by default: it made free-tier calls hang. */
  strictSchema: boolean;
  baseURL?: string;
  timeoutMs: number;
  maxOutputTokens: number;
}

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
  const url = `${options.baseURL ?? GEMINI_BASE_URL}/models/${encodeURIComponent(options.model)}:generateContent`;
  // By default the schema goes in the instructions and Gemini is asked for plain JSON; the
  // pipeline validates the answer and retries once. With strictSchema, the schema constrains
  // decoding, and a refused request shape falls back to the plain form.
  let simple = !options.strictSchema;
  const log = (status: number | null, message: string, outcome: string) =>
    logGeminiError(options.model, status, message, outcome);

  async function call(request: ProviderRequest, plain: boolean, signal?: AbortSignal) {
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
    const timeout = AbortSignal.timeout(options.timeoutMs);
    const res = await fetch(url, {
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

  return {
    async generate(request, signal) {
      try {
        let answer: GeminiAnswer;
        try {
          answer = await call(request, simple, signal);
        } catch (err) {
          if (simple || !(err instanceof GeminiHttpError) || err.status !== 400) throw err;
          log(err.status, err.detail, "retrying with plain JSON");
          simple = true;
          answer = await call(request, true, signal);
        }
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
        if (err instanceof Error && err.name === "TimeoutError") {
          log(null, `no answer after ${options.timeoutMs} ms`, "failed");
          throw new ProviderTimeoutError("The model did not answer in time");
        }
        if (err instanceof GeminiHttpError) {
          log(err.status, err.detail, "failed");
          throw new ProviderError(err.message);
        }
        log(null, err instanceof Error ? `${err.name}: ${err.message}` : "unknown", "failed");
        throw new ProviderError(err instanceof Error ? err.name : "Unknown provider error");
      }
    },
  };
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
