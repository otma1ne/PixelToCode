import { z } from "zod";

const flag = z
  .enum(["1", "0", "true", "false"])
  .optional()
  .transform((v) => v === "1" || v === "true");

/**
 * Server environment, validated once. Import it only from server code (route handlers and the
 * generation pipeline). The generation route reports "not_configured" when a value it needs is missing.
 */
const ServerEnv = z.object({
  /** Which model service generates the code. Gemini has a free tier, OpenAI is paid. */
  MODEL_PROVIDER: z.enum(["openai", "gemini"]).default("openai"),

  OPENAI_API_KEY: z.string().min(1).optional(),
  OPENAI_MODEL: z.string().min(1).optional(),
  /** Points the client at another endpoint; used by the end-to-end tests. */
  OPENAI_BASE_URL: z.url().optional(),
  /** USD per million tokens for OPENAI_MODEL, from the OpenAI pricing page. */
  OPENAI_PRICE_INPUT_PER_MTOK: z.coerce.number().positive().optional(),
  OPENAI_PRICE_CACHED_INPUT_PER_MTOK: z.coerce.number().nonnegative().optional(),
  OPENAI_PRICE_OUTPUT_PER_MTOK: z.coerce.number().positive().optional(),
  /** Output token cap and timeout of one model call. Used by both providers. */
  OPENAI_MAX_OUTPUT_TOKENS: z.coerce.number().int().positive().default(16_000),
  OPENAI_TIMEOUT_MS: z.coerce.number().int().positive().default(50_000),

  /** Google Gemini, through its own API (generateContent). Key from https://aistudio.google.com/apikey */
  GEMINI_API_KEY: z.string().min(1).optional(),
  GEMINI_MODEL: z.string().min(1).default("gemini-3.5-flash"),
  /** Models tried in order when GEMINI_MODEL stays busy (503), hits its quota (429) or does not answer in time. Comma separated. */
  GEMINI_FALLBACK_MODELS: z
    .string()
    .default("gemini-flash-lite-latest,gemini-3.5-flash-lite,gemini-3-flash-preview")
    .transform((v) =>
      v
        .split(",")
        .map((m) => m.trim())
        .filter(Boolean),
    ),
  /** Thinking effort. Higher is slower; "none" (minimal thinking) keeps a generation well under the timeout. */
  GEMINI_REASONING_EFFORT: z.enum(["none", "low", "medium", "high"]).default("none"),
  /** Gemini Flash on the free tier is slower than OpenAI; fits within the route's 120 s limit. */
  /** Constrain Gemini's output with the JSON schema ("1" or "true"). Off: the schema goes in the instructions. */
  GEMINI_STRICT_SCHEMA: flag,
  /** Time limit of one call to GEMINI_MODEL when fallbacks are set, so a hanging call leaves time for them. */
  GEMINI_MAIN_TIMEOUT_MS: z.coerce.number().int().positive().default(50_000),
  /** Total time for one model call, retries and fallback models included. */
  GEMINI_TIMEOUT_MS: z.coerce.number().int().positive().default(110_000),
  /** Points the client at another endpoint; used by tests. */
  GEMINI_BASE_URL: z.url().optional(),
  /** USD per million tokens. 0 (the default) on the free tier. */
  GEMINI_PRICE_INPUT_PER_MTOK: z.coerce.number().nonnegative().default(0),
  GEMINI_PRICE_OUTPUT_PER_MTOK: z.coerce.number().nonnegative().default(0),

  UPSTASH_REDIS_REST_URL: z.url().optional(),
  UPSTASH_REDIS_REST_TOKEN: z.string().min(1).optional(),
  /** Lets a production build run with in-memory limits (local end-to-end tests only). */
  ALLOW_MEMORY_LIMITS: flag,
  IP_HASH_SALT: z.string().min(16).optional(),
  MONTHLY_BUDGET_USD: z.coerce.number().positive().default(18),
  DAILY_GENERATIONS_PER_VISITOR: z.coerce.number().int().positive().default(5),
  GENERATIONS_PER_MINUTE: z.coerce.number().int().positive().default(3),
  /** Extra origins allowed to call the API, comma separated. The app's own origin is always allowed. */
  ALLOWED_ORIGINS: z.string().optional(),
});

const PublicEnv = z.object({
  NEXT_PUBLIC_PREVIEW_ORIGIN: z.url().default("http://localhost:4100"),
});

export type ServerEnv = z.infer<typeof ServerEnv>;
export type PublicEnv = z.infer<typeof PublicEnv>;

export function parseServerEnv(source: Record<string, string | undefined>): ServerEnv {
  // A line left blank in an env file (`NAME=`) means "not set", not an empty value.
  const set = Object.fromEntries(
    Object.entries(source).filter(([, v]) => v !== undefined && v.trim() !== ""),
  );
  const result = ServerEnv.safeParse(set);
  if (!result.success) {
    const names = result.error.issues.map((i) => i.path.join(".")).join(", ");
    throw new Error(`Invalid server environment: ${names}`);
  }
  return result.data;
}

export const publicEnv: PublicEnv = PublicEnv.parse({
  NEXT_PUBLIC_PREVIEW_ORIGIN: process.env.NEXT_PUBLIC_PREVIEW_ORIGIN,
});
