// Regenerates the saved examples shown on the landing page and in the empty workspace.
// Run the app with a real model key, then: node scripts/save-examples.mjs http://localhost:3000
// Each example screenshot is sent to POST /api/generate with its saved settings, and the result
// replaces the stored one. This uses one generation per example from the daily limit.
import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";

const base = process.argv[2] ?? "http://localhost:3000";
const root = new URL("..", import.meta.url).pathname;
const ids = ["invite", "pricing", "signup", "dashboard"];

async function generate(example) {
  const image = await readFile(join(root, "public", example.screenshot.src));
  const form = new FormData();
  form.set("image", new Blob([image], { type: example.screenshot.type }), example.screenshot.name);
  form.set("settings", JSON.stringify(example.settings));
  const response = await fetch(`${base}/api/generate`, {
    method: "POST",
    body: form,
    headers: { origin: base },
  });
  if (!response.ok || !response.body) throw new Error(`HTTP ${response.status}`);
  let buffer = "";
  for await (const chunk of response.body.pipeThrough(new TextDecoderStream())) {
    buffer += chunk;
    let end;
    while ((end = buffer.indexOf("\n\n")) !== -1) {
      const block = buffer.slice(0, end);
      buffer = buffer.slice(end + 2);
      const data = block
        .split("\n")
        .filter((line) => line.startsWith("data:"))
        .map((line) => line.slice(5).trim())
        .join("");
      if (!data) continue;
      const event = JSON.parse(data);
      if (event.type === "step" && event.status === "done") process.stdout.write(".");
      if (event.type === "error") throw new Error(`${event.code}: ${event.message}`);
      if (event.type === "result") return event.result;
    }
  }
  throw new Error("The stream ended without a result.");
}

for (const id of ids) {
  const file = join(root, "src/features/examples/data", `${id}.json`);
  const example = JSON.parse(await readFile(file, "utf8"));
  process.stdout.write(`${id} `);
  try {
    const result = await generate(example);
    await writeFile(file, `${JSON.stringify({ ...example, result }, null, 2)}\n`);
    console.log(` saved ${result.componentName}, ${result.files.length} files`);
  } catch (error) {
    console.log(` failed: ${error.message}`);
  }
}
