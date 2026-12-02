"use client";

import { create } from "zustand";

export type Zoom = "fit" | 50 | 75 | 100;
export type Density = "auto" | 1 | 2;
export type CompareMode = "swipe" | "fade" | "difference";

/** How the workspace is arranged. A per-viewer convenience: nothing here is sent anywhere. */
export interface LayoutData {
  sidebarOpen: boolean;
  sidebarWidth: number;
  treeWidth: number;
  /** Share of the split view given to the code, from 0.25 to 0.75. */
  split: number;
  /** Show the file tree inside the split view. */
  splitTree: boolean;
  zoom: Zoom;
  density: Density;
  compareMode: CompareMode;
  fade: number;
}

export const SIDEBAR = { min: 280, max: 480, initial: 340 } as const;
export const TREE = { min: 160, max: 360, initial: 220 } as const;
export const SPLIT = { min: 0.25, max: 0.75, initial: 0.5 } as const;

export const INITIAL_LAYOUT: LayoutData = {
  sidebarOpen: true,
  sidebarWidth: SIDEBAR.initial,
  treeWidth: TREE.initial,
  split: SPLIT.initial,
  splitTree: false,
  zoom: "fit",
  density: "auto",
  compareMode: "swipe",
  fade: 0.5,
};

const STORAGE_KEY = "ptc-layout";
const clamp = (v: unknown, min: number, max: number, fallback: number) =>
  typeof v === "number" && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : fallback;

/** Reads saved values one by one, so a bad or old entry falls back to its default. */
export function parseLayout(raw: unknown): LayoutData {
  const d = (typeof raw === "object" && raw !== null ? raw : {}) as Record<string, unknown>;
  return {
    sidebarOpen: typeof d.sidebarOpen === "boolean" ? d.sidebarOpen : INITIAL_LAYOUT.sidebarOpen,
    sidebarWidth: clamp(d.sidebarWidth, SIDEBAR.min, SIDEBAR.max, SIDEBAR.initial),
    treeWidth: clamp(d.treeWidth, TREE.min, TREE.max, TREE.initial),
    split: clamp(d.split, SPLIT.min, SPLIT.max, SPLIT.initial),
    splitTree: d.splitTree === true,
    zoom: d.zoom === 50 || d.zoom === 75 || d.zoom === 100 ? d.zoom : "fit",
    density: d.density === 1 || d.density === 2 ? d.density : "auto",
    compareMode:
      d.compareMode === "fade" || d.compareMode === "difference" ? d.compareMode : "swipe",
    fade: clamp(d.fade, 0, 1, INITIAL_LAYOUT.fade),
  };
}

interface LayoutStore extends LayoutData {
  set: (patch: Partial<LayoutData>) => void;
}

export const useLayout = create<LayoutStore>()((set) => ({
  ...INITIAL_LAYOUT,
  set: (patch) =>
    set((s) => {
      const next = parseLayout({ ...s, ...patch });
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Storage unavailable: the layout lasts for this page.
      }
      return next;
    }),
}));

let hydrated = false;
/** Restores the saved layout after the first client render, to keep hydration stable. */
export function hydrateLayout() {
  if (hydrated || typeof window === "undefined") return;
  hydrated = true;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) useLayout.setState(parseLayout(JSON.parse(raw)));
  } catch {
    // Keep the defaults.
  }
}
