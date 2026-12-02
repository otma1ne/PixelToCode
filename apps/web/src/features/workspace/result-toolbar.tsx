"use client";

import { Maximize2, Minimize2, Monitor, RefreshCw, Smartphone, Tablet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { MenuSelect } from "@/components/ui/menu-select";
import { SegmentedControl, type SegmentedOption } from "@/components/ui/segmented-control";
import { detectDensity } from "@/features/compare/geometry";
import { VIEWPORTS, ZOOM_OPTIONS, type ViewportId } from "@/features/preview/support";
import { useLayout, type CompareMode, type Density, type Zoom } from "./layout";
import type { ResultView } from "./model";
import { useWorkspace } from "./store";

const VIEWPORT_ICONS = { desktop: Monitor, tablet: Tablet, mobile: Smartphone } as const;

export interface ResultToolbarProps {
  /** The view on screen, or null while there is nothing to show. */
  showing: ResultView | null;
  views: SegmentedOption<ResultView>[];
  onView: (view: ResultView) => void;
  viewport: ViewportId;
  onViewport: (id: ViewportId) => void;
  /** Refresh and fullscreen work on anything the sandbox renders. */
  rendered: boolean;
  fullscreen: boolean;
  onFullscreen: () => void;
  onRefresh: () => void;
  activePath: string | null;
}

/** View switcher, then the controls of the current view, then refresh and fullscreen. */
export function ResultToolbar({
  showing,
  views,
  onView,
  viewport,
  onViewport,
  rendered,
  fullscreen,
  onFullscreen,
  onRefresh,
  activePath,
}: ResultToolbarProps) {
  const layout = useLayout();
  const screenshot = useWorkspace((s) => s.screenshot);

  let context: React.ReactNode;
  if (!showing) {
    context = <span className="text-caption whitespace-nowrap text-muted">No component yet</span>;
  } else if (showing === "preview" || showing === "split") {
    const zoomLabel = layout.zoom === "fit" ? "Fit" : `${layout.zoom}%`;
    context = (
      <>
        <span className="text-caption whitespace-nowrap text-muted max-[1024px]:hidden">
          Component viewport
        </span>
        <SegmentedControl<ViewportId>
          label="Component viewport"
          value={viewport}
          options={VIEWPORTS.map(({ id, label, width }) => {
            const Icon = VIEWPORT_ICONS[id];
            return {
              value: id,
              label: `${label} · ${width} px`,
              tip: `${label} · ${width} px`,
              icon: <Icon aria-hidden strokeWidth={1.5} className="size-4" />,
            };
          })}
          onChange={onViewport}
        />
        <MenuSelect<string>
          label="Zoom"
          value={String(layout.zoom)}
          display={zoomLabel}
          options={ZOOM_OPTIONS.map((o) => ({ value: String(o.value), label: o.label }))}
          onChange={(v) => layout.set({ zoom: (v === "fit" ? "fit" : Number(v)) as Zoom })}
          className="min-w-16 max-[720px]:hidden"
        />
      </>
    );
  } else if (showing === "code") {
    const parts = (activePath ?? "").split("/");
    context = (
      <span
        aria-label="File path"
        className="truncate font-mono text-mono-sm text-muted max-[1024px]:hidden"
      >
        {parts.slice(0, -1).join(" / ")}
        {parts.length > 1 ? " / " : ""}
        <b className="font-medium text-ink-2">{parts[parts.length - 1]}</b>
      </span>
    );
  } else {
    const detected = screenshot ? detectDensity(screenshot) : 1;
    const density = layout.density === "auto" ? detected : layout.density;
    context = (
      <>
        <SegmentedControl<CompareMode>
          label="Compare mode"
          value={layout.compareMode}
          options={[
            { value: "swipe", label: "Swipe" },
            { value: "fade", label: "Fade" },
            { value: "difference", label: "Difference" },
          ]}
          onChange={(compareMode) => layout.set({ compareMode })}
        />
        {layout.compareMode === "fade" ? (
          <input
            type="range"
            min={0}
            max={100}
            value={Math.round(layout.fade * 100)}
            onChange={(e) => layout.set({ fade: Number(e.target.value) / 100 })}
            aria-label="Generated component opacity"
            data-tip={`Generated at ${Math.round(layout.fade * 100)}%`}
            className="w-[100px] accent-[var(--sel)] max-[720px]:w-16"
          />
        ) : null}
        <MenuSelect<string>
          label="Screenshot density"
          tip="Screenshot pixel density. Both layers use the same CSS size."
          value={String(layout.density)}
          display={`${density}x${layout.density === "auto" ? " · auto" : ""}`}
          options={[
            { value: "auto", label: `Auto (detected ${detected}x)` },
            { value: "1", label: "1x", hint: "One pixel per CSS pixel" },
            { value: "2", label: "2x", hint: "High density capture" },
          ]}
          onChange={(v) => layout.set({ density: (v === "auto" ? "auto" : Number(v)) as Density })}
          className="max-[720px]:hidden"
        />
      </>
    );
  }

  return (
    <div
      role="toolbar"
      aria-label="Result toolbar"
      className="flex min-w-0 items-center gap-2 overflow-hidden border-b border-line px-2 max-[720px]:gap-1 max-[720px]:px-1.5"
    >
      <SegmentedControl<ResultView>
        label="Result view"
        value={showing ?? "preview"}
        options={views}
        onChange={onView}
      />
      <div className="flex min-w-0 flex-1 items-center justify-center gap-1.5 overflow-hidden max-[720px]:justify-end">
        {context}
      </div>
      <div className="flex gap-0.5">
        <Button
          variant="ghost"
          size="icon"
          className="size-control"
          disabled={!rendered}
          aria-label="Refresh preview"
          data-tip="Refresh preview"
          onClick={onRefresh}
        >
          <RefreshCw aria-hidden strokeWidth={1.5} />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          className="size-control max-[720px]:hidden"
          disabled={!rendered}
          aria-label={fullscreen ? "Exit fullscreen" : "Fullscreen preview"}
          data-tip={fullscreen ? "Exit fullscreen" : "Fullscreen preview"}
          onClick={onFullscreen}
        >
          {fullscreen ? (
            <Minimize2 aria-hidden strokeWidth={1.5} />
          ) : (
            <Maximize2 aria-hidden strokeWidth={1.5} />
          )}
        </Button>
      </div>
    </div>
  );
}
