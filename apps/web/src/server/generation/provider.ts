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
  baseURL?: string;
  timeoutMs: number;
  maxOutputTokens: number;
}

/** Google's OpenAI-compatible endpoint. It speaks Chat Completions, not the Responses API. */
export const GEMINI_BASE_URL = "https://generativelanguage.googleapis.com/v1beta/openai/";

const RESPONSE_FORMAT = zodResponseFormat(ModelOutput, "component");
const SCHEMA_TEXT = JSON.stringify(RESPONSE_FORMAT.json_schema.schema);

export function createGeminiProvider(options: GeminiProviderOptions): ModelProvider {
  const client = new OpenAI({
    apiKey: options.apiKey,
    baseURL: options.baseURL ?? GEMINI_BASE_URL,
    timeout: options.timeoutMs,
    maxRetries: 0,
  });
  // Set when the endpoint refuses the JSON schema; later calls then ask for plain JSON mode
  // with the schema in the instructions, and the pipeline still validates the answer.
  let schemaRefused = false;

  async function call(request: ProviderRequest, jsonMode: boolean, signal?: AbortSignal) {
    const text = request.retryNote ? `${request.user}\n\n${request.retryNote}` : request.user;
    return client.chat.completions.create(
      {
        model: options.model,
        messages: [
          {
            role: "system",
            content: jsonMode
              ? `${request.system}\n\nThe JSON object must follow this JSON schema:\n${SCHEMA_TEXT}`
              : request.system,
          },
          {
            role: "user",
            content: [
              { type: "text", text },
              { type: "image_url", image_url: { url: request.imageDataUrl } },
            ],
          },
        ],
        response_format: jsonMode ? { type: "json_object" } : RESPONSE_FORMAT,
        max_tokens: options.maxOutputTokens,
      },
      { signal },
    );
  }

  return {
    async generate(request, signal) {
      try {
        let completion;
        try {
          completion = await call(request, schemaRefused, signal);
        } catch (err) {
          if (schemaRefused || !(err instanceof OpenAI.BadRequestError)) throw err;
          schemaRefused = true;
          completion = await call(request, true, signal);
        }
        const choice = completion.choices[0];
        return {
          text: choice?.message.content ?? "",
          incomplete: choice?.finish_reason === "length",
          usage: {
            inputTokens: completion.usage?.prompt_tokens ?? 0,
            cachedInputTokens: completion.usage?.prompt_tokens_details?.cached_tokens ?? 0,
            outputTokens: completion.usage?.completion_tokens ?? 0,
          },
        };
      } catch (err) {
        if (err instanceof OpenAI.APIConnectionTimeoutError) {
          throw new ProviderTimeoutError("The model did not answer in time");
        }
        if (err instanceof OpenAI.APIError) {
          throw new ProviderError(`Gemini returned status ${err.status ?? "unknown"}`);
        }
        throw new ProviderError(err instanceof Error ? err.name : "Unknown provider error");
      }
    },
  };
}
