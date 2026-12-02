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

export interface TreeDir {
  kind: "dir";
  /** One folder name, or several joined by "/" when they hold nothing else. */
  name: string;
  path: string;
  dirs: TreeDir[];
  files: TreeFile[];
}

export interface TreeFile {
  kind: "file";
  name: string;
  path: string;
}

/**
 * The files as nested folders, sorted by name. A chain of folders that only hold one folder
 * is shown as one row, as in "src/app/invite-members-card".
 */
export function buildTree(paths: readonly string[]): TreeDir {
  const root: TreeDir = { kind: "dir", name: "", path: "", dirs: [], files: [] };
  for (const path of paths) {
    const parts = path.split("/");
    let node = root;
    parts.slice(0, -1).forEach((part, i) => {
      const dirPath = parts.slice(0, i + 1).join("/");
      let next = node.dirs.find((d) => d.path === dirPath);
      if (!next) {
        next = { kind: "dir", name: part, path: dirPath, dirs: [], files: [] };
        node.dirs.push(next);
      }
      node = next;
    });
    node.files.push({ kind: "file", name: parts[parts.length - 1] as string, path });
  }
  const compact = (dir: TreeDir): TreeDir => {
    let d = dir;
    while (d !== root && d.files.length === 0 && d.dirs.length === 1) {
      const child = d.dirs[0] as TreeDir;
      d = { ...child, name: `${d.name}/${child.name}` };
    }
    return {
      ...d,
      dirs: d.dirs.map(compact).sort((a, b) => a.name.localeCompare(b.name)),
      files: [...d.files].sort((a, b) => a.name.localeCompare(b.name)),
    };
  };
  return compact(root);
}

export type TreeRow = (TreeDir | TreeFile) & { depth: number };

/** The rows to draw, skipping the contents of closed folders. */
export function treeRows(root: TreeDir, closed: ReadonlySet<string>): TreeRow[] {
  const rows: TreeRow[] = [];
  const walk = (dir: TreeDir, depth: number) => {
    for (const d of dir.dirs) {
      rows.push({ ...d, depth });
      if (!closed.has(d.path)) walk(d, depth + 1);
    }
    for (const f of dir.files) rows.push({ ...f, depth });
  };
  walk(root, 0);
  return rows;
}

/** Every folder path, to close them all at once. */
export function allDirs(root: TreeDir): string[] {
  return root.dirs.flatMap((d) => [d.path, ...allDirs(d)]);
}
