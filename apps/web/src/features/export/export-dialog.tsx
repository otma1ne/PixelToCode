"use client";

import {
  FRAMEWORK_LABELS,
  formatBytes,
  STYLE_LABELS,
  type GeneratedFile,
  type GenerationResult,
  type GenerationSettings,
} from "@pixeltocode/schema";
import { Check, Copy, Download, FileCode, FileText, X } from "lucide-react";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { buildZip, downloadZip, exportFiles, zipName } from "./build";

export interface ExportDialogProps {
  open: boolean;
  onClose: () => void;
  result: GenerationResult;
  request: GenerationSettings;
  /** The files with hand edits applied. */
  files: readonly GeneratedFile[];
  editedPaths: readonly string[];
}

const bytesOf = (text: string) => new TextEncoder().encode(text).length;

/** Shows what the ZIP holds before it downloads: files, edits and the packages to install. */
export function ExportDialog({
  open,
  onClose,
  result,
  request,
  files,
  editedPaths,
}: ExportDialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [includeEdits, setIncludeEdits] = useState(true);
  const [copied, setCopied] = useState(false);
  const hasEdits = editedPaths.length > 0;
  const useEdits = includeEdits && hasEdits;

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  const zipFiles = useMemo(
    () =>
      exportFiles(result, request, useEdits ? files : result.files, useEdits ? editedPaths : []),
    [result, request, files, editedPaths, useEdits],
  );
  const total = zipFiles.reduce((n, f) => n + bytesOf(f.content), 0);
  const install =
    result.dependencies.length > 0
      ? `npm install ${result.dependencies.map((d) => d.name).join(" ")}`
      : null;
  const root = zipFiles[0]?.path.split("/")[0] ?? "";

  const copyInstall = async () => {
    if (!install) return;
    try {
      await navigator.clipboard.writeText(install);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      // The command stays selectable.
    }
  };

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onClose={onClose}
      onClick={(e) => {
        // A click on the backdrop lands on the dialog element itself.
        if (e.target === e.currentTarget) onClose();
      }}
      className="m-auto w-[min(520px,calc(100%-32px))] max-h-[calc(100dvh-32px)] rounded-lg bg-panel p-0 text-ink shadow-menu backdrop:bg-[rgba(12,13,11,.6)] max-[720px]:mb-0 max-[720px]:w-full max-[720px]:max-w-full max-[720px]:rounded-b-none"
    >
      {open ? (
        <div className="grid max-h-[inherit] grid-rows-[auto_minmax(0,1fr)_auto]">
          <div className="flex items-start gap-2 pt-3.5 pr-3 pb-2.5 pl-[18px]">
            <div className="min-w-0">
              <h2 id={titleId} className="text-title-3 break-words">
                Export {result.componentName}
              </h2>
              <p className="mt-0.5 text-body-sm text-muted">
                {FRAMEWORK_LABELS[request.framework]} · {STYLE_LABELS[request.style]}. The ZIP is
                built in your browser.
              </p>
            </div>
            <Button
              variant="ghost"
              size="icon"
              className="ml-auto"
              aria-label="Close"
              data-tip="Close"
              data-kbd="Esc"
              onClick={onClose}
            >
              <X aria-hidden strokeWidth={1.5} />
            </Button>
          </div>

          <div className="grid gap-3.5 overflow-auto px-[18px] pt-1 pb-4">
            <div>
              <p className="mb-1.5 text-body-sm text-ink-3">Files in the ZIP</p>
              <ul className="grid max-h-[220px] grid-cols-[minmax(0,1fr)] gap-px overflow-auto rounded-md border border-line p-1">
                {zipFiles.map((f) => {
                  const inner = f.path.slice(root.length + 1);
                  const slash = inner.lastIndexOf("/");
                  const isNotes =
                    slash === -1 &&
                    /\.md$/i.test(inner) &&
                    !result.files.some((g) => g.path === inner);
                  const edited = useEdits && editedPaths.includes(inner);
                  const Icon = isNotes ? FileText : FileCode;
                  return (
                    <li
                      key={f.path}
                      className="flex h-7 min-w-0 items-center gap-2 px-2 text-body-sm text-ink-2"
                    >
                      <Icon aria-hidden strokeWidth={1.5} className="size-4 shrink-0 text-muted" />
                      <span className="flex min-w-0 font-mono text-mono-sm" data-tip={inner}>
                        {slash > -1 ? (
                          // Long folders are cut from the left so the file name stays readable.
                          <span className="min-w-0 truncate text-muted [direction:rtl]">
                            <bdi>{inner.slice(0, slash + 1)}</bdi>
                          </span>
                        ) : null}
                        <span className="whitespace-nowrap text-ink">{inner.slice(slash + 1)}</span>
                      </span>
                      {edited ? (
                        <span className="text-caption whitespace-nowrap text-accent-ink">
                          Edited
                        </span>
                      ) : null}
                      <span className="ml-auto pl-2 text-caption whitespace-nowrap text-muted">
                        {isNotes ? "Packages and usage" : formatBytes(bytesOf(f.content))}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </div>

            <label className="flex items-center gap-2 text-body-sm">
              <input
                type="checkbox"
                checked={useEdits}
                disabled={!hasEdits}
                onChange={(e) => setIncludeEdits(e.target.checked)}
                className="size-4 accent-[var(--sel)]"
              />
              Include my edits
              <span className="text-muted">
                {hasEdits
                  ? `(${editedPaths.length} ${editedPaths.length === 1 ? "file" : "files"} edited)`
                  : "(no edits)"}
              </span>
            </label>

            <div>
              <p className="mb-1.5 text-body-sm text-ink-3">Packages it uses</p>
              <div className="flex h-9 items-center gap-2 overflow-hidden rounded-md border border-line bg-canvas pr-1 pl-2.5 font-mono text-mono-sm">
                <span className="min-w-0 flex-1 truncate">
                  {install ?? `No extra packages besides ${FRAMEWORK_LABELS[request.framework]}.`}
                </span>
                {install ? (
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={copied ? "Copied" : "Copy command"}
                    data-tip={copied ? "Copied" : "Copy command"}
                    onClick={() => void copyInstall()}
                  >
                    {copied ? (
                      <Check aria-hidden strokeWidth={1.5} className="text-ok" />
                    ) : (
                      <Copy aria-hidden strokeWidth={1.5} />
                    )}
                  </Button>
                ) : null}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 border-t border-line px-[18px] py-3">
            <span className="mr-auto text-body-sm text-muted">
              {zipFiles.length} files · {formatBytes(total)}
            </span>
            <Button onClick={onClose}>Cancel</Button>
            <Button
              variant="primary"
              autoFocus
              onClick={() => {
                downloadZip(zipName(result, request), buildZip(zipFiles));
                onClose();
              }}
            >
              <Download aria-hidden strokeWidth={1.5} />
              Download ZIP
            </Button>
          </div>
        </div>
      ) : null}
    </dialog>
  );
}
