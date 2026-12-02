"use client";

import { FRAMEWORK_LABELS, STEP_LABELS, STYLE_LABELS } from "@pixeltocode/schema";
import { CircleAlert, Clock, PanelLeft, RefreshCw, Square, Upload, WifiOff } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";
import { failureKind, failureTitle, formatElapsed } from "@/features/generation/present";
import { RunDetails } from "@/features/generation/run-details";
import { DropZone } from "@/features/screenshot/drop-zone";
import { useModKeyLabel } from "@/features/screenshot/hooks";
import { ScreenshotCard } from "@/features/screenshot/screenshot-card";
import { SettingsForm } from "@/features/settings/settings-form";
import { cn } from "@/lib/cn";
import { useNow } from "@/lib/use-now";
import { useOnline } from "@/lib/use-online";
import { canGenerate, currentFiles, currentStep } from "./model";
import { useWorkspace } from "./store";

/** Dispatched on window to unfold the settings, from the failure actions for example. */
export const EDIT_SETTINGS_EVENT = "ptc-edit-settings";

/** One line while a run is going: the real step, the elapsed time and Cancel. */
function RunStatus() {
  const { steps, startedAt, cancel } = useWorkspace();
  const now = useNow(true);
  const step = currentStep(steps);
  const index = step ? steps.findIndex((s) => s.step === step) : 0;
  return (
    <div
      role="status"
      className="flex h-10 items-center gap-2.5 rounded-md border border-line bg-panel pr-1.5 pl-3 text-body-sm"
    >
      <span aria-hidden className="size-2 shrink-0 animate-pulse rounded-full bg-accent-ink" />
      <span className="min-w-0 flex-1 truncate">
        {step ? STEP_LABELS[step] : "Starting"}
        <span className="sr-only">, step {index + 1} of 5</span>
      </span>
      <span className="font-mono text-caption text-muted" aria-hidden>
        {startedAt ? formatElapsed(now - startedAt) : ""}
      </span>
      <Button size="sm" variant="ghost" onClick={cancel}>
        <Square aria-hidden strokeWidth={1.5} />
        Cancel
      </Button>
    </div>
  );
}

