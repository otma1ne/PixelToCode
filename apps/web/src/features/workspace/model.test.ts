import { describe, expect, it } from "vitest";
import {
  activeFile,
  canGenerate,
  currentFiles,
  exampleOpened,
  failureDismissed,
  generationCancelled,
  newGeneration,
  fileEdited,
  fileOpened,
  fileReset,
  generationEvent,
  generationStarted,
  frameworkChanged,
  INITIAL_WORKSPACE,
  instructionsChanged,
  projectName,
  screenshotAccepted,
  screenshotRejected,
  screenshotRemoved,
  styleChanged,
  viewChanged,
  type Screenshot,
} from "./model";

const shot: Screenshot = {
  src: "/examples/invite-members.png",
  name: "invite-members.png",
  type: "image/png",
  bytes: 90_720,
  width: 1280,
  height: 1232,
  example: true,
};

describe("screenshot transitions", () => {
  it("moves to uploaded and clears a previous error", () => {
    const rejected = screenshotRejected(
      INITIAL_WORKSPACE,
      "notes.pdf is not a PNG, JPEG or WebP image.",
    );
    const next = screenshotAccepted(rejected, shot);
    expect(next.phase).toBe("uploaded");
    expect(next.imageError).toBeNull();
    expect(canGenerate(next)).toBe(true);
    expect(projectName(next)).toBe("invite-members");
  });

  it("keeps the current screenshot when a new file is rejected", () => {
    const next = screenshotRejected(screenshotAccepted(INITIAL_WORKSPACE, shot), "Too large");
    expect(next.screenshot).toBe(shot);
    expect(next.imageError).toBe("Too large");
  });

  it("returns to empty on removal", () => {
    const next = screenshotRemoved(screenshotAccepted(INITIAL_WORKSPACE, shot));
    expect(next.phase).toBe("empty");
    expect(canGenerate(next)).toBe(false);
    expect(projectName(next)).toBe("New component");
  });
});

describe("settings transitions", () => {
  it("falls back to CSS when switching from SCSS to HTML", () => {
    const next = frameworkChanged(INITIAL_WORKSPACE, "html");
    expect(INITIAL_WORKSPACE.settings.style).toBe("scss");
    expect(next.settings).toMatchObject({ framework: "html", style: "css" });
  });

  it("keeps Tailwind when switching to HTML", () => {
    const tailwind = styleChanged(INITIAL_WORKSPACE, "tailwind");
    expect(frameworkChanged(tailwind, "html").settings.style).toBe("tailwind");
  });

  it("ignores an unsupported style", () => {
    const html = frameworkChanged(INITIAL_WORKSPACE, "html");
    expect(styleChanged(html, "scss")).toBe(html);
  });

  it("caps instructions at 500 characters", () => {
    const next = instructionsChanged(INITIAL_WORKSPACE, "a".repeat(600));
    expect(next.settings.instructions).toHaveLength(500);
  });
});

