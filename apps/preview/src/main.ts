import {
  HostToPreviewMessage,
  type PreviewToHostMessage,
  type RenderMessage,
} from "@pixeltocode/schema";
import { clearStyles, compileStyleFiles, ensureTailwind } from "./runtimes/styles";
import { CompileError, type RenderResult } from "./runtimes/types";

/**
 * Origins allowed to drive this sandbox, comma separated, set at build time.
 * When empty (local development), any parent may send messages.
 */
const allowedHosts = (import.meta.env.VITE_HOST_ORIGINS ?? "")
  .split(",")
  .map((s: string) => s.trim())
  .filter(Boolean);

const root = document.getElementById("root") as HTMLElement;
let hostOrigin: string | null = null;

function send(message: PreviewToHostMessage) {
  if (window.parent === window) return;
  window.parent.postMessage(message, hostOrigin ?? "*");
}

let dispose: (() => void) | null = null;

async function runtime(msg: RenderMessage, files: ReadonlyMap<string, string>) {
  switch (msg.framework) {
    case "angular": {
      const { renderAngular } = await import("./runtimes/angular");
      return renderAngular(root, msg.entry, files);
    }
    case "react": {
      const { renderReact } = await import("./runtimes/react");
      return renderReact(root, msg.entry, files);
    }
    case "vue": {
      const { renderVue } = await import("./runtimes/vue");
      return renderVue(root, msg.entry, files);
    }
    case "html": {
      const { renderHtml } = await import("./runtimes/html");
      return renderHtml(root, msg.entry, files);
    }
  }
}

/** Clears the previous render, compiles the styles, then hands the files to the framework. */
async function render(msg: RenderMessage): Promise<RenderResult> {
  const t = performance.now();
  const tailwind = msg.style === "tailwind" ? ensureTailwind() : null;
  const files = await compileStyleFiles(new Map(msg.files.map((f) => [f.path, f.content])));
  await tailwind;
  const styles = performance.now() - t;

  try {
    dispose?.();
  } catch {
    // A component that fails to unmount must not block the next render.
  }
  dispose = null;
  clearStyles();
  root.replaceChildren();

  const result = await runtime(msg, files);
  dispose = result.dispose ?? null;
  return { timings: { styles, ...result.timings } };
}

window.addEventListener("message", async (event: MessageEvent) => {
  if (event.source !== window.parent) return;
  if (allowedHosts.length > 0 && !allowedHosts.includes(event.origin)) return;
  const parsed = HostToPreviewMessage.safeParse(event.data);
  if (!parsed.success) return;
  hostOrigin = allowedHosts.length > 0 ? event.origin : "*";
  const msg = parsed.data;

  if (msg.type === "ping") {
    send({ type: "pong", id: msg.id });
    return;
  }

  // Renders run one at a time, and a render that a newer one replaced is skipped. Without this,
  // an edit sent while the first render is still loading the compilers would mount twice.
  latestRender = msg.id;
  queue = queue.then(() => (msg.id === latestRender ? handleRender(msg) : undefined));
});

let queue: Promise<void> = Promise.resolve();
let latestRender = "";

async function handleRender(msg: RenderMessage) {
  try {
    const { timings } = await render(msg);
    send({ type: "rendered", id: msg.id, timings });
  } catch (err) {
    if (err instanceof CompileError) {
      send({ type: "compileError", id: msg.id, file: err.file, message: err.message });
    } else {
      send({
        type: "runtimeError",
        id: msg.id,
        message: err instanceof Error ? err.message : String(err),
      });
    }
  }
}

window.addEventListener("error", (event) => {
  send({ type: "runtimeError", id: "", message: event.message });
});
window.addEventListener("unhandledrejection", (event) => {
  const reason = event.reason as unknown;
  send({
    type: "runtimeError",
    id: "",
    message: reason instanceof Error ? reason.message : String(reason),
  });
});

new ResizeObserver(() => {
  send({
    type: "size",
    width: document.documentElement.scrollWidth,
    height: document.documentElement.scrollHeight,
  });
}).observe(document.documentElement);
