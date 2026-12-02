"use client";

import { FRAMEWORK_LABELS } from "@pixeltocode/schema";
import { Square } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Steps } from "@/components/ui/steps";
import { useWorkspace } from "@/features/workspace/store";
import { useNow } from "@/lib/use-now";
import { formatElapsed, stepItems } from "./present";

/** The one place that lists the steps: each appears as the server reports it. No percentages. */
export function GenerationProgress() {
  const { request, settings, steps, startedAt, cancel } = useWorkspace();
  const now = useNow(true);
  const framework = FRAMEWORK_LABELS[(request ?? settings).framework];
  return (
    <div className="grid w-full max-w-[400px] justify-items-center gap-2">
      <h2 className="text-title-3">Generating {framework} component</h2>
      <p className="text-body text-ink-2">Each step updates when the server reports it.</p>
      <div aria-live="polite" className="mt-2">
        <Steps items={stepItems(steps)} className="w-[300px] text-left" />
      </div>
      <p className="mt-1.5 font-mono text-caption text-muted">
        Elapsed {startedAt ? formatElapsed(now - startedAt) : "0.0 s"}
      </p>
      <Button className="mt-2" onClick={cancel}>
        <Square aria-hidden strokeWidth={1.5} />
        Cancel
      </Button>
    </div>
  );
}
