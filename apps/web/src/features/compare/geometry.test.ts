import { describe, expect, it } from "vitest";
import { clamp01, fitCompare, screenshotViewport, stepSwipe } from "./geometry";

describe("compare geometry", () => {
  it("reads wide screenshots at 2x", () => {
    expect(screenshotViewport({ width: 1280, height: 1232 })).toEqual({
      width: 1280,
      height: 1232,
      density: 1,
    });
    expect(screenshotViewport({ width: 2560, height: 1600 })).toEqual({
      width: 1280,
      height: 800,
      density: 2,
    });
  });

  it("follows a manual density over the guess", () => {
    expect(screenshotViewport({ width: 1280, height: 1232 }, 2)).toEqual({
      width: 640,
      height: 616,
      density: 2,
    });
    expect(screenshotViewport({ width: 2560, height: 1600 }, 1).width).toBe(2560);
  });

  it("trusts a density the screenshot states over the guess", () => {
    expect(screenshotViewport({ width: 1280, height: 1232, density: 2 }).width).toBe(640);
    expect(screenshotViewport({ width: 1280, height: 1232, density: 2 }, 1).width).toBe(1280);
  });

  it("fits the box in the canvas above the bar, never scaling up", () => {
    expect(fitCompare({ width: 1280, height: 400 }, { width: 688, height: 800 })).toBeCloseTo(0.5);
    expect(fitCompare({ width: 400, height: 300 }, { width: 2000, height: 2000 })).toBe(1);
    expect(fitCompare({ width: 400, height: 1000 }, { width: 2000, height: 564 })).toBeCloseTo(0.5);
  });

  it("steps the swipe handle by 10 px, or 1 px with Shift, inside the box", () => {
    expect(stepSwipe(0.5, 1000, 1, false)).toBeCloseTo(0.51);
    expect(stepSwipe(0.5, 1000, -1, true)).toBeCloseTo(0.499);
    expect(stepSwipe(1, 1000, 1, false)).toBe(1);
    expect(clamp01(-2)).toBe(0);
  });
});
