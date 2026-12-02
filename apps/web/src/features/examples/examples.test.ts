import { isSupportedCombination } from "@pixeltocode/schema";
import { describe, expect, it } from "vitest";
import { EXAMPLES } from "./examples";

describe("saved examples", () => {
  it("are valid results with their entry file present", () => {
    expect(EXAMPLES.map((e) => e.id)).toEqual(["invite", "pricing", "signup", "dashboard"]);
    for (const e of EXAMPLES) {
      expect(isSupportedCombination(e.settings.framework, e.settings.style)).toBe(true);
      expect(e.result.files.some((f) => f.path === e.result.entry)).toBe(true);
      expect(e.screenshot.src).toMatch(/^\/examples\/.+\.png$/);
    }
  });

  it("state the density their screenshots were captured at", () => {
    expect(EXAMPLES.map((e) => e.screenshot.width / (e.screenshot.density ?? 1))).toEqual(
      EXAMPLES.map((e) => e.viewportWidth),
    );
  });
});
