import type * as TS from "typescript";
import { assertExtension, createLoader } from "../commonjs";
import { extOf } from "../paths";
import { addStyle, compileScss } from "../styles";
import { CompileError, type RenderResult } from "../types";
import { loadTypeScript, toCommonJs } from "../typescript";

type CompilerSfc = typeof import("vue/compiler-sfc");

async function loadVue() {
  const [vue, sfc] = await Promise.all([import("vue"), import("vue/compiler-sfc")]);
  return { vue, sfc };
}

let toolchain: ReturnType<typeof loadVue> | null = null;

/** A short, stable id per file, used for scoped styles (data-v-…). */
export function scopeId(path: string): string {
  let h = 5381;
  for (let i = 0; i < path.length; i++) h = ((h << 5) + h + path.charCodeAt(i)) >>> 0;
  return h.toString(36);
}

function fail(path: string, errors: readonly (Error | string)[]): never {
  const first = errors[0];
  const message = typeof first === "string" ? first : (first?.message ?? "invalid component");
  throw new CompileError(`${path}: ${message}`, path);
}

/** Compiles one single-file component to CommonJS code and adds its styles to the page. */
async function compileSfc(
  sfc: CompilerSfc,
  ts: typeof TS,
  path: string,
  source: string,
  files: ReadonlyMap<string, string>,
): Promise<string> {
  const { descriptor, errors } = sfc.parse(source, { filename: path });
  if (errors.length > 0) fail(path, errors);
  const id = scopeId(path);
  const scoped = descriptor.styles.some((s) => s.scoped);
  const lang = descriptor.scriptSetup?.lang ?? descriptor.script?.lang;
  const tsx = lang === "tsx";

  let code: string;
  if (descriptor.script || descriptor.scriptSetup) {
    try {
      // With an inline template, compileScript also compiles the template, scoped when needed.
      const script = sfc.compileScript(descriptor, { id, inlineTemplate: true });
      code = script.content;
    } catch (err) {
      fail(path, [err instanceof Error ? err : String(err)]);
    }
  } else {
    const template = sfc.compileTemplate({
      source: descriptor.template?.content ?? "",
      filename: path,
      id,
      scoped,
    });
    if (template.errors.length > 0) fail(path, template.errors);
    code = `${template.code}\nexport default { render };`;
  }
  if (scoped) {
    code = code.replace(/export default\s+/, "const __sfc__ = ");
    code += `\n__sfc__.__scopeId = ${JSON.stringify(`data-v-${id}`)};\nexport default __sfc__;`;
  }

  for (const [i, style] of descriptor.styles.entries()) {
    let css = style.content;
    if (style.lang === "scss") css = await compileScss(css, path, files);
    else if (style.lang && style.lang !== "css") {
      throw new CompileError(`${path}: <style lang="${style.lang}"> is not supported`, path);
    }
    const result = sfc.compileStyle({
      source: css,
      filename: path,
      id: `data-v-${id}`,
      scoped: style.scoped,
    });
    if (result.errors.length > 0) fail(path, result.errors);
    addStyle(result.code, `${path}#${i}`);
  }

  return toCommonJs(
    ts,
    path.replace(/\.vue$/, tsx ? ".tsx" : ".ts"),
    code,
    tsx ? { jsx: ts.JsxEmit.Preserve } : {},
  );
}

export async function renderVue(
  root: HTMLElement,
  entry: string,
  files: ReadonlyMap<string, string>,
): Promise<RenderResult> {
  const timings: Record<string, number> = {};
  let t = performance.now();
  assertExtension(entry, [".vue"]);
  toolchain ??= loadVue();
  const [ts, { vue, sfc }] = await Promise.all([loadTypeScript(), toolchain]);
  timings.toolchain = performance.now() - t;

  // SFCs compile ahead of loading because styles and SCSS are asynchronous.
  t = performance.now();
  const compiled = new Map<string, string>();
  for (const [path, content] of files) {
    if (extOf(path) === ".vue") compiled.set(path, await compileSfc(sfc, ts, path, content, files));
  }
  const load = createLoader({
    files,
    modules: { vue },
    extensions: [".vue", ".ts", ".js"],
    compile: (path, source) => compiled.get(path) ?? toCommonJs(ts, path, source),
  });
  let component: unknown;
  try {
    component = load(entry).default;
  } catch (err) {
    if (err instanceof CompileError) throw err;
    throw new CompileError(err instanceof Error ? err.message : String(err), entry);
  }
  if (!component) throw new CompileError(`${entry} has no default export`, entry);
  timings.compile = performance.now() - t;

  t = performance.now();
  let failure: unknown = null;
  const app = vue.createApp(component as Parameters<typeof vue.createApp>[0]);
  app.config.errorHandler = (error) => {
    failure = error;
  };
  app.config.warnHandler = () => {};
  app.mount(root);
  timings.render = performance.now() - t;
  const dispose = () => app.unmount();
  if (failure) {
    dispose();
    throw failure instanceof Error ? failure : new Error(String(failure));
  }
  // Errors in event handlers after the first render go to the page's error listeners.
  app.config.errorHandler = (error) => {
    setTimeout(() => {
      throw error;
    });
  };
  return { timings, dispose };
}
