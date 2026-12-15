"use client";

import { formatBytes, MAX_INSTRUCTIONS_LENGTH } from "@pixeltocode/schema";
import { ArrowRight, Check, Plus, Upload, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { DropZone } from "@/features/screenshot/drop-zone";
import {
  useModEnter,
  useModKeyLabel,
  usePasteScreenshot,
  useScreenshotFile,
} from "@/features/screenshot/hooks";
import { CompactPickers } from "@/features/settings/compact-pickers";
import { canGenerate } from "@/features/workspace/model";
import { hydrateWorkspace, useWorkspace } from "@/features/workspace/store";

/**
 * The landing hero: drop a screenshot, pick a framework, continue in the app.
 * Generate stays available: without a screenshot it opens the file picker instead.
 */
export function UploadBox() {
  const router = useRouter();
  const workspace = useWorkspace();
  const onFile = useScreenshotFile();
  const mod = useModKeyLabel();
  const [showInstructions, setShowInstructions] = useState(false);
  const [askedForFile, setAskedForFile] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const ready = canGenerate(workspace);
  const { screenshot } = workspace;

  useEffect(() => hydrateWorkspace(), []);
  usePasteScreenshot(onFile);
  const go = () => {
    void workspace.generate();
    router.push("/app");
  };
  const onGenerate = () => {
    if (ready) return go();
    setAskedForFile(true);
    fileInput.current?.click();
  };
  useModEnter(go, ready);

  return (
    <div>
      <div className="rounded-xl border border-line-strong bg-panel p-2.5 text-left shadow-raise">
        {screenshot ? (
          <div className="flex items-center gap-4 rounded-md border border-line p-3 max-[720px]:gap-3">
            <img
              src={screenshot.src}
              alt="Selected screenshot"
              className="h-[100px] w-[132px] shrink-0 rounded-sm object-cover object-top ring-1 ring-line max-[720px]:h-[72px] max-[720px]:w-24"
            />
            <div className="min-w-0">
              <p className="truncate text-[15px] font-medium">{screenshot.name}</p>
              <p className="text-body-sm text-muted">
                {screenshot.width} × {screenshot.height}
                {screenshot.example ? " · Example" : ` · ${formatBytes(screenshot.bytes)}`}
              </p>
            </div>
            <Button
              variant="ghost"
              size="icon"
              className="ml-auto size-control self-start"
              aria-label="Remove screenshot"
              onClick={workspace.removeScreenshot}
            >
              <X aria-hidden strokeWidth={1.5} />
            </Button>
          </div>
        ) : (
          <DropZone
            onFile={onFile}
            inputRef={fileInput}
            className="flex min-h-[96px] items-center gap-3.5 rounded-lg border-[1.5px] p-4 max-[720px]:min-h-[76px] max-[720px]:p-3.5"
          >
            <span className="grid size-11 shrink-0 place-items-center rounded-[10px] bg-landing-tile text-landing-tile-ink">
              <Upload aria-hidden strokeWidth={1.5} className="size-5" />
            </span>
            <span className="min-w-0">
              <span className="block text-[15px] font-medium max-[720px]:hidden">
                Drop, paste or browse a screenshot
              </span>
              <span className="hidden text-[15px] font-medium max-[720px]:block">
                Choose a screenshot
              </span>
              <span className="block text-body-sm text-muted">
                PNG, JPEG or WebP, up to 5 MB
                <span className="max-[720px]:hidden">
                  {" "}
                  · <kbd className="text-ink-2">{mod}+V</kbd> works anywhere on the page
                </span>
              </span>
            </span>
          </DropZone>
        )}

        {showInstructions ? (
          <div className="mt-2.5">
            <Textarea
              aria-label="Instructions (optional)"
              maxLength={MAX_INSTRUCTIONS_LENGTH}
              placeholder="Optional instructions, e.g. use standalone components and keep the original spacing"
              value={workspace.settings.instructions}
              onChange={(e) => workspace.setInstructions(e.target.value)}
              className="min-h-16"
            />
          </div>
        ) : null}

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <CompactPickers />
          <Button aria-expanded={showInstructions} onClick={() => setShowInstructions((v) => !v)}>
            <Plus aria-hidden strokeWidth={1.5} />
            Instructions
          </Button>
          <span className="flex-1" />
          <Button
            variant="primary"
            size="lg"
            disabled={workspace.phase === "generating"}
            onClick={onGenerate}
            className="font-semibold max-[720px]:flex-1"
          >
            Generate
            <ArrowRight aria-hidden strokeWidth={1.5} />
          </Button>
        </div>

        {askedForFile && !screenshot && !workspace.imageError ? (
          <p role="status" className="mt-2 text-body-sm text-ink-2">
            Add a screenshot first, then generate.
          </p>
        ) : null}

        {workspace.imageError ? (
          <p role="alert" className="mt-2 text-body-sm text-danger">
            {workspace.imageError}
          </p>
        ) : null}
      </div>
      <ul className="mt-3.5 flex flex-wrap gap-x-[18px] gap-y-1.5 text-body-sm text-muted">
        {[
          "No account needed",
          "5 free generations a day",
          "Screenshot deleted after each request",
        ].map((item) => (
          <li key={item} className="inline-flex items-center gap-1.5">
            <Check aria-hidden strokeWidth={1.75} className="size-3.5 text-landing-accent" />
            {item}
          </li>
        ))}
      </ul>
    </div>
  );
}
