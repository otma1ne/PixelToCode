import {
  DEFAULT_SETTINGS,
  isSupportedCombination,
  MAX_INSTRUCTIONS_LENGTH,
  supportedStyles,
  type AcceptedImageType,
  type Framework,
  type GenerationErrorCode,
  type GenerationEvent,
  type GenerationResult,
  type GenerationSettings,
  type GeneratedFile,
  type GenerationStep,
  type StyleSystem,
} from "@pixeltocode/schema";
import { hasPreview } from "@/features/preview/support";

export interface Screenshot {
  /** Data URL of an uploaded file, or a site path for a built-in example. */
  src: string;
  name: string;
  type: AcceptedImageType;
  bytes: number;
  width: number;
  height: number;
  example: boolean;
  /** Device pixels per CSS pixel, when known, as for the built-in examples. */
  density?: 1 | 2;
}

export type WorkspacePhase =
  | "empty"
  | "uploaded"
  | "generating"
  | "ready"
  | "failed"
  | "limitReached";

export interface StepState {
  step: GenerationStep;
  status: "running" | "done";
  ms?: number;
}

export interface Failure {
  code: GenerationErrorCode | "network" | "cancelled";
  message: string;
  resetAt?: string;
  /** For a cancelled run: the step that was running when it stopped. */
  step?: GenerationStep;
}

/** What the result side shows. */
export type ResultView = "preview" | "code" | "split" | "compare";

export const RESULT_VIEWS: readonly ResultView[] = ["preview", "code", "split", "compare"];

export interface WorkspaceData {
  phase: WorkspacePhase;
  screenshot: Screenshot | null;
  settings: GenerationSettings;
  /** Why the last file was rejected, shown under the drop zone. */
  imageError: string | null;
  /** Settings of the generation in progress or last finished, shown in the sidebar. */
  request: GenerationSettings | null;
  steps: StepState[];
  result: GenerationResult | null;
  failure: Failure | null;
  view: ResultView;
  /** Path of the file open in the code view. */
  activeFile: string | null;
  /** Files changed by hand, by path. The preview renders them instead of the generated ones. */
  edits: Record<string, string>;
  /** Client time the current generation started, for the elapsed time. Not saved. */
  startedAt: number | null;
  /** The result is a saved example, not a generation of this visitor. */
  example: boolean;
}

export const INITIAL_WORKSPACE: WorkspaceData = {
  phase: "empty",
  screenshot: null,
  settings: DEFAULT_SETTINGS,
  imageError: null,
  request: null,
  steps: [],
  result: null,
  failure: null,
  view: "preview",
  activeFile: null,
  edits: {},
  startedAt: null,
  example: false,
};

const CLEARED_GENERATION: Pick<
  WorkspaceData,
  | "request"
  | "steps"
  | "result"
  | "failure"
  | "view"
  | "activeFile"
  | "edits"
  | "startedAt"
  | "example"
> = {
  request: null,
  steps: [],
  result: null,
  failure: null,
  view: "preview",
  activeFile: null,
  edits: {},
  startedAt: null,
  example: false,
};

// Transitions are pure so they can be tested without React.

/** A new screenshot starts over: the previous result belonged to the previous image. */
export function screenshotAccepted(state: WorkspaceData, screenshot: Screenshot): WorkspaceData {
  if (state.phase === "generating") return state;
  return { ...state, ...CLEARED_GENERATION, screenshot, imageError: null, phase: "uploaded" };
}

export function screenshotRejected(state: WorkspaceData, error: string): WorkspaceData {
  return { ...state, imageError: error };
}

export function screenshotRemoved(state: WorkspaceData): WorkspaceData {
  return { ...state, ...CLEARED_GENERATION, screenshot: null, imageError: null, phase: "empty" };
}

/** Changing the framework keeps the style when it still works, otherwise falls back to the first supported one. */
export function frameworkChanged(state: WorkspaceData, framework: Framework): WorkspaceData {
  const { style } = state.settings;
  const nextStyle = isSupportedCombination(framework, style)
    ? style
    : (supportedStyles(framework)[0] as StyleSystem);
  return { ...state, settings: { ...state.settings, framework, style: nextStyle } };
}

/** Unsupported styles are ignored: the interface never offers them. */
export function styleChanged(state: WorkspaceData, style: StyleSystem): WorkspaceData {
  if (!isSupportedCombination(state.settings.framework, style)) return state;
  return { ...state, settings: { ...state.settings, style } };
}

export function instructionsChanged(state: WorkspaceData, instructions: string): WorkspaceData {
  return {
    ...state,
    settings: { ...state.settings, instructions: instructions.slice(0, MAX_INSTRUCTIONS_LENGTH) },
  };
}

export function canGenerate(state: WorkspaceData): boolean {
  return state.screenshot !== null && state.phase !== "generating";
}

export function generationStarted(state: WorkspaceData, now = Date.now()): WorkspaceData {
  if (!canGenerate(state)) return state;
  return {
    ...state,
    phase: "generating",
    request: state.settings,
    steps: [],
    failure: null,
    startedAt: now,
  };
}

/** The step running now, or the last one the server finished. */
export function currentStep(steps: readonly StepState[]): GenerationStep | null {
  const running = steps.find((s) => s.status === "running");
  return running?.step ?? steps[steps.length - 1]?.step ?? null;
}

