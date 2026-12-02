import type { Framework } from "@pixeltocode/schema";

/** Frameworks the preview sandbox can compile. The others would open on the Code tab. */
const PREVIEWABLE: readonly Framework[] = ["angular", "react", "vue", "html"];

export function hasPreview(framework: Framework): boolean {
  return PREVIEWABLE.includes(framework);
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

export type ZoomLevel = "fit" | 50 | 75 | 100;

export const ZOOM_OPTIONS: readonly { value: ZoomLevel; label: string }[] = [
  { value: "fit", label: "Fit to panel" },
  { value: 50, label: "50%" },
  { value: 75, label: "75%" },
  { value: 100, label: "100%" },
];

/**
 * Like fitViewport, but a fixed zoom keeps its scale even when the frame is wider than the
 * canvas; `overflow` then says the canvas has to scroll sideways.
 */
export function zoomViewport(
  viewportWidth: number,
  canvas: { width: number; height: number },
  zoom: ZoomLevel,
): { scale: number; width: number; height: number; overflow: boolean } {
  if (zoom === "fit") return { ...fitViewport(viewportWidth, canvas), overflow: false };
  const scale = zoom / 100;
  const height = Math.round(Math.max(0, canvas.height - STAGE_GUTTER * 2) / scale);
  const overflow = viewportWidth * scale > Math.max(0, canvas.width - STAGE_GUTTER * 2);
  return { scale, width: viewportWidth, height, overflow };
}
