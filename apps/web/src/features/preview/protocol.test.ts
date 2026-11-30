import { describe, expect, it } from "vitest";
import { nextStatus, readPreviewMessage, renderMessage, type PreviewStatus } from "./protocol";
import { fitViewport, hasPreview, previewCaveat } from "./support";

const frame = {} as Window;

describe("readPreviewMessage", () => {
  it("accepts a valid message from the frame", () => {
    const msg = readPreviewMessage({ source: frame, data: { type: "pong", id: "1" } }, frame);
    expect(msg).toEqual({ type: "pong", id: "1" });
  });

  it("ignores other windows and malformed data", () => {
    expect(
      readPreviewMessage({ source: {} as Window, data: { type: "pong", id: "1" } }, frame),
    ).toBeNull();
    expect(readPreviewMessage({ source: frame, data: { type: "nope" } }, frame)).toBeNull();
    expect(readPreviewMessage({ source: frame, data: { type: "pong", id: "1" } }, null)).toBeNull();
  });
});

describe("nextStatus", () => {
  const rendering: PreviewStatus = { kind: "rendering", first: false };

  it("moves to rendered or error for the latest render", () => {
    expect(nextStatus(rendering, { type: "rendered", id: "2", timings: {} }, 2)).toEqual({
      kind: "rendered",
    });
    expect(
      nextStatus(rendering, { type: "compileError", id: "2", file: "a.ts", message: "bad" }, 2),
    ).toEqual({ kind: "error", error: "compile", message: "bad", file: "a.ts" });
  });

  it("ignores answers to an older render", () => {
    expect(nextStatus(rendering, { type: "rendered", id: "1", timings: {} }, 2)).toBe(rendering);
  });

  it("reports runtime errors from event handlers", () => {
    expect(
      nextStatus({ kind: "rendered" }, { type: "runtimeError", id: "", message: "boom" }, 3),
    ).toEqual({ kind: "error", error: "runtime", message: "boom" });
  });

  it("keeps the status on size messages", () => {
    expect(nextStatus(rendering, { type: "size", width: 1, height: 1 }, 1)).toBe(rendering);
  });
});

describe("renderMessage", () => {
  it("builds a message the sandbox accepts", () => {
    const msg = renderMessage(4, {
      framework: "angular",
      style: "css",
      entry: "a.ts",
      files: [{ path: "a.ts", content: "" }],
    });
    expect(msg).toMatchObject({ type: "render", id: "4", entry: "a.ts" });
  });
});

describe("support", () => {
  it("only previews Angular for now", () => {
    expect(hasPreview("angular")).toBe(true);
    expect(hasPreview("react")).toBe(false);
  });

  it("warns about Tailwind only", () => {
    expect(previewCaveat("tailwind")).toMatch(/Tailwind/);
    expect(previewCaveat("scss")).toBeNull();
  });

  it("scales a wide viewport down and keeps the canvas height", () => {
    expect(fitViewport(1280, { width: 688, height: 548 })).toEqual({
      scale: 0.5,
      width: 1280,
      height: 1000,
    });
    expect(fitViewport(375, { width: 1000, height: 600 })).toEqual({
      scale: 1,
      width: 375,
      height: 552,
    });
  });
});
