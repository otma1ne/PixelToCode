"use client";

import type { GeneratedFile } from "@pixeltocode/schema";
import {
  Check,
  ChevronDown,
  ChevronsDownUp,
  Copy,
  FileCode,
  FileText,
  Folder,
  Hash,
  PanelLeft,
  RotateCcw,
} from "lucide-react";
import dynamic from "next/dynamic";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Resizer } from "@/components/ui/resizer";
import { TREE, useLayout } from "@/features/workspace/layout";
import { cn } from "@/lib/cn";
import { lineCount } from "@/features/generation/present";
import { allDirs, buildTree, fileName, fileRows, treeRows } from "./tree";

function FileIcon({ path }: { path: string }) {
  const ext = path.slice(path.lastIndexOf(".") + 1);
  const Icon = ext === "css" || ext === "scss" ? Hash : ext === "html" ? FileText : FileCode;
  return <Icon aria-hidden strokeWidth={1.5} className="size-4 shrink-0 text-muted" />;
}

// CodeMirror needs the DOM; it loads with the code view, not with the page.
const CodeEditor = dynamic(() => import("./code-editor"), {
  ssr: false,
  loading: () => <div className="h-full" />,
});

export interface CodeViewProps {
  files: GeneratedFile[];
  active: string;
  edited: ReadonlySet<string>;
  onOpen: (path: string) => void;
  onEdit: (path: string, content: string) => void;
  onReset: (path: string) => void;
  /** The split view hides the tree unless the visitor shows it. */
  inSplit?: boolean;
}

