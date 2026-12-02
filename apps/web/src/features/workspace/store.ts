"use client";

import {
  GenerationResult,
  GenerationSettings,
  type Framework,
  type StyleSystem,
} from "@pixeltocode/schema";
import { create } from "zustand";
import { streamGeneration } from "@/features/generation/client";
import {
  canGenerate,
  exampleOpened,
  failureDismissed,
  fileEdited,
  fileOpened,
  fileReset,
  frameworkChanged,
  generationEvent,
  generationCancelled,
  generationFailed,
  generationStarted,
  INITIAL_WORKSPACE,
  instructionsChanged,
  newGeneration,
  RESULT_VIEWS,
  screenshotAccepted,
  screenshotRejected,
  screenshotRemoved,
  styleChanged,
  viewChanged,
  type ResultView,
  type Screenshot,
  type WorkspacePhase,
  type WorkspaceData,
} from "./model";

interface WorkspaceActions {
  acceptScreenshot: (screenshot: Screenshot) => void;
  rejectScreenshot: (error: string) => void;
  removeScreenshot: () => void;
  setFramework: (framework: Framework) => void;
  setStyle: (style: StyleSystem) => void;
  setInstructions: (instructions: string) => void;
  generate: () => Promise<void>;
  dismissFailure: () => void;
  /** Stops the generation in progress. */
  cancel: () => void;
  /** Clears the screenshot and result. Returns a function that brings them back. */
  startNew: () => () => void;
  openExample: (example: {
    screenshot: Screenshot;
    settings: GenerationSettings;
    result: GenerationResult;
  }) => void;
  setView: (view: ResultView) => void;
  openFile: (path: string) => void;
  editFile: (path: string, content: string) => void;
  resetFile: (path: string) => void;
}

export type WorkspaceStore = WorkspaceData & WorkspaceActions;

const STORAGE_KEY = "ptc-workspace";
/** sessionStorage holds about 5 MB; larger screenshots are kept in memory only. */
const MAX_PERSISTED_SRC = 3_000_000;

function load(): Partial<WorkspaceData> {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const data = JSON.parse(raw) as Partial<WorkspaceData>;
    const settings = GenerationSettings.safeParse(data.settings);
    const request = GenerationSettings.safeParse(data.request);
    const result = GenerationResult.safeParse(data.result);
    const screenshot = data.screenshot ?? null;
    const view: ResultView = RESULT_VIEWS.includes(data.view as ResultView)
      ? (data.view as ResultView)
      : "preview";
    const edits = isStringRecord(data.edits) ? data.edits : {};
    return {
      ...(settings.success ? { settings: settings.data } : {}),
      ...(screenshot ? { screenshot, phase: "uploaded" as const } : {}),
      ...(screenshot && result.success && request.success
        ? {
            result: result.data,
            request: request.data,
            phase: "ready" as const,
            view,
            activeFile: typeof data.activeFile === "string" ? data.activeFile : null,
            edits,
            example: data.example === true,
          }
        : {}),
    };
  } catch {
    return {};
  }
}

function isStringRecord(value: unknown): value is Record<string, string> {
  return (
    typeof value === "object" &&
    value !== null &&
    Object.values(value).every((v) => typeof v === "string")
  );
}

function save(state: WorkspaceData) {
  try {
    const screenshot =
      state.screenshot && state.screenshot.src.length <= MAX_PERSISTED_SRC
        ? state.screenshot
        : null;
    sessionStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        settings: state.settings,
        screenshot,
        request: state.request,
        result: screenshot ? state.result : null,
        view: state.view,
        activeFile: state.activeFile,
        edits: screenshot ? state.edits : {},
        example: state.example,
      }),
    );
  } catch {
    // Storage full or unavailable: the work stays in memory for this page.
  }
}

let controller: AbortController | null = null;

const DATA_KEYS = Object.keys(INITIAL_WORKSPACE) as (keyof WorkspaceData)[];

/** The data part of the store, without the actions, for undo. */
function pickData(state: WorkspaceData): WorkspaceData {
  const restored = Object.fromEntries(
    DATA_KEYS.map((k) => [k, state[k]]),
  ) as unknown as WorkspaceData;
  // A run that was in flight when the snapshot was taken cannot come back.
  const phase: WorkspacePhase = restored.phase === "generating" ? "uploaded" : restored.phase;
  return { ...restored, phase, startedAt: null };
}

/** The workspace survives a reload in the same tab. It is only sent to the server to generate. */
export const useWorkspace = create<WorkspaceStore>()((set, get) => {
  const update = (fn: (s: WorkspaceData) => WorkspaceData) =>
    set((s) => {
      const next = fn(s);
      save(next);
      return next;
    });
  return {
    ...INITIAL_WORKSPACE,
    acceptScreenshot: (screenshot) => update((s) => screenshotAccepted(s, screenshot)),
    rejectScreenshot: (error) => update((s) => screenshotRejected(s, error)),
    removeScreenshot: () => {
      controller?.abort();
      update(screenshotRemoved);
    },
    setFramework: (framework) => update((s) => frameworkChanged(s, framework)),
    setStyle: (style) => update((s) => styleChanged(s, style)),
    setInstructions: (instructions) => update((s) => instructionsChanged(s, instructions)),
    setView: (view) => update((s) => viewChanged(s, view)),
    openFile: (path) => update((s) => fileOpened(s, path)),
    editFile: (path, content) => update((s) => fileEdited(s, path, content)),
    resetFile: (path) => update((s) => fileReset(s, path)),
    dismissFailure: () => update(failureDismissed),
    cancel: () => {
      if (get().phase !== "generating") return;
      controller?.abort();
      controller = null;
      update(generationCancelled);
    },
    startNew: () => {
      if (get().phase === "generating") get().cancel();
      const before = get();
      update(newGeneration);
      return () => {
        if (get().phase === "generating") return;
        update((s) => ({ ...s, ...pickData(before) }));
      };
    },
    openExample: (example) => update((s) => exampleOpened(s, example)),
    generate: async () => {
      const state = get();
      if (!canGenerate(state) || !state.screenshot) return;
      if (typeof navigator !== "undefined" && !navigator.onLine) {
        update((s) =>
          generationFailed(generationStarted(s), {
            code: "network",
            message: "You are offline. Generation needs a connection.",
          }),
        );
        return;
      }
      controller = new AbortController();
      const { signal } = controller;
      update(generationStarted);
      try {
        await streamGeneration(
          state.screenshot,
          state.settings,
          (event) => update((s) => generationEvent(s, event)),
          signal,
        );
      } catch {
        if (signal.aborted) return;
        update((s) =>
          generationFailed(s, {
            code: "network",
            message: "The connection was lost during the generation.",
          }),
        );
      }
    },
  };
});

let hydrated = false;
/** Restores the saved workspace once, after the first client render, to keep hydration stable. */
export function hydrateWorkspace() {
  if (hydrated || typeof window === "undefined") return;
  hydrated = true;
  useWorkspace.setState(load());
}
