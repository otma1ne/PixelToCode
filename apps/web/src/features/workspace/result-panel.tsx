"use client";

import { FRAMEWORK_LABELS } from "@pixeltocode/schema";
import {
  CircleAlert,
  Code,
  Image as ImageIcon,
  Maximize2,
  Minimize2,
  Monitor,
  RefreshCw,
  Smartphone,
  Tablet,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { SegmentedControl, type SegmentedOption } from "@/components/ui/segmented-control";
import { Steps } from "@/components/ui/steps";
import { CodeView } from "@/features/code/code-view";
import { CompareStage } from "@/features/compare/compare-stage";
import { screenshotViewport } from "@/features/compare/geometry";
import { stepItems } from "@/features/generation/present";
import { PreviewStage } from "@/features/preview/preview-stage";
import { hasPreview, VIEWPORTS, type ViewportId } from "@/features/preview/support";
import { ExampleChip } from "@/features/screenshot/example-chip";
import { activeFile, currentFiles, type ResultView } from "./model";
import { useWorkspace } from "./store";

type ViewOption = ResultView;

const VIEWPORT_ICONS = { desktop: Monitor, tablet: Tablet, mobile: Smartphone } as const;

function useFullscreen(ref: React.RefObject<HTMLElement | null>) {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const sync = () =>
      setOn(document.fullscreenElement !== null && document.fullscreenElement === ref.current);
    document.addEventListener("fullscreenchange", sync);
    return () => document.removeEventListener("fullscreenchange", sync);
  }, [ref]);
  const toggle = () => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void ref.current?.requestFullscreen?.();
  };
  return [on, toggle] as const;
}

function Centered({
  icon,
  title,
  children,
}: {
  icon?: ReactNode;
  title: string;
  children?: ReactNode;
}) {
  return (
    <div className="grid w-full max-w-[380px] justify-items-center gap-2">
      {icon ? (
        <span className="mb-1.5 grid size-12 place-items-center rounded-lg border border-line bg-panel text-muted">
          {icon}
        </span>
      ) : null}
      <h2 className="text-title-3">{title}</h2>
      {children}
    </div>
  );
}

