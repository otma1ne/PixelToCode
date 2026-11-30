import { afterEach, describe, expect, it, vi } from "vitest";
import { createGeminiProvider, ProviderBusyError, ProviderError } from "./provider";

const REQUEST = { system: "s", user: "u", imageDataUrl: "data:image/png;base64,AAAA" };

function answer() {
  return Response.json({
    candidates: [{ content: { parts: [{ text: "{}" }] }, finishReason: "STOP" }],
    usageMetadata: { promptTokenCount: 1, candidatesTokenCount: 1 },
  });
}

function failure(status: number) {
  return Response.json({ error: { message: `status ${status}` } }, { status });
}

/** Answers each call with the next status (200 = a normal answer) and records the model called. */
function fakeFetch(statuses: number[]) {
  const models: string[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) => {
      models.push(url.slice(url.lastIndexOf("/") + 1, url.indexOf(":generateContent")));
      const status = statuses.shift() ?? 200;
      return status === 200 ? answer() : failure(status);
    }),
  );
  return models;
}

function provider(timeoutMs = 60_000) {
  return createGeminiProvider({
    apiKey: "test",
    model: "main",
    fallbackModels: ["lite", "preview", "main"],
    reasoningEffort: "none",
    strictSchema: false,
    timeoutMs,
    maxOutputTokens: 100,
    busyRetryDelayMs: 0,
  });
}

describe("Gemini provider when the model is busy", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });
  vi.spyOn(console, "error").mockImplementation(() => {});

  it("retries the main model once after a 503", async () => {
    const models = fakeFetch([503, 200]);
    await expect(provider().generate(REQUEST)).resolves.toMatchObject({ text: "{}" });
    expect(models).toEqual(["main", "main"]);
  });

  it("moves to the fallback models when the main one stays busy", async () => {
    const models = fakeFetch([503, 503, 200]);
    await expect(provider().generate(REQUEST)).resolves.toMatchObject({ text: "{}" });
    expect(models).toEqual(["main", "main", "lite"]);
  });

  it("skips a fallback model the key cannot use", async () => {
    const models = fakeFetch([503, 503, 404, 200]);
    await provider().generate(REQUEST);
    expect(models).toEqual(["main", "main", "lite", "preview"]);
  });

  it("reports busy when every model is busy", async () => {
    const models = fakeFetch([503, 503, 503, 404]);
    await expect(provider().generate(REQUEST)).rejects.toBeInstanceOf(ProviderBusyError);
    expect(models).toEqual(["main", "main", "lite", "preview"]);
  });

  it("does not retry other errors", async () => {
    const models = fakeFetch([403]);
    const err = await provider()
      .generate(REQUEST)
      .catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ProviderError);
    expect(err).not.toBeInstanceOf(ProviderBusyError);
    expect(models).toEqual(["main"]);
  });

  it("stops retrying when too little time is left", async () => {
    const models = fakeFetch([503, 200]);
    await expect(provider(10_000).generate(REQUEST)).rejects.toBeInstanceOf(ProviderBusyError);
    expect(models).toEqual(["main"]);
  });
});
