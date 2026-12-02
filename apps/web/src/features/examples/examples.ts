import { GenerationResult, GenerationSettings } from "@pixeltocode/schema";
import type { Screenshot } from "@/features/workspace/model";
import dashboard from "./data/dashboard.json";
import invite from "./data/invite.json";
import pricing from "./data/pricing.json";
import signup from "./data/signup.json";

export interface Example {
  id: string;
  title: string;
  /** How much the screenshot asks of the model: Simple, Medium or Complex. */
  level: string;
  /** The page width the screenshot was taken at, in CSS pixels. */
  viewportWidth: number;
  screenshot: Screenshot;
  settings: GenerationSettings;
  result: GenerationResult;
}

/** The examples were captured at a known page width, so their density is not a guess. */
function withDensity(screenshot: Screenshot, viewportWidth: number): Screenshot {
  return { ...screenshot, density: screenshot.width >= viewportWidth * 2 ? 2 : 1 };
}

function load(raw: {
  id: string;
  title: string;
  level: string;
  viewportWidth: number;
  screenshot: unknown;
  settings: unknown;
  result: unknown;
}): Example {
  return {
    id: raw.id,
    title: raw.title,
    level: raw.level,
    viewportWidth: raw.viewportWidth,
    screenshot: withDensity(raw.screenshot as Screenshot, raw.viewportWidth),
    settings: GenerationSettings.parse(raw.settings),
    result: GenerationResult.parse(raw.result),
  };
}

/**
 * Saved outputs for the example screenshots, stored in the repository. Opening one shows its
 * preview and code without calling the model, so it never uses a visitor's generations.
 * Refresh them with scripts/save-examples.mjs against a running app.
 */
export const EXAMPLES: readonly Example[] = [invite, pricing, signup, dashboard].map(load);

export function exampleById(id: string): Example | undefined {
  return EXAMPLES.find((e) => e.id === id);
}
