/** Room kept under the stage for the one-line legend, in CSS pixels. */
export const BAR_SPACE = 40;
const GUTTER = 24;

/**
 * The CSS size the screenshot stands for. Screenshots wider than 1600 px are taken on high
 * density screens almost always, so they are read at 2x: a 2560 px capture is a 1280 px page.
 */
export function screenshotViewport(
  image: { width: number; height: number; density?: 1 | 2 },
  override: "auto" | 1 | 2 = "auto",
): {
  width: number;
  height: number;
  density: number;
} {
  const density = override === "auto" ? detectDensity(image) : override;
  return {
    width: Math.round(image.width / density),
    height: Math.round(image.height / density),
    density,
  };
}

/**
 * The density the screenshot states, or a guess from the width alone. Narrow 2x captures without
 * a stated density need the 2x override.
 */
export function detectDensity(image: { width: number; density?: 1 | 2 }): 1 | 2 {
  if (image.density) return image.density;
  return image.width > 1600 ? 2 : 1;
}

/** Scales the compare box down to fit the canvas, above the bar; never up. */
export function fitCompare(
  box: { width: number; height: number },
  canvas: { width: number; height: number },
): number {
  const w = (canvas.width - GUTTER * 2) / box.width;
  const h = (canvas.height - GUTTER - BAR_SPACE) / box.height;
  return Math.max(0.05, Math.min(1, w, h));
}

/** Moves the swipe handle by one keyboard step: 10 px, or 1 px with Shift. */
export function stepSwipe(
  position: number,
  width: number,
  direction: -1 | 1,
  fine: boolean,
): number {
  const step = (fine ? 1 : 10) / width;
  return clamp01(position + direction * step);
}

export function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}