/**
 * The visitor stopped the run. The screenshot and settings stay; a previous result stays too.
 * The server already reserved the generation, so it still counts toward the daily limit.
 */
export function generationCancelled(state: WorkspaceData): WorkspaceData {
  if (state.phase !== "generating") return state;
  return {
    ...state,
    phase: "failed",
    startedAt: null,
    failure: {
      code: "cancelled",
      message: "No files were produced.",
      step: currentStep(state.steps) ?? undefined,
    },
  };
}

/** Starts over from an empty workspace. Framework, styling and instructions are kept. */
export function newGeneration(state: WorkspaceData): WorkspaceData {
  if (state.phase === "generating") return state;
  return { ...state, ...CLEARED_GENERATION, screenshot: null, imageError: null, phase: "empty" };
}

/** Opens a saved example: its screenshot, settings and result, without a generation. */
export function exampleOpened(
  state: WorkspaceData,
  example: { screenshot: Screenshot; settings: GenerationSettings; result: GenerationResult },
): WorkspaceData {
  if (state.phase === "generating") return state;
  return {
    ...state,
    ...CLEARED_GENERATION,
    screenshot: example.screenshot,
    imageError: null,
    settings: example.settings,
    request: example.settings,
    result: example.result,
    phase: "ready",
    activeFile: example.result.entry,
    example: true,
  };
}

/** Applies one server event. Steps update in place so each one keeps its measured time. */
export function generationEvent(state: WorkspaceData, event: GenerationEvent): WorkspaceData {
  if (state.phase !== "generating") return state;
  if (event.type === "step") {
    const others = state.steps.filter((s) => s.step !== event.step);
    const index = state.steps.findIndex((s) => s.step === event.step);
    const next: StepState = { step: event.step, status: event.status, ms: event.ms };
    const steps =
      index === -1 ? [...others, next] : state.steps.map((s, i) => (i === index ? next : s));
    return { ...state, steps };
  }
  if (event.type === "result") {
    // A new result replaces the old files, so hand edits of the old ones no longer apply.
    const framework = state.request?.framework ?? state.settings.framework;
    return {
      ...state,
      phase: "ready",
      result: event.result,
      failure: null,
      view: hasPreview(framework) ? (state.view === "code" ? "preview" : state.view) : "code",
      activeFile: event.result.entry,
      edits: {},
      startedAt: null,
      example: false,
    };
  }
  return generationFailed(state, {
    code: event.code,
    message: event.message,
    resetAt: event.resetAt,
  });
}

export function generationFailed(state: WorkspaceData, failure: Failure): WorkspaceData {
  const limited = failure.code === "limit_reached" || failure.code === "budget_exhausted";
  // A failed retry keeps the previous result visible.
  return { ...state, phase: limited ? "limitReached" : "failed", failure, startedAt: null };
}

/** Hides the last failure. A previous result, if any, is the current state again. */
export function failureDismissed(state: WorkspaceData): WorkspaceData {
  if (!state.failure || state.phase === "generating") return state;
  const phase: WorkspacePhase = state.result ? "ready" : state.screenshot ? "uploaded" : "empty";
  return { ...state, failure: null, phase };
}

/** "invite-members.png" → "invite-members", used as the project name in the top bar. */
export function projectName(state: WorkspaceData): string {
  if (state.result) return state.result.componentName;
  return state.screenshot ? state.screenshot.name.replace(/\.[^.]+$/, "") : "New component";
}

function without(record: Record<string, string>, key: string): Record<string, string> {
  return Object.fromEntries(Object.entries(record).filter(([k]) => k !== key));
}

export function viewChanged(state: WorkspaceData, view: ResultView): WorkspaceData {
  return { ...state, view };
}

/** Opens a generated file in the code view. Unknown paths are ignored. */
export function fileOpened(state: WorkspaceData, path: string): WorkspaceData {
  if (!state.result?.files.some((f) => f.path === path)) return state;
  // Split already shows the code next to the preview.
  return { ...state, view: state.view === "split" ? "split" : "code", activeFile: path };
}

/** Records a hand edit. Typing the original text back counts as no edit. */
export function fileEdited(state: WorkspaceData, path: string, content: string): WorkspaceData {
  const original = state.result?.files.find((f) => f.path === path);
  if (!original) return state;
  const others = without(state.edits, path);
  const edits = content === original.content ? others : { ...others, [path]: content };
  return { ...state, edits };
}

export function fileReset(state: WorkspaceData, path: string): WorkspaceData {
  if (!(path in state.edits)) return state;
  return { ...state, edits: without(state.edits, path) };
}

/** The files as they are now: generated, with hand edits applied. */
export function currentFiles(state: Pick<WorkspaceData, "result" | "edits">): GeneratedFile[] {
  if (!state.result) return [];
  return state.result.files.map((f) =>
    f.path in state.edits ? { path: f.path, content: state.edits[f.path] as string } : f,
  );
}

/** The open file, falling back to the entry file when the saved one is gone. */
export function activeFile(state: Pick<WorkspaceData, "result" | "activeFile">): string | null {
  const { result } = state;
  if (!result) return null;
  if (state.activeFile && result.files.some((f) => f.path === state.activeFile)) {
    return state.activeFile;
  }
  return result.files.some((f) => f.path === result.entry)
    ? result.entry
    : (result.files[0]?.path ?? null);
}
