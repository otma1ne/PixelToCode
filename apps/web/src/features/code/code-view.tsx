"use client";

import type { GeneratedFile } from "@pixeltocode/schema";
import { Check, Copy, FileText, RotateCcw } from "lucide-react";
import dynamic from "next/dynamic";
import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { dirOf, fileName, fileRows } from "./tree";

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
}

/** The generated files: a tree on the left, the open file on the right. Edits feed the preview. */
export function CodeView({ files, active, edited, onOpen, onEdit, onReset }: CodeViewProps) {
  const rows = useMemo(() => fileRows(files), [files]);
  const file = files.find((f) => f.path === active) ?? files[0];
  const [copied, setCopied] = useState(false);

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

  return (
    <div className="absolute inset-0 grid grid-cols-[var(--spacing-tree)_minmax(0,1fr)] bg-panel text-left max-[1024px]:grid-cols-[180px_minmax(0,1fr)] max-[720px]:grid-cols-1">
      <nav aria-label="Files" className="overflow-auto border-r border-line p-2 max-[720px]:hidden">
        <p className="px-2 py-1.5 text-caption font-medium text-faint">Files</p>
        <ul className="grid gap-px">
          {rows.map((row) => (
            <li key={row.path}>
              <button
                type="button"
                aria-current={row.path === file.path ? "true" : undefined}
                title={row.path}
                onClick={() => onOpen(row.path)}
                style={{ paddingLeft: 8 + row.depth * 14 }}
                className="flex h-[30px] w-full items-center gap-2 rounded-sm pr-2 text-left text-body-sm whitespace-nowrap text-ink-2 hover:bg-hover aria-[current=true]:bg-hover aria-[current=true]:text-ink"
              >
                <FileText aria-hidden strokeWidth={1.5} className="size-4 shrink-0 text-faint" />
                <span className="truncate">{row.label}</span>
                {edited.has(row.path) ? (
                  <span
                    title="Edited"
                    className="ml-auto size-1.5 shrink-0 rounded-full bg-accent-ink"
                  >
                    <span className="sr-only">Edited</span>
                  </span>
                ) : null}
              </button>
            </li>
          ))}
        </ul>
      </nav>

      <div className="grid min-w-0 grid-rows-[44px_minmax(0,1fr)]">
        <div className="flex min-w-0 items-center gap-2 border-b border-line pr-2 pl-4 text-body-sm text-muted">
          <span className="font-medium whitespace-nowrap text-ink max-[720px]:hidden">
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
          <span className="truncate font-mono text-mono-sm max-[720px]:hidden">
            {dirOf(file.path)}
          </span>
          {isEdited ? <span className="shrink-0 text-caption text-accent-ink">Edited</span> : null}
          <span className="ml-auto flex shrink-0 gap-1">
            <Button
              variant="ghost"
              size="icon"
              aria-label={copied ? "Copied" : "Copy file"}
              title={copied ? "Copied" : "Copy file"}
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
              title={isEdited ? "Reset changes" : "No changes to reset"}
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
