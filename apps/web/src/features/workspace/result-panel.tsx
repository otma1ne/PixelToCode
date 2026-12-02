"use client";

import { FRAMEWORK_LABELS, STYLE_LABELS } from "@pixeltocode/schema";
import { CircleAlert, Code, Image as ImageIcon, Upload } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Resizer } from "@/components/ui/resizer";
import type { SegmentedOption } from "@/components/ui/segmented-control";
import { CodeView } from "@/features/code/code-view";
import { CompareStage } from "@/features/compare/compare-stage";
import { EXAMPLES } from "@/features/examples/examples";
import { FailureBar, FailureView, type FailureActions } from "@/features/generation/failure-view";
import { GenerationProgress } from "@/features/generation/progress";
import { PreviewStage } from "@/features/preview/preview-stage";
import { hasPreview, VIEWPORTS, type ViewportId } from "@/features/preview/support";
import { useModKeyLabel } from "@/features/screenshot/hooks";
import { useMedia } from "@/lib/use-media";
import { useOnline } from "@/lib/use-online";
import { SPLIT, useLayout } from "./layout";
import { activeFile, canGenerate, currentFiles, type ResultView } from "./model";
import { ResultToolbar } from "./result-toolbar";
import { useWorkspace } from "./store";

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
    <div className="grid w-full max-w-[400px] justify-items-center gap-2">
      {icon ? (
        <span className="mb-1 grid size-12 place-items-center rounded-lg border border-line bg-panel text-ink-3">
          {icon}
        </span>
      ) : null}
      <h2 className="text-title-3">{title}</h2>
      {children}
    </div>
  );
}

const VIEW_KEYS: Record<string, ResultView> = {
  "1": "preview",
  "2": "code",
  "3": "split",
  "4": "compare",
};