/** The result side: toolbar, then the preview, the code, or the state of the current generation. */
export function ResultPanel() {
  const workspace = useWorkspace();
  const { screenshot, phase, steps, result, request, view, edits } = workspace;
  const framework = request ? FRAMEWORK_LABELS[request.framework] : "";
  const previewable = request ? hasPreview(request.framework) : false;
  const files = useMemo(() => currentFiles({ result, edits }), [result, edits]);
  const edited = useMemo(() => new Set(Object.keys(edits)), [edits]);
  const openPath = activeFile(workspace);
  const [viewport, setViewport] = useState<ViewportId>("desktop");
  const [reloadKey, setReloadKey] = useState(0);
  const canvas = useRef<HTMLDivElement>(null);
  const [fullscreen, toggleFullscreen] = useFullscreen(canvas);

  const showing = phase !== "generating" && result ? view : null;
  const canCompare = Boolean(result && previewable && screenshot);
  const showsCompare = showing === "compare" && canCompare;
  // Compare falls back to the preview when the screenshot was too large to keep after a reload.
  const showsPreview =
    (showing === "preview" || (showing === "compare" && !canCompare)) && previewable;
  /** Refresh and fullscreen work on anything rendered by the sandbox. */
  const rendered = showsPreview || showsCompare;
  const viewportWidth = VIEWPORTS.find((v) => v.id === viewport)?.width ?? 1280;

  const views: SegmentedOption<ViewOption>[] = [
    {
      value: "preview",
      label: "Preview",
      disabled: !result || !previewable,
      hint: result && !previewable ? `The ${framework} preview is not available yet` : undefined,
    },
    { value: "code", label: "Code", disabled: !result },
    {
      value: "compare",
      label: "Compare",
      disabled: !canCompare,
      hint: result && !canCompare ? "Compare needs the screenshot and a preview" : undefined,
    },
  ];

  let body: ReactNode;
  if (phase === "generating") {
    body = (
      <Centered title={`Generating ${framework} component`}>
        <p className="text-body text-muted">Each step appears as the server finishes it.</p>
        <Steps items={stepItems(steps)} className="mt-2 w-[280px] text-left" />
      </Centered>
    );
  } else if (result && request && showing === "code" && openPath) {
    body = (
      <CodeView
        files={files}
        active={openPath}
        edited={edited}
        onOpen={workspace.openFile}
        onEdit={workspace.editFile}
        onReset={workspace.resetFile}
      />
    );
  } else if (result && request && screenshot && showsCompare) {
    body = (
      <CompareStage
        screenshot={screenshot}
        framework={request.framework}
        style={request.style}
        entry={result.entry}
        files={files}
        reloadKey={reloadKey}
      />
    );
  } else if (result && request && showsPreview) {
    body = (
      <PreviewStage
        framework={request.framework}
        style={request.style}
        entry={result.entry}
        files={files}
        viewportWidth={viewportWidth}
        reloadKey={reloadKey}
        onReload={() => setReloadKey((k) => k + 1)}
        onOpenFile={workspace.openFile}
      />
    );
  } else if (result && request) {
    body = (
      <Centered
        icon={<Code aria-hidden strokeWidth={1.5} className="size-5" />}
        title={`The ${framework} preview is not available yet`}
      >
        <p className="text-body text-muted">Your {framework} code is ready in the Code tab.</p>
        <Button className="mt-2" onClick={() => workspace.setView("code")}>
          Open the code
        </Button>
      </Centered>
    );
  } else if (phase === "failed" || phase === "limitReached") {
    body = (
      <Centered
        icon={<CircleAlert aria-hidden strokeWidth={1.5} className="size-5" />}
        title="Nothing to show"
      >
        <p className="text-body text-muted">
          The last generation did not finish. Details are on the left.
        </p>
      </Centered>
    );
  } else {
    body = (
      <Centered
        icon={
          screenshot ? (
            <Code aria-hidden strokeWidth={1.5} className="size-5" />
          ) : (
            <ImageIcon aria-hidden strokeWidth={1.5} className="size-5" />
          )
        }
        title={screenshot ? "Ready to generate" : "Your component will appear here"}
      >
        <p className="text-body text-muted">
          {screenshot
            ? "Check the framework and styling on the left, then generate."
            : "Upload a screenshot on the left, or start from an example."}
        </p>
        {screenshot ? null : <ExampleChip className="mt-2" />}
      </Centered>
    );
  }

  return (
    <div className="grid h-full grid-rows-[52px_minmax(0,1fr)]">
      <div className="flex min-w-0 items-center gap-2 border-b border-line px-2.5">
        <SegmentedControl<ViewOption>
          label="Result view"
          value={showing === "code" ? "code" : showsCompare ? "compare" : "preview"}
          options={views}
          onChange={workspace.setView}
        />
        <div className="mx-auto flex h-control max-w-[420px] min-w-0 flex-1 items-center gap-2 rounded-md bg-raised px-2.5 text-body-sm text-muted max-[1024px]:hidden">
          <Monitor aria-hidden strokeWidth={1.5} className="size-4" />
          <span className="truncate font-medium text-ink-2">
            {result ? `${result.componentName} · ${framework}` : "No component yet"}
          </span>
          {rendered ? (
            <span className="ml-auto font-mono text-mono-sm whitespace-nowrap">
              {showsCompare && screenshot ? screenshotViewport(screenshot).width : viewportWidth} px
            </span>
          ) : null}
        </div>
        <span className="hidden flex-1 max-[1024px]:block" />
        <div className="flex items-center gap-1">
          <div
            role="group"
            aria-label="Viewport"
            className="inline-flex gap-0.5 rounded-md bg-raised p-[3px]"
          >
            {VIEWPORTS.map(({ id, label, width }) => {
              const Icon = VIEWPORT_ICONS[id];
              return (
                <button
                  key={id}
                  type="button"
                  disabled={!showsPreview}
                  aria-pressed={showsPreview && viewport === id}
                  aria-label={`${label} · ${width} px`}
                  title={`${label} · ${width} px`}
                  onClick={() => setViewport(id)}
                  className="grid h-[26px] w-8 place-items-center rounded-sm text-muted transition-colors duration-[120ms] hover:text-ink aria-pressed:bg-panel aria-pressed:text-ink disabled:opacity-40 disabled:hover:text-muted"
                >
                  <Icon aria-hidden strokeWidth={1.5} className="size-4" />
                </button>
              );
            })}
          </div>
          <Button
            variant="ghost"
            size="icon"
            className="size-control"
            disabled={!rendered}
            aria-label="Refresh preview"
            title="Refresh preview"
            onClick={() => setReloadKey((k) => k + 1)}
          >
            <RefreshCw aria-hidden strokeWidth={1.5} />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="size-control"
            disabled={!rendered}
            aria-label={fullscreen ? "Exit fullscreen" : "Fullscreen preview"}
            title={fullscreen ? "Exit fullscreen" : "Fullscreen preview"}
            onClick={toggleFullscreen}
          >
            {fullscreen ? (
              <Minimize2 aria-hidden strokeWidth={1.5} />
            ) : (
              <Maximize2 aria-hidden strokeWidth={1.5} />
            )}
          </Button>
        </div>
      </div>

      <div
        ref={canvas}
        className="relative grid min-h-0 place-items-center overflow-auto bg-canvas p-6 text-center"
      >
        {body}
      </div>
    </div>
  );
}
