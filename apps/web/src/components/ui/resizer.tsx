"use client";

import { useRef, type KeyboardEvent, type PointerEvent } from "react";
import { cn } from "@/lib/cn";

export interface ResizerProps {
  label: string;
  value: number;
  min: number;
  max: number;
  /** Size change for one arrow key press; Shift multiplies it by 4. */
  step: number;
  /** Converts a pointer move in pixels into a new value. */
  fromDelta: (start: number, deltaX: number) => number;
  onChange: (value: number) => void;
  onReset?: () => void;
  className?: string;
  /** Text for screen readers, such as "340 pixels". */
  valueText?: string;
}

/** A vertical drag handle between two panes. Works with the pointer and the arrow keys. */
export function Resizer({
  label,
  value,
  min,
  max,
  step,
  fromDelta,
  onChange,
  onReset,
  className,
  valueText,
}: ResizerProps) {
  const start = useRef<{ x: number; value: number } | null>(null);
  const clamp = (v: number) => Math.min(max, Math.max(min, v));

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    start.current = { x: e.clientX, value };
  };
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!start.current) return;
    onChange(clamp(fromDelta(start.current.value, e.clientX - start.current.x)));
  };
  const onPointerUp = () => {
    start.current = null;
  };
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const s = e.shiftKey ? step * 4 : step;
    const next =
      e.key === "ArrowLeft"
        ? value - s
        : e.key === "ArrowRight"
          ? value + s
          : e.key === "Home"
            ? min
            : e.key === "End"
              ? max
              : null;
    if (next === null) {
      if (e.key === "Enter" && onReset) {
        e.preventDefault();
        onReset();
      }
      return;
    }
    e.preventDefault();
    onChange(clamp(next));
  };

  return (
    <div
      role="separator"
      tabIndex={0}
      aria-orientation="vertical"
      aria-label={label}
      aria-valuenow={Math.round(value * 100) / 100}
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuetext={valueText}
      data-tip="Drag or use the arrow keys to resize"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onDoubleClick={onReset}
      onKeyDown={onKeyDown}
      className={cn(
        // Zero width in the layout; a 6 px hit area and a 2 px line on hover or focus.
        "group relative z-[4] w-0 touch-none outline-none select-none",
        "after:absolute after:inset-y-0 after:-left-[3px] after:w-1.5 after:cursor-col-resize",
        className,
      )}
    >
      <span
        aria-hidden
        className="absolute inset-y-0 -left-px w-0.5 bg-sel opacity-0 transition-opacity duration-[120ms] group-hover:opacity-100 group-focus-visible:opacity-100 group-active:opacity-100"
      />
    </div>
  );
}
