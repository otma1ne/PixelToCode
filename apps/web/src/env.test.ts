import { describe, expect, it } from "vitest";
import { parseServerEnv } from "./env";

describe("parseServerEnv", () => {
  it("applies the default limits", () => {
    const env = parseServerEnv({});
    expect(env.MONTHLY_BUDGET_USD).toBe(18);
    expect(env.DAILY_GENERATIONS_PER_VISITOR).toBe(5);
  });

  it("uses OpenAI by default and free Gemini prices", () => {
    const env = parseServerEnv({});
    expect(env.MODEL_PROVIDER).toBe("openai");
    expect(env.GEMINI_PRICE_INPUT_PER_MTOK).toBe(0);
    expect(() => parseServerEnv({ MODEL_PROVIDER: "other" })).toThrow("MODEL_PROVIDER");
  });

  it("treats blank values as not set", () => {
    const env = parseServerEnv({
      MODEL_PROVIDER: "gemini",
      GEMINI_API_KEY: "key",
      OPENAI_API_KEY: "",
      OPENAI_PRICE_INPUT_PER_MTOK: "",
      UPSTASH_REDIS_REST_URL: "",
      IP_HASH_SALT: " ",
      MONTHLY_BUDGET_USD: "",
    });
    expect(env.OPENAI_API_KEY).toBeUndefined();
    expect(env.UPSTASH_REDIS_REST_URL).toBeUndefined();
    expect(env.MONTHLY_BUDGET_USD).toBe(18);
  });

  it("rejects an invalid Redis URL without echoing its value", () => {
    expect(() => parseServerEnv({ UPSTASH_REDIS_REST_URL: "secret-not-a-url" })).toThrow(
      "Invalid server environment: UPSTASH_REDIS_REST_URL",
    );
  });
});
