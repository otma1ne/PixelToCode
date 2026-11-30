"use client";

import { FRAMEWORK_LABELS, STYLE_LABELS } from "@pixeltocode/schema";
import { Download } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { LogoMark } from "@/components/brand/logo";
import { ThemeMenu } from "@/components/theme-menu";
import { Button } from "@/components/ui/button";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/cn";
import { useOnline } from "@/lib/use-online";
import { useModEnter, usePasteScreenshot, useScreenshotFile } from "@/features/screenshot/hooks";
import { buildZip, downloadZip, exportFiles, zipName } from "@/features/export/build";
import { canGenerate, currentFiles, projectName } from "./model";
import { ScreenshotColumn } from "./screenshot-column";
import { ResultPanel } from "./result-panel";
import { hydrateWorkspace, useWorkspace } from "./store";

type MobileView = "chat" | "result";

/** The app: screenshot and settings on the left, the result on the right. */
export function Workspace() {
  const workspace = useWorkspace();
  const onFile = useScreenshotFile();
  const [mobileView, setMobileView] = useState<MobileView>("chat");
  const online = useOnline();

  useEffect(() => hydrateWorkspace(), []);
  usePasteScreenshot(onFile);
  const ready = canGenerate(workspace) && online;
  useModEnter(() => void workspace.generate(), ready);
  const { result, request } = workspace;
  const canExport = result !== null && request !== null && workspace.phase !== "generating";

  const exportZip = () => {
    if (!result || !request) return;
    const files = exportFiles(
      result,
      request,
      currentFiles(workspace),
      Object.keys(workspace.edits),
    );
    downloadZip(zipName(result, request), buildZip(files));
  };

  return (
    <div className="grid h-dvh grid-rows-[52px_minmax(0,1fr)] bg-bg max-[720px]:grid-rows-[52px_44px_minmax(0,1fr)]">
      <header className="flex items-center gap-2.5 border-b border-line pr-2.5 pl-4">
        <Link href="/" aria-label="PixelToCode home" className="text-ink">
          <LogoMark />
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
        </h1>
        <div className="ml-auto flex items-center gap-1.5">
          <ThemeMenu />
          {/* Lime marks the one main action: Export once there is something to export. */}
          <Button
            variant={canExport ? "primary" : "outline"}
            disabled={!canExport}
            title={canExport ? "Download the files as a ZIP" : "Generate a component to export it"}
            onClick={exportZip}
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
            { value: "chat", label: "Chat" },
            { value: "result", label: "Result" },
          ]}
          onChange={setMobileView}
        />
      </div>

      <main className="grid min-h-0 grid-cols-[380px_minmax(0,1fr)] max-[1024px]:grid-cols-[320px_minmax(0,1fr)] max-[720px]:grid-cols-1">
        <aside
          aria-label="Screenshot and settings"
          className={cn(
            "flex min-h-0 flex-col border-r border-line max-[720px]:border-r-0",
            mobileView === "result" && "max-[720px]:hidden",
          )}
        >
          <ScreenshotColumn onFile={onFile} />
        </aside>
        <section
          aria-label="Result"
          className={cn("min-h-0 min-w-0", mobileView === "chat" && "max-[720px]:hidden")}
        >
          <ResultPanel />
        </section>
      </main>
    </div>
  );
}