/** The result side: toolbar, then the preview, the code, or the state of the current generation. */
export function ResultPanel({
  onChooseFile,
  onEditSettings,
}: {
  onChooseFile: () => void;
  onEditSettings: () => void;
}) {
  const workspace = useWorkspace();
  const { screenshot, phase, result, request, view, edits, failure, settings, imageError } =
    workspace;
  const online = useOnline();
  const mod = useModKeyLabel();
  const narrow = useMedia("(max-width: 720px)");
  const layout = useLayout();
  const framework = request ? FRAMEWORK_LABELS[request.framework] : "";
  const previewable = request ? hasPreview(request.framework) : false;
  const files = useMemo(() => currentFiles({ result, edits }), [result, edits]);
  const edited = useMemo(() => new Set(Object.keys(edits)), [edits]);
  const openPath = activeFile(workspace);
  // Phones start on the phone viewport; the component viewport stays separate from the app width.
  const [viewportChoice, setViewport] = useState<ViewportId | null>(null);
  const viewport = viewportChoice ?? (narrow ? "mobile" : "desktop");
  const [reloadKey, setReloadKey] = useState(0);
  const canvas = useRef<HTMLDivElement>(null);
  const split = useRef<HTMLDivElement>(null);
  const [fullscreen, toggleFullscreen] = useFullscreen(canvas);

  const done = phase !== "generating" && result !== null && request !== null;
  const canCompare = Boolean(done && previewable && screenshot);
  // Split needs room for two panes; on a phone it shows the preview.
  let showing: ResultView | null = done ? view : null;
  if (showing === "split" && (narrow || !previewable)) showing = previewable ? "preview" : "code";
  // Compare falls back to the preview when the screenshot was too large to keep after a reload.
  if (showing === "compare" && !canCompare) showing = previewable ? "preview" : "code";
  if (showing === "preview" && !previewable) showing = null;
  const rendered = showing === "preview" || showing === "split" || showing === "compare";
  const vp = VIEWPORTS.find((v) => v.id === viewport) ?? VIEWPORTS[0];

  useEffect(() => {
    if (!done) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (target?.closest("input, textarea, select, [contenteditable=true], .cm-editor")) return;
      const next = VIEW_KEYS[e.key];
      if (next) workspace.setView(next);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [done, workspace]);

  const disabledHint = done ? undefined : "Generate a component first";
  const views: SegmentedOption<ResultView>[] = [
    {
      value: "preview",
      label: "Preview",
      tip: "Preview",
      kbd: "1",
      disabled: !done || !previewable,
      hint: done && !previewable ? `The ${framework} preview is not available yet` : disabledHint,
    },
    { value: "code", label: "Code", tip: "Code", kbd: "2", disabled: !done, hint: disabledHint },
    {
      value: "split",
      label: "Split",
      tip: "Code and preview side by side",
      kbd: "3",
      disabled: !done || !previewable,
      hint: disabledHint,
      className: "max-[720px]:hidden",
    },
    {
      value: "compare",
      label: "Compare",
      tip: "Compare with the screenshot",
      kbd: "4",
      disabled: !canCompare,
      hint: done && !canCompare ? "Compare needs the screenshot and a preview" : disabledHint,
    },
  ];

  const actions: FailureActions = {
    canRetry: canGenerate(workspace) && online,
    onRetry: () => void workspace.generate(),
    onChangeSettings: onEditSettings,
    onChooseFile,
    onOpenExample: () => {
      const example = EXAMPLES[0];
      if (example) workspace.openExample(example);
    },
  };

  const preview = (labelled: boolean) =>
    result && request ? (
      <PreviewStage
        framework={request.framework}
        style={request.style}
        entry={result.entry}
        files={files}
        viewportWidth={vp.width}
        viewportLabel={labelled ? vp.label : undefined}
        zoom={layout.zoom}
        reloadKey={reloadKey}
        onReload={() => setReloadKey((k) => k + 1)}
        onOpenFile={workspace.openFile}
      />
    ) : null;

  const code = (inSplit: boolean) =>
    openPath ? (
      <CodeView
        files={files}
        active={openPath}
        edited={edited}
        onOpen={workspace.openFile}
        onEdit={workspace.editFile}
        onReset={workspace.resetFile}
        inSplit={inSplit}
      />
    ) : null;

  let body: ReactNode;
  if (phase === "generating") {
    body = <GenerationProgress />;
  } else if (done && showing === "code") {
    body = code(false);
  } else if (done && showing === "split") {
    body = (
      <div
        ref={split}
        className="absolute inset-0 grid"
        style={{
          gridTemplateColumns: `minmax(0,${layout.split}fr) 0 minmax(0,${1 - layout.split}fr)`,
        }}
      >
        <div className="relative min-w-0 border-r border-line">{code(true)}</div>
        <Resizer
          label="Resize code and preview"
          value={layout.split}
          min={SPLIT.min}
          max={SPLIT.max}
          step={0.02}
          valueText={`${Math.round(layout.split * 100)}% code`}
          fromDelta={(start, dx) => start + dx / (split.current?.clientWidth || 1)}
          onChange={(v) => layout.set({ split: v })}
          onReset={() => layout.set({ split: SPLIT.initial })}
        />
        <div className="relative min-w-0 bg-canvas">{preview(true)}</div>
      </div>
    );
  } else if (done && screenshot && showing === "compare" && request && result) {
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
  } else if (done && showing === "preview") {
    body = preview(true);
  } else if (done) {
    body = (
      <Centered
        icon={<Code aria-hidden strokeWidth={1.5} className="size-5" />}
        title={`The ${framework} preview is not available yet`}
      >
        <p className="text-body text-ink-2">Your {framework} code is ready in the Code view.</p>
        <Button className="mt-2" onClick={() => workspace.setView("code")}>
          Open the code
        </Button>
      </Centered>
    );
  } else if (failure) {
    body = <FailureView failure={failure} {...actions} />;
  } else if (imageError && !screenshot) {
    body = (
      <Centered
        icon={<CircleAlert aria-hidden strokeWidth={1.5} className="size-5 text-danger" />}
        title="Screenshot refused"
      >
        <p className="text-body text-ink-2">
          The reason is shown on the left. Choose a PNG, JPEG or WebP file up to 5 MB.
        </p>
        <Button className="mt-2" onClick={onChooseFile}>
          <Upload aria-hidden strokeWidth={1.5} />
          Choose another file
        </Button>
      </Centered>
    );
  } else if (screenshot) {
    body = (
      <Centered
        icon={<Code aria-hidden strokeWidth={1.5} className="size-5" />}
        title="Ready to generate"
      >
        <p className="text-body text-ink-2">
          {FRAMEWORK_LABELS[settings.framework]} · {STYLE_LABELS[settings.style]}
        </p>
        <p className="text-caption text-muted">
          Use Generate on the left, or press {mod}+↵. Each run uses one of your daily generations.
        </p>
      </Centered>
    );
  } else {
    body = (
      <Centered
        icon={<ImageIcon aria-hidden strokeWidth={1.5} className="size-5" />}
        title="Your component will appear here"
      >
        <p className="text-body text-ink-2">
          Upload a screenshot on the left, or open a saved example.
        </p>
        <div className="mt-2 flex flex-wrap justify-center gap-2">
          {EXAMPLES.map((example) => (
            <button
              key={example.id}
              type="button"
              onClick={() => workspace.openExample(example)}
              className="inline-flex h-control items-center gap-2 rounded-full border border-line-strong bg-panel pr-3 pl-1 text-body-sm text-ink transition-colors duration-[120ms] hover:bg-hover"
            >
              <img
                src={example.screenshot.src}
                alt=""
                className="h-6 w-9 rounded-full bg-white object-cover object-top"
              />
              {example.title}
            </button>
          ))}
        </div>
        <p className="mt-1 text-caption text-muted">
          Examples are saved results, so they do not use a generation.
        </p>
      </Centered>
    );
  }

  return (
    <div className="grid h-full grid-rows-[48px_minmax(0,1fr)]">
      <ResultToolbar
        showing={showing}
        views={views}
        onView={workspace.setView}
        viewport={viewport}
        onViewport={setViewport}
        rendered={rendered}
        fullscreen={fullscreen}
        onFullscreen={toggleFullscreen}
        onRefresh={() => setReloadKey((k) => k + 1)}
        activePath={openPath}
      />
      <div
        ref={canvas}
        className="relative grid min-h-0 place-items-center overflow-auto bg-canvas p-6 text-center"
      >
        {done && failure ? (
          <FailureBar failure={failure} onDismiss={workspace.dismissFailure} {...actions} />
        ) : null}
        {body}
      </div>
    </div>
  );
}
