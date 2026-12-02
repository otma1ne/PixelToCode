"use client";

import { ACCEPTED_IMAGE_TYPES, FRAMEWORK_LABELS, STYLE_LABELS } from "@pixeltocode/schema";
import { Download, PanelLeft, Plus } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { LogoMark } from "@/components/brand/logo";
import { ThemeMenu } from "@/components/theme-menu";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Resizer } from "@/components/ui/resizer";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { showToast } from "@/components/ui/toast";
import { ExportDialog } from "@/features/export/export-dialog";
import {
  useModEnter,
  useModKeyLabel,
  usePasteScreenshot,
  useScreenshotFile,
} from "@/features/screenshot/hooks";
import { cn } from "@/lib/cn";
import { useMedia } from "@/lib/use-media";
import { useOnline } from "@/lib/use-online";
import { hydrateLayout, SIDEBAR, useLayout } from "./layout";
import { canGenerate, currentFiles, projectName } from "./model";
import { ResultPanel } from "./result-panel";
import { EDIT_SETTINGS_EVENT, Sidebar, SidebarRail } from "./sidebar";
import { hydrateWorkspace, useWorkspace } from "./store";

type MobileView = "setup" | "result";

/** The app: screenshot and settings on the left, the result on the right. */
export function Workspace() {
  const workspace = useWorkspace();
  const layout = useLayout();
  const onFile = useScreenshotFile();
  const mod = useModKeyLabel();
  const [mobileView, setMobileView] = useState<MobileView>("setup");
  const [exporting, setExporting] = useState(false);
  const online = useOnline();
  const narrow = useMedia("(max-width: 720px)");
  const fileInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    hydrateWorkspace();
    hydrateLayout();
  }, []);
  usePasteScreenshot(onFile);
  const ready = canGenerate(workspace) && online;
  useModEnter(() => void workspace.generate(), ready);
  const { result, request, phase, edits } = workspace;
  const canExport = result !== null && request !== null && phase !== "generating";
  const files = useMemo(() => currentFiles({ result, edits }), [result, edits]);
  const sidebarOpen = layout.sidebarOpen || narrow;

  // On a phone, a run and its outcome show on the Result tab.
  const [seenPhase, setSeenPhase] = useState(phase);
  if (phase !== seenPhase) {
    setSeenPhase(phase);
    if (phase === "generating" || phase === "failed" || phase === "limitReached") {
      setMobileView("result");
    }
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "b") {
        e.preventDefault();
        useLayout.getState().set({ sidebarOpen: !useLayout.getState().sidebarOpen });
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const startNew = () => {
    const undo = workspace.startNew();
    setMobileView("setup");
    showToast("Started a new generation. Framework and styling are kept.", {
      label: "Undo",
      run: undo,
    });
  };

  const editSettings = () => {
    layout.set({ sidebarOpen: true });
    setMobileView("setup");
    window.dispatchEvent(new Event(EDIT_SETTINGS_EVENT));
    window.setTimeout(() => {
      document
        .querySelector<HTMLElement>("#settings button, #settings [role=group] button")
        ?.focus();
    }, 0);
  };

  return (
    <div className="grid h-dvh grid-rows-[52px_minmax(0,1fr)] bg-bg max-[720px]:grid-rows-[52px_44px_minmax(0,1fr)]">
      <header className="flex min-w-0 items-center gap-2 border-b border-line pr-2.5 pl-2">
        <Button
          variant="ghost"
          size="icon"
          className="size-control max-[720px]:hidden"
          aria-label={layout.sidebarOpen ? "Collapse sidebar" : "Expand sidebar"}
          aria-expanded={layout.sidebarOpen}
          data-tip={layout.sidebarOpen ? "Collapse sidebar" : "Expand sidebar"}
          data-kbd={`${mod} B`}
          onClick={() => layout.set({ sidebarOpen: !layout.sidebarOpen })}
        >
          <PanelLeft aria-hidden strokeWidth={1.5} />
        </Button>
        <Link
          href="/"
          aria-label="PixelToCode home"
          data-tip="Home"
          className="grid size-control place-items-center rounded-md text-ink hover:bg-hover"
        >
          <LogoMark size={20} />
        </Link>
        <span aria-hidden className="text-[18px] font-light text-faint max-[720px]:hidden">
          /
        </span>
        <h1 className="flex min-w-0 items-center gap-2 text-label max-[720px]:hidden">
          <span className="truncate">{projectName(workspace)}</span>
          {result && request ? (
            <Badge className="text-ink-2">
              {FRAMEWORK_LABELS[request.framework]} · {STYLE_LABELS[request.style]}
            </Badge>
          ) : null}
          {result && workspace.example ? <Badge className="text-ink-2">Example</Badge> : null}
        </h1>
        <div className="ml-auto flex items-center gap-1.5">
          <Button
            aria-label="New generation"
            data-tip="Start over with a new screenshot. Framework and styling are kept."
            disabled={phase === "empty" && !workspace.imageError}
            onClick={startNew}
          >
            <Plus aria-hidden strokeWidth={1.5} />
            <span className="max-[720px]:hidden">New</span>
          </Button>
          <ThemeMenu />
          {/* Lime marks the one main action: Export once there is something to export. */}
          <Button
            variant={canExport ? "primary" : "outline"}
            disabled={!canExport}
            aria-label="Export"
            title={canExport ? undefined : "Generate a component to export it"}
            data-tip={canExport ? "Download the files as a ZIP" : undefined}
            onClick={() => setExporting(true)}
          >
            <Download aria-hidden strokeWidth={1.5} />
            <span className="max-[720px]:hidden">Export</span>
          </Button>
        </div>
      </header>

      <div className="hidden items-center border-b border-line px-3 max-[720px]:flex">
        <SegmentedControl<MobileView>
          label="View"
          fill
          className="w-full"
          value={mobileView}
          options={[
            { value: "setup", label: "Setup" },
            { value: "result", label: "Result" },
          ]}
          onChange={setMobileView}
        />
      </div>

      <main
        className="grid min-h-0 max-[720px]:grid-cols-1"
        style={
          narrow
            ? undefined
            : {
                gridTemplateColumns: sidebarOpen
                  ? `min(${layout.sidebarWidth}px, 40vw) 0 minmax(0,1fr)`
                  : "48px minmax(0,1fr)",
              }
        }
      >
        {sidebarOpen ? (
          <>
            <aside
              aria-label="Screenshot and settings"
              className={cn(
                "flex min-h-0 min-w-0 flex-col border-r border-line max-[720px]:border-r-0",
                mobileView === "result" && "max-[720px]:hidden",
              )}
            >
              <Sidebar onFile={onFile} />
            </aside>
            <Resizer
              label="Resize sidebar"
              value={layout.sidebarWidth}
              min={SIDEBAR.min}
              max={SIDEBAR.max}
              step={16}
              valueText={`${Math.round(layout.sidebarWidth)} pixels`}
              fromDelta={(start, dx) => start + dx}
              onChange={(v) => layout.set({ sidebarWidth: v })}
              onReset={() => layout.set({ sidebarWidth: SIDEBAR.initial })}
              className="max-[720px]:hidden"
            />
          </>
        ) : (
          <SidebarRail onExpand={() => layout.set({ sidebarOpen: true })} />
        )}
        <section
          aria-label="Result"
          className={cn("min-h-0 min-w-0", mobileView === "setup" && "max-[720px]:hidden")}
        >
          <ResultPanel
            onChooseFile={() => fileInput.current?.click()}
            onEditSettings={editSettings}
          />
        </section>
      </main>

      <input
        ref={fileInput}
        type="file"
        hidden
        accept={ACCEPTED_IMAGE_TYPES.join(",")}
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) onFile(file);
          e.target.value = "";
        }}
      />

      {result && request ? (
        <ExportDialog
          open={exporting}
          onClose={() => setExporting(false)}
          result={result}
          request={request}
          files={files}
          editedPaths={Object.keys(edits)}
        />
      ) : null}
    </div>
  );
}