/** The generated files: a tree on the left, the open file on the right. Edits feed the preview. */
export function CodeView({
  files,
  active,
  edited,
  onOpen,
  onEdit,
  onReset,
  inSplit = false,
}: CodeViewProps) {
  const rows = useMemo(() => fileRows(files), [files]);
  const tree = useMemo(() => buildTree(files.map((f) => f.path)), [files]);
  const [closed, setClosed] = useState<ReadonlySet<string>>(new Set());
  const visible = useMemo(() => treeRows(tree, closed), [tree, closed]);
  const treeWidth = useLayout((s) => s.treeWidth);
  const splitTree = useLayout((s) => s.splitTree);
  const setLayout = useLayout((s) => s.set);
  const file = files.find((f) => f.path === active) ?? files[0];
  const [copied, setCopied] = useState(false);
  const showTree = inSplit ? splitTree : true;

  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), 1500);
    return () => window.clearTimeout(timer);
  }, [copied]);

  if (!file) return null;
  const isEdited = edited.has(file.path);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(file.content);
      setCopied(true);
    } catch {
      // Clipboard blocked: the code stays selectable in the editor.
    }
  };

  const toggle = (path: string) =>
    setClosed((c) => {
      const next = new Set(c);
      if (next.has(path)) next.delete(path);
      else next.add(path);
      return next;
    });

  let treeNode: ReactNode = null;
  if (showTree) {
    treeNode = (
      <nav
        aria-label="Files"
        className="grid min-h-0 grid-rows-[36px_minmax(0,1fr)] border-r border-line max-[720px]:hidden"
      >
        <div className="flex items-center gap-1.5 pr-1 pl-3 text-body-sm text-ink-3">
          Files
          <span className="text-muted">{files.length}</span>
          <Button
            variant="ghost"
            size="icon"
            className="ml-auto"
            aria-label="Collapse folders"
            data-tip="Collapse folders"
            onClick={() => setClosed(new Set(allDirs(tree)))}
          >
            <ChevronsDownUp aria-hidden strokeWidth={1.5} />
          </Button>
        </div>
        <ul className="grid auto-rows-max gap-px overflow-auto px-1.5 pb-2">
          {visible.map((row) =>
            row.kind === "dir" ? (
              <li key={`d:${row.path}`}>
                <button
                  type="button"
                  aria-expanded={!closed.has(row.path)}
                  data-tip={row.path}
                  onClick={() => toggle(row.path)}
                  style={{ paddingLeft: 6 + row.depth * 14 }}
                  className="group flex h-7 w-full items-center gap-1.5 rounded-sm pr-2 text-left text-body-sm whitespace-nowrap text-ink-2 hover:bg-hover hover:text-ink"
                >
                  <ChevronDown
                    aria-hidden
                    strokeWidth={1.5}
                    className="size-3.5 shrink-0 text-muted transition-transform duration-[120ms] group-aria-[expanded=false]:-rotate-90"
                  />
                  <Folder aria-hidden strokeWidth={1.5} className="size-4 shrink-0 text-muted" />
                  <span className="truncate">{row.name}</span>
                </button>
              </li>
            ) : (
              <li key={row.path}>
                <button
                  type="button"
                  aria-current={row.path === file.path ? "true" : undefined}
                  data-tip={row.path}
                  onClick={() => onOpen(row.path)}
                  style={{ paddingLeft: 20 + row.depth * 14 }}
                  className="flex h-7 w-full items-center gap-1.5 rounded-sm pr-2 text-left text-body-sm whitespace-nowrap text-ink-2 hover:bg-hover hover:text-ink aria-[current=true]:bg-hover aria-[current=true]:text-ink aria-[current=true]:shadow-[inset_2px_0_0_var(--sel)]"
                >
                  <FileIcon path={row.path} />
                  <span className="truncate">{row.name}</span>
                  {edited.has(row.path) ? (
                    <span className="ml-auto size-1.5 shrink-0 rounded-full bg-accent-ink">
                      <span className="sr-only">Edited</span>
                    </span>
                  ) : null}
                </button>
              </li>
            ),
          )}
        </ul>
      </nav>
    );
  }

  return (
    <div
      className={cn(
        "absolute inset-0 grid bg-panel text-left max-[720px]:grid-cols-1",
        showTree ? "grid-cols-[var(--tree-w)_0_minmax(0,1fr)]" : "grid-cols-1",
      )}
      style={{ ["--tree-w" as string]: `${treeWidth}px` }}
    >
      {treeNode}
      {showTree ? (
        <Resizer
          label="Resize file explorer"
          value={treeWidth}
          min={TREE.min}
          max={TREE.max}
          step={16}
          valueText={`${Math.round(treeWidth)} pixels`}
          fromDelta={(start, dx) => start + dx}
          onChange={(v) => setLayout({ treeWidth: v })}
          onReset={() => setLayout({ treeWidth: TREE.initial })}
          className="max-[720px]:hidden"
        />
      ) : null}

      <div className="grid min-w-0 grid-rows-[40px_minmax(0,1fr)]">
        <div className="flex min-w-0 items-center gap-2 border-b border-line pr-1.5 pl-3 text-body-sm text-muted">
          {inSplit ? (
            <Button
              variant="ghost"
              size="icon"
              aria-label={splitTree ? "Hide files" : "Show files"}
              aria-pressed={splitTree}
              data-tip={splitTree ? "Hide files" : "Show files"}
              onClick={() => setLayout({ splitTree: !splitTree })}
              className="-ml-1.5 max-[720px]:hidden"
            >
              <PanelLeft aria-hidden strokeWidth={1.5} />
            </Button>
          ) : null}
          <span
            className="truncate font-medium whitespace-nowrap text-ink max-[720px]:hidden"
            data-tip={file.path}
          >
            {fileName(file.path)}
          </span>
          <label className="hidden min-w-0 max-[720px]:block">
            <span className="sr-only">Open file</span>
            <select
              value={file.path}
              onChange={(e) => onOpen(e.target.value)}
              className="h-control-sm max-w-full truncate rounded-sm bg-raised px-2 text-body-sm font-medium text-ink outline-none"
            >
              {rows.map((row) => (
                <option key={row.path} value={row.path}>
                  {row.label}
                </option>
              ))}
            </select>
          </label>
          {isEdited ? <span className="shrink-0 text-caption text-accent-ink">Edited</span> : null}
          <span className="ml-auto flex shrink-0 items-center gap-0.5">
            <span className="mr-1.5 text-caption whitespace-nowrap max-[1024px]:hidden">
              {lineCount(file.content)} lines
            </span>
            <Button
              variant="ghost"
              size="icon"
              aria-label={copied ? "Copied" : "Copy file"}
              data-tip={copied ? "Copied" : "Copy file"}
              onClick={() => void copy()}
            >
              {copied ? (
                <Check aria-hidden strokeWidth={1.5} className="text-ok" />
              ) : (
                <Copy aria-hidden strokeWidth={1.5} />
              )}
            </Button>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Reset changes"
              title={isEdited ? undefined : "No changes to reset"}
              data-tip={isEdited ? "Reset changes" : undefined}
              disabled={!isEdited}
              onClick={() => onReset(file.path)}
            >
              <RotateCcw aria-hidden strokeWidth={1.5} />
            </Button>
          </span>
        </div>
        <div className="min-h-0">
          <CodeEditor
            path={file.path}
            value={file.content}
            onChange={(content) => onEdit(file.path, content)}
          />
        </div>
      </div>
    </div>
  );
}
