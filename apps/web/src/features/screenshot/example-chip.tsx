"use client";

import { EXAMPLES } from "@/features/examples/examples";
import { useWorkspace } from "@/features/workspace/store";
import { cn } from "@/lib/cn";

/** Example screenshots to generate from. Picking one only loads the image. */
export function ExampleChips({ className }: { className?: string }) {
  const accept = useWorkspace((s) => s.acceptScreenshot);
  return (
    <>
      {EXAMPLES.map((example) => (
        <button
          key={example.id}
          type="button"
          onClick={() => accept(example.screenshot)}
          className={cn(
            "inline-flex h-control items-center gap-2 rounded-full border border-line-strong bg-panel pr-3 pl-1 text-body-sm text-ink transition-colors duration-[120ms] hover:bg-hover",
            className,
          )}
        >
          <img
            src={example.screenshot.src}
            alt=""
            className="h-6 w-9 rounded-full bg-white object-cover object-top"
          />
          {example.title}
        </button>
      ))}
    </>
  );
}
