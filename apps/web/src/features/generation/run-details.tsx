"use client";

import {
  FRAMEWORK_LABELS,
  STYLE_LABELS,
  type GenerationResult,
  type GenerationSettings,
} from "@pixeltocode/schema";
import { Check, ChevronDown } from "lucide-react";
import { formatElapsed } from "./present";

/** What the last run produced, as compact metadata. Assumptions fold away. */
export function RunDetails({
  result,
  request,
  fileCount,
  example,
}: {
  result: GenerationResult;
  request: GenerationSettings;
  fileCount: number;
  example: boolean;
}) {
  const packages = result.dependencies.map((d) => d.name);
  return (
    <section aria-labelledby="run-details" className="grid gap-2.5">
      <h2 id="run-details" className="flex items-center gap-2 text-body-sm font-medium text-ink-3">
        <Check aria-hidden strokeWidth={2} className="size-4 text-ok" />
        {example ? "Example output" : "Last run"}
      </h2>
      <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1.5 text-body-sm">
        <dt className="text-ink-3">Component</dt>
        <dd className="break-words">{result.componentName}</dd>
        <dt className="text-ink-3">Output</dt>
        <dd>
          {FRAMEWORK_LABELS[request.framework]} · {STYLE_LABELS[request.style]} · {fileCount}{" "}
          {fileCount === 1 ? "file" : "files"}
        </dd>
        <dt className="text-ink-3">Subcomponents</dt>
        <dd className="break-words">{result.subcomponents.join(", ") || "None"}</dd>
        {example ? null : (
          <>
            <dt className="text-ink-3">Time</dt>
            <dd>{formatElapsed(result.durationMs)}</dd>
          </>
        )}
        <dt className="text-ink-3">Packages</dt>
        <dd className="break-words">{packages.join(", ") || "None besides the framework"}</dd>
      </dl>
      {example ? (
        <p className="text-caption text-muted">
          A saved example. Opening it did not use a generation.
        </p>
      ) : null}
      {result.assumptions.length > 0 || result.removedDependencies.length > 0 ? (
        <details className="group rounded-md border border-line">
          <summary className="flex h-9 cursor-pointer list-none items-center gap-2 rounded-md px-2.5 text-body-sm font-medium [&::-webkit-details-marker]:hidden">
            Assumptions
            <span className="font-normal text-muted">{result.assumptions.length}</span>
            <ChevronDown
              aria-hidden
              strokeWidth={1.5}
              className="ml-auto size-4 text-muted transition-transform duration-[120ms] group-open:rotate-180"
            />
          </summary>
          {result.assumptions.length > 0 ? (
            <ul className="grid list-disc gap-1 pr-3 pb-2.5 pl-7 text-body-sm text-ink-2">
              {result.assumptions.map((a) => (
                <li key={a}>{a}</li>
              ))}
            </ul>
          ) : null}
          {result.removedDependencies.length > 0 ? (
            <p className="px-3 pb-2.5 text-caption text-muted">
              Removed packages the preview cannot load: {result.removedDependencies.join(", ")}.
            </p>
          ) : null}
        </details>
      ) : null}
    </section>
  );
}
