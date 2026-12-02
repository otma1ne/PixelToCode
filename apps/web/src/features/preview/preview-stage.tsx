"use client";

import type { Framework, GeneratedFile, StyleSystem } from "@pixeltocode/schema";
import { useRef, useState } from "react";
import { CircleAlert, Copy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";
import { cn } from "@/lib/cn";
import { useSize } from "@/lib/use-size";
import { PreviewFrame } from "./preview-frame";
import type { PreviewStatus } from "./protocol";
import { STAGE_GUTTER, zoomViewport, type ZoomLevel } from "./support";

const ERROR_TOP = 96;

export interface PreviewStageProps {
  framework: Framework;
  style: StyleSystem;
  entry: string;
  files: GeneratedFile[];
  viewportWidth: number;
  /** "Desktop", "Tablet" or "Mobile", shown above the frame. */
  viewportLabel?: string;
  zoom?: ZoomLevel;
  reloadKey: number;
  onReload: () => void;
  onOpenFile: (path: string) => void;
}

/** The canvas with the framed preview, scaled to fit, plus its loading and error states. */
export function PreviewStage({
  framework,
  style,
  entry,
  files,
  viewportWidth,
  viewportLabel,
  zoom = "fit",
  reloadKey,
  onReload,
  onOpenFile,
}: PreviewStageProps) {
  const canvas = useRef<HTMLDivElement>(null);
  const size = useSize(canvas);
  const [status, setStatus] = useState<PreviewStatus>({ kind: "connecting" });
  const fit = zoomViewport(viewportWidth, size, zoom);
  const starting = status.kind === "connecting" || (status.kind === "rendering" && status.first);
  const compileError = status.kind === "error";

  return (
    <div
      ref={canvas}
      className={cn("absolute inset-0", fit.overflow ? "overflow-auto" : "overflow-hidden")}
      data-preview-status={status.kind}
    >
      {viewportLabel ? (
        <p
          className={cn(
            "pointer-events-none absolute inset-x-0 text-center font-mono text-[11.5px] text-muted",
            compileError ? "top-[74px]" : "top-1",
          )}
        >
          {viewportLabel} · {viewportWidth} px ·{" "}
          {zoom === "fit" ? `${Math.round(fit.scale * 100)}% (fit)` : `${zoom}%`}
        </p>
      ) : null}
      {size.width > 0 ? (
        <div
          className={cn(
            "absolute overflow-hidden rounded-lg bg-[#F3F4F6] shadow-[0_0_0_1px_var(--line),0_12px_32px_-16px_rgba(0,0,0,.35)]",
            fit.overflow ? "left-6" : "left-1/2",
            // Kept mounted while unreachable so "Try again" can reconnect it.
            status.kind === "unreachable" && "invisible",
          )}
          style={{
            // Room for the error bar, so it never covers the component.
            top: compileError ? ERROR_TOP : STAGE_GUTTER,
            width: fit.width,
            height: fit.height,
            transform: fit.overflow
              ? `scale(${fit.scale})`
              : `translateX(-50%) scale(${fit.scale})`,
            transformOrigin: fit.overflow ? "0 0" : "50% 0",
          }}
        >
          {/* A new framework or style system starts from a fresh sandbox, so nothing carries over. */}
          <PreviewFrame
            key={`${framework}:${style}`}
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

      {fit.overflow ? (
        // Gives the scroll area the scaled frame's size.
        <div
          aria-hidden
          style={{
            width: fit.width * fit.scale + STAGE_GUTTER * 2,
            height: fit.height * fit.scale + STAGE_GUTTER * 2,
          }}
        />
      ) : null}

      {compileError ? (
        <div
          role="alert"
          className="absolute inset-x-3 top-3 z-[6] grid grid-cols-[16px_minmax(0,1fr)_auto] items-start gap-2.5 rounded-md border border-[color-mix(in_srgb,var(--danger)_40%,transparent)] bg-panel py-2.5 pr-2.5 pl-3 text-left text-body-sm shadow-menu max-[720px]:grid-cols-[16px_minmax(0,1fr)]"
        >
          <CircleAlert aria-hidden strokeWidth={1.5} className="mt-0.5 size-4 text-danger" />
          <div className="min-w-0">
            <p className="font-medium">
              {status.error === "compile"
                ? "The preview could not compile the component"
                : "The component threw an error"}
              {/* The model did its part; the problem is in the code it wrote. */}
              <span className="ml-1.5 text-caption font-normal text-ok">Generation succeeded</span>
            </p>
            <p className="mt-1 line-clamp-3 font-mono text-mono-sm break-words whitespace-pre-wrap text-ink-2">
              {status.message}
            </p>
          </div>
          <div className="flex gap-1.5 max-[720px]:col-start-2">
            {status.file ? (
              <Button size="sm" onClick={() => onOpenFile(status.file as string)}>
                Open {status.file.slice(status.file.lastIndexOf("/") + 1)}
              </Button>
            ) : null}
            <Button size="sm" variant="ghost" onClick={onReload}>
              Reload
            </Button>
            <Button
              size="icon"
              variant="ghost"
              aria-label="Copy error"
              data-tip="Copy error"
              onClick={() => void navigator.clipboard?.writeText(status.message).catch(() => {})}
            >
              <Copy aria-hidden strokeWidth={1.5} />
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
