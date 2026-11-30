export function dirOf(path: string): string {
  const i = path.lastIndexOf("/");
  return i === -1 ? "" : path.slice(0, i);
}

export function extOf(path: string): string {
  const name = path.slice(path.lastIndexOf("/") + 1);
  const dot = name.lastIndexOf(".");
  return dot > 0 ? name.slice(dot).toLowerCase() : "";
}

export function joinPath(dir: string, relative: string): string {
  const parts = dir ? dir.split("/") : [];
  for (const segment of relative.split("/")) {
    if (segment === "" || segment === ".") continue;
    if (segment === "..") parts.pop();
    else parts.push(segment);
  }
  return parts.join("/");
}

export function isStylePath(path: string): boolean {
  const ext = extOf(path);
  return ext === ".css" || ext === ".scss";
}

/** Finds the generated file a relative import points to, trying the given extensions. */
export function resolveRelative(
  from: string,
  spec: string,
  files: ReadonlyMap<string, string>,
  extensions: readonly string[],
): string | undefined {
  const base = joinPath(dirOf(from), spec);
  const candidates = ["", ...extensions, ...extensions.map((e) => `/index${e}`)];
  return candidates.map((ext) => base + ext).find((p) => files.has(p));
}