/** Screenshot, settings, the generate action and what the last run produced. */
export function Sidebar({ onFile }: { onFile: (file: File) => void }) {
  const workspace = useWorkspace();
  const { screenshot, imageError, removeScreenshot, settings, phase, result, request, failure } =
    workspace;
  const online = useOnline();
  const mod = useModKeyLabel();
  const [editing, setEditing] = useState(false);
  useEffect(() => {
    const open = () => setEditing(true);
    window.addEventListener(EDIT_SETTINGS_EVENT, open);
    return () => window.removeEventListener(EDIT_SETTINGS_EVENT, open);
  }, []);
  const ready = canGenerate(workspace) && online;
  const label = FRAMEWORK_LABELS[settings.framework];
  const generating = phase === "generating";
  // Once a component exists the settings fold into one line.
  const showSettings = !result || editing;
  const kind = failure ? failureKind(failure) : null;

  return (
    <div className="grid flex-1 auto-rows-max content-start gap-4 overflow-auto p-4">
      {!online ? (
        <p className="-mx-4 -mt-4 flex items-center gap-2 border-b border-line bg-raised px-4 py-2 text-body-sm text-ink-2">
          <WifiOff aria-hidden strokeWidth={1.5} className="size-4 text-warn" />
          Offline. Generation needs a connection.
        </p>
      ) : null}

      {screenshot ? (
        <ScreenshotCard
          screenshot={screenshot}
          onReplace={onFile}
          onRemove={removeScreenshot}
          busy={generating}
        />
      ) : (
        <DropZone
          onFile={onFile}
          className="grid justify-items-center gap-1.5 rounded-lg px-4 py-7 text-center"
        >
          <Upload aria-hidden strokeWidth={1.5} className="size-5 text-muted" />
          <span className="font-medium">Drop a screenshot</span>
          <span className="text-body-sm text-muted">Paste with {mod}+V or click to browse</span>
          <span className="text-caption text-muted">PNG, JPEG or WebP, up to 5 MB</span>
        </DropZone>
      )}
      {imageError ? (
        <Notice tone="danger" title="Screenshot refused">
          {imageError}
        </Notice>
      ) : null}

      <div className="grid gap-3.5" id="settings">
        {showSettings ? (
          <SettingsForm />
        ) : (
          <div className="flex items-center gap-2 text-body-sm">
            <span className="text-ink-3">Settings</span>
            <span className="font-medium">
              {label} · {STYLE_LABELS[settings.style]}
            </span>
            <Button size="sm" variant="ghost" className="ml-auto" onClick={() => setEditing(true)}>
              Change
            </Button>
          </div>
        )}
      </div>

      {generating ? (
        <RunStatus />
      ) : (
        <Button
          variant={result ? "outline" : "primary"}
          className="w-full"
          disabled={!ready}
          data-tip={screenshot ? "Uses one of your daily generations" : "Add a screenshot first"}
          onClick={() => {
            setEditing(false);
            void workspace.generate();
          }}
        >
          {result ? `Generate again with ${label}` : `Generate ${label} component`}
          <kbd className="rounded-xs bg-raised px-1 font-sans text-[11px] text-muted max-[720px]:hidden">
            {mod}+↵
          </kbd>
        </Button>
      )}

      {failure && !generating ? (
        <p
          className={cn(
            "flex h-10 items-center gap-2.5 rounded-md border bg-panel px-3 text-body-sm",
            kind === "limit"
              ? "border-[color-mix(in_srgb,var(--warn)_35%,transparent)]"
              : kind === "cancelled"
                ? "border-line"
                : "border-[color-mix(in_srgb,var(--danger)_35%,transparent)]",
          )}
        >
          {kind === "limit" ? (
            <Clock aria-hidden strokeWidth={1.5} className="size-4 shrink-0 text-warn" />
          ) : kind === "cancelled" ? (
            <Square aria-hidden strokeWidth={1.5} className="size-4 shrink-0 text-muted" />
          ) : (
            <CircleAlert aria-hidden strokeWidth={1.5} className="size-4 shrink-0 text-danger" />
          )}
          <span className="truncate">
            {kind === "cancelled" && failure.step
              ? `Cancelled during ${STEP_LABELS[failure.step].toLowerCase()}`
              : failureTitle(failure)}
          </span>
        </p>
      ) : null}

      {result && request && !generating ? (
        <RunDetails
          result={result}
          request={request}
          fileCount={currentFiles(workspace).length}
          example={workspace.example}
        />
      ) : null}
    </div>
  );
}

/** The sidebar folded to a thin rail: expand, the screenshot, and generate again. */
export function SidebarRail({ onExpand }: { onExpand: () => void }) {
  const workspace = useWorkspace();
  const { screenshot, phase, steps, settings } = workspace;
  const online = useOnline();
  const step = currentStep(steps);
  const label = FRAMEWORK_LABELS[settings.framework];
  return (
    <nav
      aria-label="Collapsed sidebar"
      className="flex flex-col items-center gap-1 border-r border-line py-2.5"
    >
      <Button
        variant="ghost"
        size="icon"
        className="size-control"
        aria-label="Expand sidebar"
        data-tip="Expand sidebar"
        data-kbd="Ctrl B"
        onClick={onExpand}
      >
        <PanelLeft aria-hidden strokeWidth={1.5} />
      </Button>
      {screenshot ? (
        <button
          type="button"
          aria-label={`Screenshot: ${screenshot.name}`}
          data-tip={screenshot.name}
          onClick={onExpand}
          className="grid size-10 place-items-center rounded-md hover:bg-hover"
        >
          <img
            src={screenshot.src}
            alt=""
            className="size-8 rounded-sm bg-white object-cover object-top ring-1 ring-line"
          />
        </button>
      ) : null}
      {phase === "generating" ? (
        <span
          role="status"
          className="grid size-control place-items-center"
          data-tip={step ? STEP_LABELS[step] : "Generating"}
        >
          <span aria-hidden className="size-2 animate-pulse rounded-full bg-accent-ink" />
          <span className="sr-only">Generating</span>
        </span>
      ) : null}
      <Button
        variant="ghost"
        size="icon"
        className="size-control"
        aria-label={`Generate again with ${label}`}
        data-tip={`Generate again with ${label}`}
        data-kbd="Ctrl ↵"
        disabled={!canGenerate(workspace) || !online}
        onClick={() => void workspace.generate()}
      >
        <RefreshCw aria-hidden strokeWidth={1.5} />
      </Button>
    </nav>
  );
}