describe("generation transitions", () => {
  const uploaded = screenshotAccepted(INITIAL_WORKSPACE, shot);
  const result = {
    componentName: "InviteMembersCard",
    summary: "Card",
    entry: "src/app/invite-members-card/invite-members-card.component.ts",
    files: [{ path: "src/app/invite-members-card/invite-members-card.component.ts", content: "" }],
    subcomponents: [],
    dependencies: [],
    removedDependencies: [],
    assumptions: [],
    durationMs: 4300,
    usage: { inputTokens: 1, cachedInputTokens: 0, outputTokens: 1, costUsd: 0 },
  };

  it("records the request, then each step with its time, then the result", () => {
    let s = generationStarted(uploaded);
    expect(s.phase).toBe("generating");
    expect(s.request).toEqual(uploaded.settings);
    expect(canGenerate(s)).toBe(false);
    s = generationEvent(s, { type: "step", step: "checks", status: "running" });
    s = generationEvent(s, { type: "step", step: "checks", status: "done", ms: 12 });
    s = generationEvent(s, { type: "step", step: "image", status: "running" });
    expect(s.steps).toEqual([
      { step: "checks", status: "done", ms: 12 },
      { step: "image", status: "running", ms: undefined },
    ]);
    s = generationEvent(s, { type: "result", result });
    expect(s.phase).toBe("ready");
    expect(projectName(s)).toBe("InviteMembersCard");
  });

  it("separates limits from failures", () => {
    const started = generationStarted(uploaded);
    expect(
      generationEvent(started, { type: "error", code: "limit_reached", message: "m", resetAt: "x" })
        .phase,
    ).toBe("limitReached");
    expect(
      generationEvent(started, { type: "error", code: "model_timeout", message: "m" }).phase,
    ).toBe("failed");
  });

  it("cancels on the running step and keeps the screenshot, settings and previous result", () => {
    let s = generationStarted(uploaded, 1000);
    expect(s.startedAt).toBe(1000);
    s = generationEvent(s, { type: "step", step: "checks", status: "done", ms: 12 });
    s = generationEvent(s, { type: "step", step: "model", status: "running" });
    const cancelled = generationCancelled(s);
    expect(cancelled.phase).toBe("failed");
    expect(cancelled.failure).toMatchObject({ code: "cancelled", step: "model" });
    expect(cancelled.screenshot).toBe(shot);
    expect(cancelled.startedAt).toBeNull();
    expect(generationCancelled(uploaded)).toBe(uploaded);

    const ready = generationEvent(generationStarted(uploaded), { type: "result", result });
    const again = generationCancelled(generationStarted(ready));
    expect(again.result).toBe(result);
    expect(failureDismissed(again).phase).toBe("ready");
  });

  it("starts over without the screenshot but with the same settings", () => {
    const ready = generationEvent(generationStarted(frameworkChanged(uploaded, "vue")), {
      type: "result",
      result,
    });
    const next = newGeneration(ready);
    expect(next.phase).toBe("empty");
    expect(next.screenshot).toBeNull();
    expect(next.result).toBeNull();
    expect(next.settings.framework).toBe("vue");
  });

  it("opens a saved example without a generation", () => {
    const next = exampleOpened(INITIAL_WORKSPACE, {
      screenshot: shot,
      settings: { framework: "angular", style: "scss", instructions: "" },
      result,
    });
    expect(next.phase).toBe("ready");
    expect(next.example).toBe(true);
    expect(next.steps).toEqual([]);
    expect(next.activeFile).toBe(result.entry);
  });

  it("ignores a new screenshot during a generation, and clears the result after", () => {
    const started = generationStarted(uploaded);
    expect(screenshotAccepted(started, { ...shot, name: "other.png" })).toBe(started);
    const ready = generationEvent(started, { type: "result", result });
    const next = screenshotAccepted(ready, { ...shot, name: "other.png" });
    expect(next.result).toBeNull();
    expect(next.phase).toBe("uploaded");
  });
});

describe("result view and edits", () => {
  const result = {
    componentName: "InviteMembersCard",
    summary: "Card",
    entry: "src/app/card/card.component.ts",
    files: [
      { path: "src/app/card/card.component.ts", content: "ts" },
      { path: "src/app/card/card.component.html", content: "<p>hi</p>" },
    ],
    subcomponents: [],
    dependencies: [],
    removedDependencies: [],
    assumptions: [],
    durationMs: 1000,
    usage: { inputTokens: 1, cachedInputTokens: 0, outputTokens: 1, costUsd: 0 },
  };

  const ready = (framework: "angular" | "react" = "angular") => {
    const start = generationStarted(
      frameworkChanged(screenshotAccepted(INITIAL_WORKSPACE, shot), framework),
    );
    return generationEvent(start, { type: "result", result });
  };

  it("opens the preview with the entry file selected", () => {
    expect(ready().view).toBe("preview");
    expect(ready().activeFile).toBe(result.entry);
    expect(ready("react").view).toBe("preview");
  });

  it("opens a file in the code view and ignores unknown paths", () => {
    const next = fileOpened(ready(), "src/app/card/card.component.html");
    expect(next).toMatchObject({ view: "code", activeFile: "src/app/card/card.component.html" });
    expect(fileOpened(next, "nope.ts")).toBe(next);
  });

  it("applies edits to the current files and forgets them when the text is back", () => {
    const html = "src/app/card/card.component.html";
    const edited = fileEdited(ready(), html, "<p>bye</p>");
    expect(currentFiles(edited)[1]).toEqual({ path: html, content: "<p>bye</p>" });
    expect(fileEdited(edited, html, "<p>hi</p>").edits).toEqual({});
    expect(fileReset(edited, html).edits).toEqual({});
    expect(viewChanged(edited, "code").view).toBe("code");
  });

  it("drops edits when a new result arrives or the screenshot changes", () => {
    const edited = fileEdited(ready(), result.entry, "changed");
    const again = generationEvent(generationStarted(edited), { type: "result", result });
    expect(again.edits).toEqual({});
    expect(screenshotAccepted(edited, shot).edits).toEqual({});
  });

  it("falls back to the entry file when the open one is gone", () => {
    expect(activeFile({ result, activeFile: "gone.ts" })).toBe(result.entry);
    expect(activeFile({ result: null, activeFile: null })).toBeNull();
  });
});
