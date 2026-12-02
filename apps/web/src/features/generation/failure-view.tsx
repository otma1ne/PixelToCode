"use client";

import { CircleAlert, Clock, RefreshCw, Square, Upload, WifiOff, X } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import type { Failure } from "@/features/workspace/model";
import { cn } from "@/lib/cn";
import { failureKind, failureMessage, failureTitle } from "./present";

export interface FailureActions {
  canRetry: boolean;
  onRetry: () => void;
  onChangeSettings: () => void;
  onChooseFile: () => void;
  onOpenExample: () => void;
}

function FailureIcon({ failure, className }: { failure: Failure; className?: string }) {
  const kind = failureKind(failure);
  const Icon =
    kind === "limit"
      ? Clock
      : kind === "cancelled"
        ? Square
        : failure.code === "network"
          ? WifiOff
          : CircleAlert;
  const tone = kind === "limit" ? "text-warn" : kind === "cancelled" ? "text-ink-3" : "text-danger";
  return <Icon aria-hidden strokeWidth={1.5} className={cn(tone, className)} />;
}

function actionsFor(failure: Failure, a: FailureActions, size: "sm" | "md"): ReactNode {
  switch (failureKind(failure)) {
    case "limit":
      return (
        <Button size={size} onClick={a.onOpenExample}>
          Open a saved example
        </Button>
      );
    case "screenshot":
      return (
        <Button size={size} onClick={a.onChooseFile}>
          <Upload aria-hidden strokeWidth={1.5} />
          Choose another file
        </Button>
      );
    case "cancelled":
      return (
        <Button size={size} variant="primary" disabled={!a.canRetry} onClick={a.onRetry}>
          Generate again
        </Button>
      );
    default:
      return (
        <>
          <Button size={size} variant="primary" disabled={!a.canRetry} onClick={a.onRetry}>
            <RefreshCw aria-hidden strokeWidth={1.5} />
            Retry
          </Button>
          <Button size={size} onClick={a.onChangeSettings}>
            Change settings
          </Button>
        </>
      );
  }
}

/** Shown in the middle of the result panel when a run failed and there is nothing else to show. */
export function FailureView({ failure, ...actions }: { failure: Failure } & FailureActions) {
  const kind = failureKind(failure);
  return (
    <div className="grid w-full max-w-[400px] justify-items-center gap-2" role="alert">
      <span className="mb-1 grid size-12 place-items-center rounded-lg border border-line bg-panel">
        <FailureIcon failure={failure} className="size-5" />
      </span>
      <h2 className="text-title-3">{failureTitle(failure)}</h2>
      <p className="text-body text-ink-2">{failureMessage(failure)}</p>
      <div className="mt-2 flex flex-wrap justify-center gap-2">
        {actionsFor(failure, actions, "md")}
      </div>
      <p className="mt-1 text-caption text-muted">
        Your screenshot and settings are kept.
        {kind === "cancelled"
          ? " A cancelled run still counts toward today’s limit."
          : kind === "retry"
            ? " A failed run may still count toward today’s limit."
            : ""}
      </p>
    </div>
  );
}

/** The same failure as a bar above a previous result, which stays usable. */
export function FailureBar({
  failure,
  onDismiss,
  ...actions
}: { failure: Failure; onDismiss: () => void } & FailureActions) {
  return (
    <div
      role="alert"
      className="absolute inset-x-3 top-3 z-[7] grid grid-cols-[16px_minmax(0,1fr)_auto] items-start gap-2.5 rounded-md border border-line bg-panel py-2.5 pr-2 pl-3 text-left text-body-sm shadow-menu max-[720px]:grid-cols-[16px_minmax(0,1fr)]"
    >
      <FailureIcon failure={failure} className="mt-0.5 size-4" />
      <div className="min-w-0">
        <p className="font-medium">
          {failureTitle(failure)}
          <span className="ml-1.5 text-caption font-normal text-muted">Previous result kept</span>
        </p>
        <p className="mt-0.5 text-ink-2">{failureMessage(failure)}</p>
      </div>
      <div className="flex items-center gap-1.5 max-[720px]:col-start-2">
        {actionsFor(failure, actions, "sm")}
        <Button
          variant="ghost"
          size="icon"
          aria-label="Dismiss"
          data-tip="Dismiss"
          onClick={onDismiss}
        >
          <X aria-hidden strokeWidth={1.5} />
        </Button>
      </div>
    </div>
  );
}
