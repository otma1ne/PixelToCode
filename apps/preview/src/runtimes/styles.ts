import type * as Sass from "sass";
import { CompileError } from "./types";
import { dirOf, extOf, joinPath } from "./paths";

let sass: Promise<typeof Sass> | null = null;
let tailwind: Promise<unknown> | null = null;

/** Every style element a render added, removed before the next render. */
const added: HTMLStyleElement[] = [];

export function addStyle(css: string, source: string) {
  const el = document.createElement("style");
  el.dataset.source = source;
  el.textContent = css;
  document.head.append(el);
  added.push(el);
}

export function clearStyles() {
  for (const el of added.splice(0)) el.remove();
}

/**
 * Loads the browser build of Tailwind once. It watches the page and writes the CSS for the
 * classes it finds, so it works the same for every framework. The host reloads the sandbox
 * when the style system changes, so it never leaks into a non-Tailwind render.
 */
export function ensureTailwind(): Promise<unknown> {
  tailwind ??= import("@tailwindcss/browser");
  return tailwind;
}

function scssCandidates(path: string): string[] {
  const dir = dirOf(path);
  const name = path.slice(dir ? dir.length + 1 : 0);
  const withDir = (n: string) => (dir ? `${dir}/${n}` : n);
  const bases = extOf(name) ? [name] : [`${name}.scss`, `${name}.css`, `${name}/index.scss`];
  return bases.flatMap((b) => {
    const file = b.slice(b.lastIndexOf("/") + 1);
    const folder = b.slice(0, b.length - file.length);
    return [withDir(b), withDir(`${folder}_${file}`)];
  });
}

/** Compiles SCSS with the real Sass compiler, resolving @use and @import between generated files. */
export async function compileScss(
  source: string,
  path: string,
  files: ReadonlyMap<string, string>,
): Promise<string> {
  sass ??= import("sass");
  const compiler = await sass;
  try {
    return compiler.compileString(source, {
      syntax: "scss",
      url: new URL(`file:///${path}`),
      importer: {
        canonicalize(url, context) {
          const from = context.containingUrl?.pathname.slice(1) ?? path;
          const target = url.startsWith("file:///")
            ? url.slice("file:///".length)
            : joinPath(dirOf(from), url);
          const found = scssCandidates(target).find((p) => files.has(p));
          return found ? new URL(`file:///${found}`) : null;
        },
        load(canonicalUrl) {
          const p = canonicalUrl.pathname.slice(1);
          const contents = files.get(p);
          if (contents === undefined) return null;
          return { contents, syntax: p.endsWith(".css") ? "css" : "scss" };
        },
      },
    }).css;
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    throw new CompileError(`${path}: ${message}`, path);
  }
}

export function isPartial(path: string): boolean {
  return path.slice(path.lastIndexOf("/") + 1).startsWith("_");
}

/** The generated files with every .scss file compiled to CSS, keeping their paths. */
export async function compileStyleFiles(
  files: ReadonlyMap<string, string>,
): Promise<Map<string, string>> {
  const out = new Map(files);
  for (const [path, content] of files) {
    // Partials (_name.scss) only make sense inside the file that uses them.
    if (extOf(path) !== ".scss" || isPartial(path)) continue;
    out.set(path, await compileScss(content, path, files));
  }
  return out;
}
