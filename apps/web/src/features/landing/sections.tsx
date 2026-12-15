import {
  FRAMEWORK_LABELS,
  FRAMEWORKS,
  STYLE_LABELS,
  supportedStyles,
  type Framework,
} from "@pixeltocode/schema";
import { ArrowRight } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

const SECTION = "mx-auto w-full max-w-[1200px] scroll-mt-16 px-6 max-[720px]:px-4";
const TITLE =
  "text-[clamp(28px,3vw,36px)] leading-[1.1] font-semibold tracking-[-0.03em] text-balance";

export function Eyebrow({ children }: { children: ReactNode }) {
  return (
    <p className="inline-flex items-center gap-2 font-mono text-caption tracking-[0.04em] text-landing-accent">
      <span aria-hidden className="size-2 bg-brand-lime ring-1 ring-ink/20" />
      {children}
    </p>
  );
}

const FRAMEWORK_NOTES: Record<Framework, string> = {
  angular: "Standalone, signals",
  react: "Function components, TSX",
  vue: "Single-file, script setup",
  html: "No build step",
};

export function FrameworksStrip() {
  return (
    <section id="frameworks" aria-label="Supported frameworks" className="border-y border-line">
      <ul className="mx-auto grid max-w-[1200px] grid-cols-4 px-6 max-[1024px]:grid-cols-2 max-[720px]:px-4">
        {FRAMEWORKS.map((framework) => (
          <li
            key={framework}
            className="border-line py-5 pl-5 not-first:border-l first:pl-0 max-[1024px]:odd:border-l-0 max-[1024px]:odd:pl-0 max-[1024px]:[&:nth-child(-n+2)]:border-b max-[720px]:py-4 max-[720px]:pl-4"
          >
            <p className="font-medium">{FRAMEWORK_LABELS[framework]}</p>
            <p className="text-body-sm text-muted">
              {FRAMEWORK_NOTES[framework]} ·{" "}
              {supportedStyles(framework)
                .map((s) => STYLE_LABELS[s])
                .join(", ")}
            </p>
          </li>
        ))}
      </ul>
    </section>
  );
}

const STEPS = [
  {
    title: "Drop a screenshot",
    text: "A card, a form, a full page. Add instructions if you want, like “keep the original spacing”.",
  },
  {
    title: "Pick framework and styles",
    text: "Angular, React, Vue or HTML, with CSS, SCSS or Tailwind. Watch each step as it runs and cancel anytime.",
  },
  {
    title: "Check, edit, export",
    text: "Compare the live preview with your screenshot, edit the files, then export a zip for your project.",
  },
];

export function HowItWorks() {
  return (
    <section id="how" aria-labelledby="how-title" className={SECTION}>
      <Eyebrow>HOW IT WORKS</Eyebrow>
      <h2 id="how-title" className={cn(TITLE, "mt-2 max-w-[620px]")}>
        From pixels to a component you would actually keep.
      </h2>
      <ol className="mt-9 grid grid-cols-3 gap-4 max-[900px]:grid-cols-1 max-[900px]:gap-2.5">
        {STEPS.map((step, i) => (
          <li
            key={step.title}
            className="rounded-xl border border-line bg-panel p-[22px] max-[900px]:flex max-[900px]:gap-3.5 max-[900px]:p-4"
          >
            <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-landing-tile font-mono text-body-sm text-landing-tile-ink">
              {i + 1}
            </span>
            <div>
              <h3 className="mt-4 mb-1.5 text-[17px] font-semibold max-[900px]:mt-0.5 max-[900px]:text-[16px]">
                {step.title}
              </h3>
              <p className="text-muted">{step.text}</p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}

const FEATURES = [
  {
    title: "Split into components",
    text: "Repeated parts become their own subcomponent with typed inputs, not one giant file.",
  },
  {
    title: "Idiomatic per framework",
    text: "Signals and standalone components in Angular, function components in React, script setup in Vue.",
  },
  {
    title: "Live preview in your browser",
    text: "Every result compiles and renders in a sandbox, so you see what you get before you copy it.",
  },
  {
    title: "Compare with the source",
    text: "Side by side or overlay with a slider, at the same scale as your screenshot.",
  },
  {
    title: "Export a clean zip",
    text: "A nested file tree, ready to drop into an existing project.",
  },
  { title: "Private by default", text: "No account. Screenshots are deleted after each request." },
];

export function Features() {
  return (
    <section aria-labelledby="features-title" className={SECTION}>
      <h2 id="features-title" className={cn(TITLE, "max-w-[620px]")}>
        Code that reads like a teammate wrote it.
      </h2>
      <ul className="mt-8 grid grid-cols-3 gap-x-10 gap-y-8 max-[900px]:grid-cols-1 max-[900px]:gap-y-[18px]">
        {FEATURES.map((f) => (
          <li key={f.title}>
            <h3 className="mb-1.5 text-[16px] font-semibold">{f.title}</h3>
            <p className="text-muted">{f.text}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}

const QUESTIONS = [
  {
    q: "Is it free?",
    a: "Yes, up to 5 generations a day without an account. Opening an example never counts.",
  },
  {
    q: "What happens to my screenshot?",
    a: "It is sent for one generation and deleted after the request.",
  },
  {
    q: "Which screenshots work best?",
    a: "One component or one screen, sharp, at 1x or 2x. PNG, JPEG or WebP up to 5 MB.",
  },
  {
    q: "Can I edit the result?",
    a: "Yes. Edit any file in the workspace and the preview updates.",
  },
];

export function Faq() {
  return (
    <section id="faq" aria-labelledby="faq-title" className={SECTION}>
      <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)] gap-12 max-[900px]:grid-cols-1 max-[900px]:gap-3">
        <div>
          <h2 id="faq-title" className={TITLE}>
            Questions
          </h2>
          <p className="mt-2.5 text-muted">
            More in the{" "}
            <Link
              href="/docs"
              className="text-landing-accent underline underline-offset-[3px] hover:decoration-2"
            >
              documentation
            </Link>
            .
          </p>
        </div>
        <div className="border-t border-line">
          {QUESTIONS.map((item, i) => (
            <details key={item.q} open={i === 0} className="group border-b border-line py-4">
              <summary className="list-none text-[15px] font-medium marker:hidden [&::-webkit-details-marker]:hidden">
                <span className="flex items-center justify-between gap-4">
                  {item.q}
                  <span
                    aria-hidden
                    className="text-muted transition-transform group-open:rotate-45"
                  >
                    +
                  </span>
                </span>
              </summary>
              <p className="mt-2 text-muted">{item.a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

export function FinalCta() {
  return (
    <section aria-labelledby="cta-title" className={SECTION}>
      <div className="flex flex-wrap items-center gap-6 rounded-2xl border border-line-strong bg-panel p-12 max-[720px]:p-6">
        <div className="flex-[1_1_420px]">
          <h2
            id="cta-title"
            className="text-[clamp(24px,2.6vw,32px)] leading-[1.15] font-semibold tracking-[-0.03em]"
          >
            Got a screenshot? Turn it into a component.
          </h2>
          <p className="mt-2.5 text-muted">No account, no setup. Paste it and pick a framework.</p>
        </div>
        <a
          href="#start"
          className="inline-flex h-12 items-center gap-2 rounded-lg bg-accent px-5 text-[15px] font-semibold text-on-accent hover:opacity-90 max-[720px]:w-full max-[720px]:justify-center"
        >
          Upload a screenshot
          <ArrowRight aria-hidden strokeWidth={1.5} className="size-4" />
        </a>
      </div>
    </section>
  );
}
