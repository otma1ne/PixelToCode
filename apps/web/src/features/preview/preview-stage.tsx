"use client";

import type { Framework, GeneratedFile, StyleSystem } from "@pixeltocode/schema";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";
import { cn } from "@/lib/cn";
import { PreviewFrame } from "./preview-frame";
import type { PreviewStatus } from "./protocol";
import { fitViewport, previewCaveat, STAGE_GUTTER } from "./support";

export interface PreviewStageProps {
  framework: Framework;
  style: StyleSystem;
  entry: string;
  files: GeneratedFile[];
  viewportWidth: number;
  reloadKey: number;
  onReload: () => void;
  onOpenFile: (path: string) => void;
}

function useSize(ref: React.RefObject<HTMLElement | null>) {
  const [size, setSize] = useState({ width: 0, height: 0 });
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) => {
      if (!entry) return;
      const { width, height } = entry.contentRect;
      setSize({ width, height });
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [ref]);
  return size;
}

/** The canvas with the framed preview, scaled to fit, plus its loading and error states. */
export function PreviewStage({
  framework,
  style,
  entry,
  files,
  viewportWidth,
  reloadKey,
  onReload,
  onOpenFile,
}: PreviewStageProps) {
  const canvas = useRef<HTMLDivElement>(null);
  const size = useSize(canvas);
  const [status, setStatus] = useState<PreviewStatus>({ kind: "connecting" });
  const fit = fitViewport(viewportWidth, size);
  const caveat = previewCaveat(style);
  const starting = status.kind === "connecting" || (status.kind === "rendering" && status.first);

  return (
    <div
      ref={canvas}
      className="absolute inset-0 overflow-hidden"
      data-preview-status={status.kind}
    >
      {size.width > 0 ? (
        <div
          className={cn(
            "absolute left-1/2 overflow-hidden rounded-lg bg-[#F3F4F6] shadow-[0_0_0_1px_var(--line),0_12px_32px_-16px_rgba(0,0,0,.35)]",
            // Kept mounted while unreachable so "Try again" can reconnect it.
            status.kind === "unreachable" && "invisible",
          )}
          style={{
            top: STAGE_GUTTER,
            width: fit.width,
            height: fit.height,
            transform: `translateX(-50%) scale(${fit.scale})`,
            transformOrigin: "50% 0",
          }}
        >
          <PreviewFrame
            framework={framework}
            style={style}
            entry={entry}
            files={files}
            width={fit.width}
            height={fit.height}
            reloadKey={reloadKey}
            onStatus={setStatus}
          />
        </div>
      ) : null}

      {starting ? (
        <div className="pointer-events-none absolute inset-0 grid place-items-center">
          <p
            role="status"
            className="flex items-center gap-2.5 rounded-md bg-panel px-3 py-2 text-body-sm text-ink-2 shadow-menu"
          >
            <span aria-hidden className="size-2 animate-pulse rounded-full bg-accent-ink" />
            {status.kind === "connecting" ? "Loading the preview" : "Compiling the component"}
          </p>
        </div>
      ) : null}

      {status.kind === "unreachable" ? (
        <div className="absolute inset-0 grid place-items-center p-6">
          <Notice
            tone="warn"
            title="The preview did not load"
            className="w-full max-w-[420px] text-left"
            action={
              <Button size="sm" onClick={onReload}>
                Try again
              </Button>
            }
          >
            {process.env.NODE_ENV === "development"
              ? "Run pnpm dev at the root of the repository so the preview server starts on port 4100."
              : "Check your connection, then try again. The code is still in the Code tab."}
          </Notice>
        </div>
      ) : null}

      {status.kind === "error" ? (
        <div className="absolute inset-x-4 bottom-4 mx-auto max-w-[560px]">
          <Notice
            tone="danger"
            className="text-left shadow-menu"
            title={
              status.error === "compile"
                ? "The component does not compile"
                : "The component threw an error"
            }
            action={
              <>
                {status.file ? (
                  <Button size="sm" onClick={() => onOpenFile(status.file as string)}>
                    Open {status.file.slice(status.file.lastIndexOf("/") + 1)}
                  </Button>
                ) : null}
                <Button size="sm" variant="ghost" onClick={onReload}>
                  Reload preview
                </Button>
              </>
            }
          >
            <p className="line-clamp-4 font-mono text-mono-sm break-words whitespace-pre-wrap">
              {status.message}
            </p>
          </Notice>
        </div>
      ) : caveat && status.kind === "rendered" ? (
        <p className="absolute bottom-4 left-1/2 max-w-[calc(100%-32px)] -translate-x-1/2 rounded-md bg-panel px-3 py-2 text-center text-body-sm text-muted shadow-menu">
          {caveat}
        </p>
      ) : null}
    </div>
  );
}
