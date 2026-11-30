import type { Framework, StyleSystem } from "@pixeltocode/schema";

/** Frameworks the preview sandbox can compile today. The others show their code only. */
const PREVIEWABLE: readonly Framework[] = ["angular"];

export function hasPreview(framework: Framework): boolean {
  return PREVIEWABLE.includes(framework);
}

/** A limit of the preview worth telling the user about, or null. */
export function previewCaveat(style: StyleSystem): string | null {
  if (style === "tailwind") {
    return "Tailwind classes are not styled in the preview yet. The exported code keeps them.";
  }
  return null;
}

export const VIEWPORTS = [
  { id: "desktop", label: "Desktop", width: 1280 },
  { id: "tablet", label: "Tablet", width: 768 },
  { id: "mobile", label: "Mobile", width: 375 },
] as const;
export type ViewportId = (typeof VIEWPORTS)[number]["id"];

/** Space kept around the frame inside the canvas, in CSS pixels. */
export const STAGE_GUTTER = 24;

/**
 * Scales the frame down when the viewport is wider than the canvas, never up.
 * The frame keeps the full canvas height at that scale.
 */
export function fitViewport(
  viewportWidth: number,
  canvas: { width: number; height: number },
): { scale: number; width: number; height: number } {
  const room = Math.max(0, canvas.width - STAGE_GUTTER * 2);
  const scale = room <= 0 ? 1 : Math.min(1, room / viewportWidth);
  const height = Math.max(0, canvas.height - STAGE_GUTTER * 2) / scale;
  return { scale, width: viewportWidth, height: Math.round(height) };
}
