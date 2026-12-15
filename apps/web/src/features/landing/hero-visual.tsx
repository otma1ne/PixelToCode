"use client";

import { FRAMEWORK_LABELS, STYLE_LABELS } from "@pixeltocode/schema";
import { ChevronRight, MoveHorizontal } from "lucide-react";
import { useState } from "react";
import { EXAMPLES } from "@/features/examples/examples";
import { cn } from "@/lib/cn";

const EXAMPLE_ID = "signup";
/** The saved output rendered by the preview at the screenshot's size, 1280 × 800. */
const PREVIEW_SRC = "/examples/sign-up-page-preview.png";
const CODE_LINES = ["export class", "signUp =", "email =", "password =", "strength ="];

/**
 * The hero picture: a saved example's screenshot against a capture of its live preview, with a
 * slider to compare them, and the files the generation produced.
 */
export function HeroVisual() {
  const [position, setPosition] = useState(52);
  const example = EXAMPLES.find((e) => e.id === EXAMPLE_ID);
  if (!example) return null;
  const { screenshot, settings, result } = example;

  const entry = result.files.find((f) => f.path === result.entry) ?? result.files[0];
  const root = entry ? entry.path.slice(0, entry.path.lastIndexOf("/") + 1) : "";
  const tree = [
    ...new Set(
      result.files.map((f) => {
        const rest = f.path.slice(root.length);
        return rest.includes("/") ? `${rest.split("/")[0]}/` : rest;
      }),
    ),
  ].sort((a, b) => Number(a.endsWith("/")) - Number(b.endsWith("/")) || a.localeCompare(b));
  const code = (entry?.content ?? "")
    .split("\n")
    .filter((line) => CODE_LINES.some((start) => line.includes(start)));

  return (
    <figure className="m-0 overflow-hidden rounded-xl border border-line-strong bg-panel shadow-raise">
      <figcaption className="flex h-10 items-center gap-2.5 border-b border-line px-3.5 text-[12.5px] text-ink-3">
        <b className="font-medium text-ink">{example.title}</b>
        <span className="ml-auto font-mono text-caption text-muted">
          {FRAMEWORK_LABELS[settings.framework]} · {STYLE_LABELS[settings.style]} ·{" "}
          {result.files.length} files
        </span>
      </figcaption>

      <div className="relative bg-landing-stage p-5 max-[720px]:p-3">
        <div className="relative mx-auto aspect-[1280/800] max-h-[320px] overflow-hidden rounded-sm ring-1 ring-line">
          <img
            src={screenshot.src}
            alt={`Screenshot: ${example.title}`}
            className="absolute inset-0 size-full object-cover"
          />
          <img
            src={PREVIEW_SRC}
            alt={`Live preview of the generated ${result.componentName}`}
            className="absolute inset-0 size-full object-cover"
            style={{ clipPath: `inset(0 ${100 - position}% 0 0)` }}
          />
          <div
            aria-hidden
            className="pointer-events-none absolute inset-y-0 w-0.5 -translate-x-1/2 bg-brand-lime shadow-[0_0_0_1px_rgb(17_18_16/0.35)]"
            style={{ left: `${position}%` }}
          >
            <span className="absolute top-1/2 left-1/2 grid size-7 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-brand-lime text-brand-graphite shadow-[0_0_0_1px_rgb(17_18_16/0.35),0_2px_6px_rgb(0_0_0/0.25)]">
              <MoveHorizontal aria-hidden strokeWidth={2} className="size-4" />
            </span>
          </div>
          <span className="absolute top-2.5 left-2.5 rounded-sm bg-brand-graphite/85 px-2 py-0.5 text-caption text-brand-lime">
            Live preview
          </span>
          <span className="absolute top-2.5 right-2.5 rounded-sm bg-brand-graphite/85 px-2 py-0.5 text-caption text-brand-chalk">
            Screenshot
          </span>
          <input
            type="range"
            min={0}
            max={100}
            value={position}
            onChange={(e) => setPosition(Number(e.target.value))}
            aria-label="Compare the live preview with the screenshot"
            className="absolute inset-0 size-full cursor-ew-resize opacity-0"
          />
        </div>
      </div>

      <div className="grid grid-cols-[250px_minmax(0,1fr)] border-t border-line font-mono text-[12px] leading-[1.75] max-[720px]:grid-cols-1">
        <ul className="m-0 min-w-0 list-none border-r border-line px-3.5 py-3 text-ink-3 max-[720px]:hidden">
          <li className="text-ink">{root.split("/").at(-2)}/</li>
          {tree.map((name) => (
            <li
              key={name}
              className={cn(
                "truncate pl-3.5",
                name === entry?.path.slice(root.length) && "font-medium text-landing-accent",
              )}
            >
              {name.endsWith("/") ? (
                <span className="inline-flex items-center gap-1">
                  <ChevronRight aria-hidden strokeWidth={1.5} className="-ml-4 size-3" />
                  {name}
                </span>
              ) : (
                name
              )}
            </li>
          ))}
        </ul>
        <pre className="m-0 overflow-hidden px-3.5 py-3 text-ink-2">
          {code.map((line) => (
            <span key={line} className="block truncate">
              {line}
            </span>
          ))}
        </pre>
      </div>
    </figure>
  );
}
