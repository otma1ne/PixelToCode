"use client";

import type { Framework, GeneratedFile, StyleSystem } from "@pixeltocode/schema";
import { useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { PreviewFrame } from "@/features/preview/preview-frame";
import type { PreviewStatus } from "@/features/preview/protocol";
import type { Screenshot } from "@/features/workspace/model";
import { cn } from "@/lib/cn";
import { useSize } from "@/lib/use-size";
import { clamp01, fitCompare, screenshotViewport, stepSwipe } from "./geometry";

type CompareMode = "swipe" | "fade" | "difference";

const MODES = [
  { value: "swipe", label: "Swipe" },
  { value: "fade", label: "Fade" },
  { value: "difference", label: "Difference" },
] as const;

export interface CompareStageProps {
  screenshot: Screenshot;
  framework: Framework;
  style: StyleSystem;
  entry: string;
  files: GeneratedFile[];
  reloadKey: number;
}

/** Corner label. It is drawn at 1/scale so it keeps its size when the box is scaled down. */
function Tag({
  side,
  scale,
  children,
}: {
  side: "left" | "right";
  scale: number;
  children: string;
}) {
  return (
    <span
      className={cn(
        "pointer-events-none absolute top-0 z-[3] rounded-full bg-[rgba(17,18,16,.78)] px-2 py-[3px] text-[11px] font-medium whitespace-nowrap text-[#F4F4F0]",
        side === "left" ? "left-0 origin-top-left" : "right-0 origin-top-right",
      )}
      style={{ transform: `scale(${1 / scale}) translate(${side === "left" ? 10 : -10}px, 10px)` }}
    >
      {children}
    </span>
  );
}

/**
 * The screenshot and the rendered component on top of each other, at the screenshot's size:
 * swipe between them, fade one into the other, or show only what differs.
 */
export function CompareStage({
  screenshot,
  framework,
  style,
  entry,
  files,
  reloadKey,
}: CompareStageProps) {
  const canvas = useRef<HTMLDivElement>(null);
  const size = useSize(canvas);
  const [mode, setMode] = useState<CompareMode>("swipe");
  const [swipe, setSwipe] = useState(0.5);
  const [fade, setFade] = useState(0.5);
  const [status, setStatus] = useState<PreviewStatus>({ kind: "connecting" });
  const dragging = useRef(false);

  const box = screenshotViewport(screenshot);
  const scale = size.width > 0 ? fitCompare(box, size) : 1;
  const ready = status.kind === "rendered" || status.kind === "error";

  const moveTo = (e: PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    setSwipe(clamp01((e.clientX - rect.left) / rect.width));
  };

  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const direction = e.key === "ArrowLeft" ? -1 : e.key === "ArrowRight" ? 1 : 0;
    if (direction === 0) return;
    e.preventDefault();
    setSwipe((s) => stepSwipe(s, box.width, direction, e.shiftKey));
  };

  const frameStyle =
    mode === "swipe"
      ? { clipPath: `inset(0 0 0 ${swipe * 100}%)` }
      : mode === "fade"
        ? { opacity: fade }
        : { mixBlendMode: "difference" as const };

  return (
    <div ref={canvas} className="absolute inset-0 overflow-hidden" data-compare-mode={mode}>
      {size.width > 0 ? (
        <div
          className="absolute top-6 left-1/2 overflow-hidden rounded-lg bg-[#F3F4F6] shadow-[0_0_0_1px_var(--line),0_12px_32px_-16px_rgba(0,0,0,.35)]"
          style={{
            width: box.width,
            height: box.height,
            transform: `translateX(-50%) scale(${scale})`,
            transformOrigin: "50% 0",
          }}
        >
          <img
            src={screenshot.src}
            alt={`Screenshot: ${screenshot.name}`}
            draggable={false}
            className="absolute inset-0 size-full select-none"
          />
          {/* The component is only looked at here, so it takes no clicks. */}
          <div className="pointer-events-none absolute inset-0" style={frameStyle}>
            <PreviewFrame
              key={`${framework}:${style}`}
              framework={framework}
              style={style}
              entry={entry}
              files={files}
              width={box.width}
              height={box.height}
              reloadKey={reloadKey}
              onStatus={setStatus}
            />
          </div>
          {mode === "swipe" ? (
            <>
              <Tag side="left" scale={scale}>
                Screenshot
              </Tag>
              <Tag side="right" scale={scale}>
                Generated
              </Tag>
              <div
                className="absolute inset-0 z-[2] cursor-ew-resize touch-none"
                onPointerDown={(e) => {
                  e.currentTarget.setPointerCapture(e.pointerId);
                  dragging.current = true;
                  moveTo(e);
                }}
                onPointerMove={(e) => {
                  if (dragging.current) moveTo(e);
                }}
                onPointerUp={() => {
                  dragging.current = false;
                }}
              />
              <div
                role="slider"
                tabIndex={0}
                aria-label="Swipe position"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.round(swipe * 100)}
                aria-valuetext={`${Math.round(swipe * 100)}% screenshot`}
                onKeyDown={onKey}
                className="group pointer-events-none absolute inset-y-0 z-[3] bg-sel outline-none"
                style={{ left: `${swipe * 100}%`, width: 2 / scale }}
              >
                {/* Line and knob are sized at 1/scale so they stay 2 px and 20 × 32 px on screen. */}
                <span
                  aria-hidden
                  className="absolute top-1/2 left-1/2 rounded-md border-sel bg-panel group-focus-visible:outline group-focus-visible:outline-accent-ink"
                  style={{
                    width: 20 / scale,
                    height: 32 / scale,
                    borderWidth: 2 / scale,
                    outlineWidth: 1.5 / scale,
                    transform: "translate(-50%, -50%)",
                  }}
                />
              </div>
            </>
          ) : null}
        </div>
      ) : null}

      {!ready ? (
        <div className="pointer-events-none absolute inset-0 grid place-items-center">
          <p
            role="status"
            className="flex items-center gap-2.5 rounded-md bg-panel px-3 py-2 text-body-sm text-ink-2 shadow-menu"
          >
            <span aria-hidden className="size-2 animate-pulse rounded-full bg-accent-ink" />
            {status.kind === "unreachable" ? "The preview did not load" : "Rendering the component"}
          </p>
        </div>
      ) : null}

      <div className="absolute bottom-4 left-1/2 z-[4] flex -translate-x-1/2 items-center gap-1.5 rounded-[10px] bg-panel p-1 shadow-menu">
        <SegmentedControl<CompareMode>
          label="Compare mode"
          value={mode}
          options={MODES}
          onChange={setMode}
        />
        {mode === "fade" ? (
          <input
            type="range"
            min={0}
            max={100}
            value={Math.round(fade * 100)}
            onChange={(e) => setFade(Number(e.target.value) / 100)}
            aria-label="Generated component opacity"
            className="mr-1.5 w-[100px] accent-[var(--sel)]"
          />
        ) : null}
        {status.kind === "error" ? (
          <span className="px-2 text-body-sm text-danger">The component has an error</span>
        ) : null}
      </div>
    </div>
  );
}
