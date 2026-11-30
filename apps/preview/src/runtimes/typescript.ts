import type * as TS from "typescript";
import { CompileError } from "./types";

let loading: Promise<typeof TS> | null = null;

/** TypeScript is large; it loads once, on the first render that needs it. */
export function loadTypeScript(): Promise<typeof TS> {
  loading ??= import("typescript").then(
    (m) => ((m as { default?: typeof TS }).default ?? m) as typeof TS,
  );
  return loading;
}

/** Transpiles one file to CommonJS and reports the first syntax error with its position. */
export function toCommonJs(
  ts: typeof TS,
  path: string,
  source: string,
  options: TS.CompilerOptions = {},
): string {
  const out = ts.transpileModule(source, {
    fileName: path,
    reportDiagnostics: true,
    compilerOptions: {
      target: ts.ScriptTarget.ES2022,
      module: ts.ModuleKind.CommonJS,
      esModuleInterop: true,
      sourceMap: false,
      ...options,
    },
  });
  const error = out.diagnostics?.find((d) => d.category === ts.DiagnosticCategory.Error);
  if (error) {
    const pos =
      error.file && error.start !== undefined
        ? error.file.getLineAndCharacterOfPosition(error.start)
        : null;
    const where = pos ? `:${pos.line + 1}:${pos.character + 1}` : "";
    throw new CompileError(
      `${path}${where} ${ts.flattenDiagnosticMessageText(error.messageText, "\n")}`,
      path,
    );
  }
  return out.outputText;
}
