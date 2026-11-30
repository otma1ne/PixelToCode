// Checks the Gemini setup from apps/web/.env.local, outside the app.
// Run from the repository root: node apps/web/scripts/gemini-check.mjs
// Prints statuses and timings only. The key is never printed.
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const envFile = join(here, "..", ".env.local");

function readEnv(path) {
  const env = {};
  for (const line of readFileSync(path, "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=(.*)$/);
    if (m && m[2].trim()) env[m[1]] = m[2].trim().replace(/^["']|["']$/g, "");
  }
  return env;
}

const env = readEnv(envFile);
const key = env.GEMINI_API_KEY;
const model = env.GEMINI_MODEL || "gemini-3.5-flash";
const effort = env.GEMINI_REASONING_EFFORT || "none";
// Same default as apps/web/src/env.ts.
const fallbacks = (
  env.GEMINI_FALLBACK_MODELS ||
  "gemini-flash-lite-latest,gemini-3.5-flash-lite,gemini-3-flash-preview"
)
  .split(",")
  .map((m) => m.trim())
  .filter(Boolean);
const base = "https://generativelanguage.googleapis.com/v1beta";

console.log(
  `MODEL_PROVIDER=${env.MODEL_PROVIDER ?? "(not set)"}  model=${model}  effort=${effort}`,
);
console.log(`fallbacks, in order: ${fallbacks.join(", ") || "(none)"}`);
if (!key) {
  console.log("GEMINI_API_KEY is missing in apps/web/.env.local");
  process.exit(1);
}
console.log(`key: ${key.length} characters`);

const secs = (t) => `${((performance.now() - t) / 1000).toFixed(1)} s`;

async function errorText(res) {
  try {
    const body = await res.json();
    const e = Array.isArray(body) ? body[0]?.error : body.error;
    return (e?.message ?? JSON.stringify(body)).slice(0, 300);
  } catch {
    return res.statusText;
  }
}

// 1. Models this key can use
{
  const t = performance.now();
  const res = await fetch(`${base}/models?pageSize=200`, { headers: { "x-goog-api-key": key } });
  if (!res.ok) {
    console.log(`\n1. Models: status ${res.status} (${secs(t)}): ${await errorText(res)}`);
    process.exit(1);
  }
  const { models = [] } = await res.json();
  const flash = models.map((m) => m.name.replace("models/", "")).filter((n) => n.includes("flash"));
  console.log(
    `\n1. Models: OK (${secs(t)}). Flash models for this key:\n   ${flash.join("\n   ")}`,
  );
  for (const m of [model, ...fallbacks]) {
    console.log(flash.includes(m) ? `   -> ${m} is available` : `   -> ${m} is NOT in this list`);
  }
}

/** One request with a hard time limit; never throws. */
async function timed(url, init, limitMs) {
  const t = performance.now();
  try {
    const res = await fetch(url, { ...init, signal: AbortSignal.timeout(limitMs) });
    if (!res.ok) return `status ${res.status} in ${secs(t)}: ${await errorText(res)}`;
    const body = await res.json();
    return { ok: true, time: secs(t), body };
  } catch (err) {
    return err?.name === "TimeoutError"
      ? `no answer after ${limitMs / 1000} s`
      : `error ${err?.message}`;
  }
}

const compat = (m, body, limitMs) =>
  timed(
    `${base}/openai/chat/completions`,
    {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${key}` },
      body: JSON.stringify({ model: m, ...body }),
    },
    limitMs,
  );

const native = (m, limitMs) =>
  timed(
    `${base}/models/${m}:generateContent`,
    {
      method: "POST",
      headers: { "content-type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({ contents: [{ parts: [{ text: "Reply with the single word: ok" }] }] }),
    },
    limitMs,
  );

const show = (r) => (typeof r === "string" ? r : `OK in ${r.time}`);

// 2. A tiny request to the main model and each fallback, through both Gemini endpoints (30 s each)
const candidates = [...new Set([model, ...fallbacks, "gemini-flash-latest"])];
console.log("\n2. Short text (OpenAI-compatible endpoint | native endpoint):");
const answered = [];
for (const m of candidates) {
  const a = await compat(
    m,
    { messages: [{ role: "user", content: "Reply with the single word: ok" }], max_tokens: 50 },
    30_000,
  );
  const b = await native(m, 30_000);
  const role = m === model ? " (main)" : fallbacks.includes(m) ? " (fallback)" : "";
  console.log(`   ${m}${role}: ${show(a)} | ${show(b)}`);
  if (typeof b !== "string" && (m === model || fallbacks.includes(m))) answered.push(m);
}
console.log(
  answered.length
    ? `   -> the app would answer with ${answered[0]} right now`
    : "   -> neither the main model nor a fallback answered: change GEMINI_MODEL or GEMINI_FALLBACK_MODELS",
);
const working = answered[0] ?? null;

// 3. The example screenshot, as the app sends it, with the model the app would use right now
if (!working) {
  console.log("\n3. Skipped: no model answered on the native endpoint.");
} else {
  const image = readFileSync(join(here, "..", "public", "examples", "invite-members.png")).toString(
    "base64",
  );
  const level = { none: "minimal", low: "low", medium: "medium", high: "high" }[effort] ?? "low";
  const r = await timed(
    `${base}/models/${working}:generateContent`,
    {
      method: "POST",
      headers: { "content-type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({
        contents: [
          {
            parts: [
              { text: "Write the HTML and CSS for this UI as one file. Code only." },
              { inlineData: { mimeType: "image/png", data: image } },
            ],
          },
        ],
        generationConfig: { maxOutputTokens: 16000, thinkingConfig: { thinkingLevel: level } },
      }),
    },
    150_000,
  );
  const u = typeof r === "string" ? null : r.body.usageMetadata;
  const usage = u
    ? `, tokens in ${u.promptTokenCount} / out ${u.candidatesTokenCount} / thinking ${u.thoughtsTokenCount ?? 0}`
    : "";
  console.log(`\n3. Screenshot to HTML with ${working} (thinking ${level}): ${show(r)}${usage}`);
}
