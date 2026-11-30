import { assertExtension, createLoader, type Exports } from "../commonjs";
import { CompileError, type RenderResult } from "../types";
import { loadTypeScript, toCommonJs } from "../typescript";

async function loadReact() {
  const [react, jsxRuntime, jsxDevRuntime, reactDom, reactDomClient] = await Promise.all([
    import("react"),
    import("react/jsx-runtime"),
    import("react/jsx-dev-runtime"),
    import("react-dom"),
    import("react-dom/client"),
  ]);
  return { react, jsxRuntime, jsxDevRuntime, reactDom, reactDomClient };
}

let toolchain: ReturnType<typeof loadReact> | null = null;

/** The component the entry exports: the default export, else the first exported function. */
export function pickComponent(exports: Exports, entry: string): unknown {
  const candidates = [exports.default, ...Object.values(exports)];
  const found = candidates.find((v) => typeof v === "function" || isMemoOrForwardRef(v));
  if (!found) throw new CompileError(`${entry} does not export a React component`, entry);
  return found;
}

function isMemoOrForwardRef(v: unknown): boolean {
  return typeof v === "object" && v !== null && "$$typeof" in v;
}

export async function renderReact(
  root: HTMLElement,
  entry: string,
  files: ReadonlyMap<string, string>,
): Promise<RenderResult> {
  const timings: Record<string, number> = {};
  let t = performance.now();
  assertExtension(entry, [".tsx", ".ts", ".jsx", ".js"]);
  toolchain ??= loadReact();
  const [ts, tc] = await Promise.all([loadTypeScript(), toolchain]);
  timings.toolchain = performance.now() - t;

  t = performance.now();
  const load = createLoader({
    files,
    modules: {
      react: tc.react,
      "react/jsx-runtime": tc.jsxRuntime,
      "react/jsx-dev-runtime": tc.jsxDevRuntime,
      "react-dom": tc.reactDom,
      "react-dom/client": tc.reactDomClient,
    },
    extensions: [".tsx", ".ts", ".jsx", ".js"],
    compile: (path, source) => toCommonJs(ts, path, source, { jsx: ts.JsxEmit.ReactJSX }),
  });
  let component: unknown;
  try {
    component = pickComponent(load(entry), entry);
  } catch (err) {
    if (err instanceof CompileError) throw err;
    throw new CompileError(err instanceof Error ? err.message : String(err), entry);
  }
  timings.compile = performance.now() - t;

  t = performance.now();
  let failure: unknown = null;
  const app = tc.reactDomClient.createRoot(root, {
    onUncaughtError: (error) => {
      failure = error;
    },
  });
  // flushSync renders now, so a component that throws fails this render instead of later.
  tc.reactDom.flushSync(() => {
    app.render(tc.react.createElement(component as Parameters<typeof tc.react.createElement>[0]));
  });
  timings.render = performance.now() - t;
  const dispose = () => app.unmount();
  if (failure) {
    dispose();
    throw failure instanceof Error ? failure : new Error(String(failure));
  }
  return { timings, dispose };
}
