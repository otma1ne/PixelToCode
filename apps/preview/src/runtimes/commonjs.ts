import { addStyle } from "./styles";
import { CompileError } from "./types";
import { extOf, isStylePath, resolveRelative } from "./paths";

export type Exports = Record<string, unknown>;

export interface LoaderOptions {
  files: ReadonlyMap<string, string>;
  /** Packages the generated code may import, by name. */
  modules: Readonly<Record<string, unknown>>;
  /** Tried in order when an import has no extension. */
  extensions: readonly string[];
  /** Turns one source file into CommonJS code. */
  compile: (path: string, source: string) => string;
  /** Runs after a module is evaluated, for framework fix-ups. */
  afterEvaluate?: (path: string, exports: Exports) => void;
}

/** A class-name map for CSS modules: every class keeps its own name. */
const identityClasses = new Proxy(
  {},
  { get: (_t, key) => (typeof key === "string" ? key : undefined) },
);

/** A tiny CommonJS loader over the generated files. Only allow-listed packages resolve. */
export function createLoader(options: LoaderOptions) {
  const { files, modules, extensions, compile, afterEvaluate } = options;
  const cache = new Map<string, { exports: Exports }>();

  const load = (path: string): Exports => {
    const cached = cache.get(path);
    if (cached) return cached.exports;
    const content = files.get(path);
    if (content === undefined) throw new CompileError(`Cannot find ${path}`, path);

    if (isStylePath(path)) {
      addStyle(content, path);
      const exports = (path.includes(".module.") ? identityClasses : {}) as Exports;
      cache.set(path, { exports });
      return exports;
    }

    const module = { exports: {} as Exports };
    cache.set(path, module);
    const code = compile(path, content);
    const require = (spec: string): unknown => {
      if (spec.startsWith(".")) {
        const target = resolveRelative(path, spec, files, extensions);
        if (!target) throw new CompileError(`${path}: cannot resolve "${spec}"`, path);
        return load(target);
      }
      if (spec in modules) return modules[spec];
      throw new CompileError(
        `${path}: the package "${spec}" is not available in the preview`,
        path,
      );
    };
    // Generated code runs only inside the sandboxed, network-less preview origin.
    const fn = new Function(
      "exports",
      "require",
      "module",
      `${code}\n//# sourceURL=pixeltocode:///${path}`,
    );
    fn(module.exports, require, module);
    afterEvaluate?.(path, module.exports);
    return module.exports;
  };

  return load;
}

export function assertExtension(path: string, allowed: readonly string[]) {
  if (!allowed.includes(extOf(path))) {
    throw new CompileError(`${path} cannot be rendered as the entry file`, path);
  }
}
