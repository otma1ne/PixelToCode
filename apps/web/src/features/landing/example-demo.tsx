"use client";

import { FRAMEWORK_LABELS, STYLE_LABELS } from "@pixeltocode/schema";
import { ArrowRight, ChevronDown } from "lucide-react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { EXAMPLES } from "@/features/examples/examples";
import { Eyebrow } from "@/features/landing/sections";
import { PreviewStage } from "@/features/preview/preview-stage";
import { useWorkspace } from "@/features/workspace/store";
import { cn } from "@/lib/cn";

const CodeEditor = dynamic(() => import("@/features/code/code-editor"), {
  ssr: false,
  loading: () => <div className="h-full" />,
});

type Pane = "shot" | "preview" | "code";

/**
 * Saved examples under the hero: the screenshot, its live preview and its code side by side.
 * Nothing here calls the model.
 */
export function ExampleDemo() {
  const router = useRouter();
  const openExample = useWorkspace((s) => s.openExample);
  const [index, setIndex] = useState(0);
  const [pane, setPane] = useState<Pane>("preview");
  const [path, setPath] = useState<string | null>(null);
  const example = EXAMPLES[index] ?? EXAMPLES[0];
  if (!example) return null;
  const { result, settings, screenshot } = example;
  const file = result.files.find((f) => f.path === (path ?? result.entry)) ?? result.files[0];

  const column = (id: Pane) =>
    cn(
      "grid min-h-0 min-w-0 grid-rows-[36px_minmax(0,1fr)] border-r border-line last:border-r-0",
      "max-[720px]:h-[380px] max-[720px]:border-r-0",
      pane === id ? "" : "max-[720px]:hidden",
    );
  const head =
    "flex min-w-0 items-center gap-2 overflow-hidden border-b border-line px-3 text-[12.5px] whitespace-nowrap text-ink-3";

  return (
    <section id="examples" aria-labelledby="examples-title" className="scroll-mt-16">
      <div className="mx-auto max-w-[1200px] px-6 max-[720px]:px-4">
        <div className="mb-6 flex flex-wrap items-end gap-x-6 gap-y-3">
          <div>
            <Eyebrow>EXAMPLES</Eyebrow>
            <h2
              id="examples-title"
              className="mt-2 text-[clamp(28px,3vw,36px)] leading-[1.1] font-semibold tracking-[-0.03em]"
            >
              Real outputs, rendered live.
            </h2>
            <p className="mt-2 text-body text-muted">
              Saved results with their live preview and code. Opening one does not use a generation.
            </p>
          </div>
          <Button
            className="ml-auto"
            onClick={() => {
              openExample(example);
              router.push("/app");
            }}
          >
            Open in workspace
            <ArrowRight aria-hidden strokeWidth={1.5} />
          </Button>
        </div>

        <div
          role="tablist"
          aria-label="Examples"
          className="mb-4 grid grid-cols-4 gap-3 max-[1024px]:flex max-[1024px]:overflow-x-auto max-[1024px]:[scrollbar-width:none]"
        >
          {EXAMPLES.map((e, i) => (
            <button
              key={e.id}
              type="button"
              role="tab"
              id={`example-tab-${e.id}`}
              aria-selected={i === index}
              aria-controls="example-panel"
              onClick={() => {
                setIndex(i);
                setPath(null);
              }}
              className="rounded-[11px] border border-line bg-panel p-2 text-left transition-colors duration-[120ms] hover:border-line-strong aria-selected:border-landing-accent aria-selected:ring-1 aria-selected:ring-landing-accent max-[1024px]:w-[200px] max-[1024px]:shrink-0"
            >
              <span className="relative mb-2.5 block aspect-[16/10] overflow-hidden rounded-[7px] bg-landing-stage">
                <img
                  src={e.screenshot.src}
                  alt=""
                  className="absolute inset-0 size-full object-contain p-2.5 drop-shadow-[0_1px_2px_rgb(0_0_0/0.25)]"
                />
              </span>
              <span className="flex items-baseline justify-between gap-2 text-[13.5px] text-ink">
                <span className="truncate">{e.title}</span>
                <span className="shrink-0 text-caption text-muted">{e.level}</span>
              </span>
            </button>
          ))}
        </div>

        <div
          id="example-panel"
          role="tabpanel"
          aria-labelledby={`example-tab-${example.id}`}
          className="overflow-hidden rounded-xl border border-line-strong bg-panel"
        >
          <div className="hidden border-b border-line p-2 max-[720px]:block">
            <SegmentedControl<Pane>
              label="Example pane"
              fill
              value={pane}
              options={[
                { value: "shot", label: "Screenshot" },
                { value: "preview", label: "Preview" },
                { value: "code", label: "Code" },
              ]}
              onChange={setPane}
            />
          </div>
          <div className="grid h-[440px] grid-cols-[1fr_1fr_1.15fr] max-[1024px]:h-auto max-[1024px]:grid-cols-2 max-[1024px]:grid-rows-[340px_320px] max-[720px]:block">
            <div className={column("shot")}>
              <div className={head}>
                <b className="font-medium text-ink">Screenshot</b>
                <span className="truncate font-mono text-caption text-muted">
                  {screenshot.name} · {screenshot.width}×{screenshot.height}
                </span>
              </div>
              <div className="relative overflow-hidden bg-canvas">
                <div className="absolute inset-3 grid place-items-start justify-center overflow-hidden">
                  <img
                    src={screenshot.src}
                    alt={`Example screenshot: ${example.title}`}
                    className="max-h-full max-w-full rounded-xs object-contain ring-1 ring-line"
                  />
                </div>
              </div>
            </div>

            <div className={column("preview")}>
              <div className={head}>
                <b className="font-medium text-ink">Preview</b>
                <span className="font-mono text-caption text-muted">
                  {FRAMEWORK_LABELS[settings.framework]} · {STYLE_LABELS[settings.style]}
                </span>
              </div>
              <div className="relative overflow-hidden bg-canvas">
                <PreviewStage
                  key={example.id}
                  framework={settings.framework}
                  style={settings.style}
                  entry={result.entry}
                  files={result.files}
                  viewportWidth={example.viewportWidth}
                  reloadKey={0}
                  onReload={() => {}}
                  onOpenFile={(p) => {
                    setPath(p);
                    setPane("code");
                  }}
                />
              </div>
            </div>

            <div
              className={cn(
                column("code"),
                "max-[1024px]:col-span-2 max-[1024px]:border-t max-[1024px]:border-line max-[720px]:border-t-0",
              )}
            >
              <div className={head}>
                <b className="font-medium text-ink">Code</b>
                <label className="relative min-w-0 max-w-[300px] flex-1">
                  <span className="sr-only">File</span>
                  <select
                    value={file?.path}
                    onChange={(e) => setPath(e.target.value)}
                    className="h-[26px] w-full appearance-none truncate rounded-sm bg-raised pr-7 pl-2 font-mono text-caption text-ink outline-none"
                  >
                    {result.files.map((f) => (
                      <option key={f.path} value={f.path}>
                        {f.path.split("/").slice(-2).join("/")}
                      </option>
                    ))}
                  </select>
                  <ChevronDown
                    aria-hidden
                    strokeWidth={1.5}
                    className="pointer-events-none absolute top-[5px] right-1.5 size-4 text-muted"
                  />
                </label>
                <span className="ml-auto font-mono text-caption text-muted">
                  {result.files.length} files
                </span>
              </div>
              <div className="min-h-0 bg-panel text-left">
                {file ? (
                  <CodeEditor key={file.path} path={file.path} value={file.content} readOnly />
                ) : null}
              </div>
            </div>
          </div>
        </div>

        <p className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1.5 text-[12.5px] text-muted">
          <b className="font-medium text-ink-2">{result.componentName}</b>
          <span>{result.files.length} files</span>
          <span>
            {result.subcomponents.length}{" "}
            {result.subcomponents.length === 1 ? "subcomponent" : "subcomponents"}
          </span>
          <span>Saved output, rendered live by the same preview as the workspace</span>
        </p>
      </div>
    </section>
  );
}
