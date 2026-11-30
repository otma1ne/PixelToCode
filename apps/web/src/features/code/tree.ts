import type { GeneratedFile } from "@pixeltocode/schema";

export interface FileRow {
  path: string;
  /** Path below the folder all files share, shown in the tree. */
  label: string;
  depth: number;
}

function dirOf(path: string): string {
  const i = path.lastIndexOf("/");
  return i === -1 ? "" : path.slice(0, i);
}

/** The folder every file sits in, such as "src/app/invite-members-card". */
export function commonDir(paths: readonly string[]): string {
  if (paths.length === 0) return "";
  let parts = dirOf(paths[0] as string)
    .split("/")
    .filter(Boolean);
  for (const path of paths.slice(1)) {
    const other = dirOf(path).split("/");
    let i = 0;
    while (i < parts.length && parts[i] === other[i]) i += 1;
    parts = parts.slice(0, i);
  }
  return parts.join("/");
}

/** Tree rows in the order the files were generated, indented by subfolder. */
export function fileRows(files: readonly GeneratedFile[]): FileRow[] {
  const base = commonDir(files.map((f) => f.path));
  return files.map((f) => {
    const label = base ? f.path.slice(base.length + 1) : f.path;
    return { path: f.path, label, depth: label.split("/").length - 1 };
  });
}

export function fileName(path: string): string {
  return path.slice(path.lastIndexOf("/") + 1);
}

export { dirOf };
