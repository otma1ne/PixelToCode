import { SiteFooter, SiteHeader } from "@/components/site-chrome";
import { ExampleDemo } from "@/features/landing/example-demo";
import { UploadBox } from "@/features/landing/upload-box";
import { ExampleChips } from "@/features/screenshot/example-chip";

export default function Home() {
  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader />
      <main className="flex-1">
        <section className="mx-auto w-full max-w-[1200px] px-6 pt-14 pb-8 text-center max-[720px]:px-4 max-[720px]:pt-9 max-[720px]:pb-6">
          <h1 className="mx-auto max-w-[820px] text-[clamp(34px,5.4vw,60px)] leading-[1.05] font-semibold tracking-[-0.045em]">
            Build from what you see.
          </h1>
          <p className="mx-auto mt-3.5 max-w-[560px] text-body-lg text-ink-2 max-[720px]:text-[16px]">
            Turn any screenshot into a clean, reusable component for Angular, React, Vue or HTML.
          </p>
          <UploadBox />
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2 text-body-sm text-ink-3">
            Try an example
            <ExampleChips />
          </div>
          <p className="mt-3.5 text-body-sm text-muted">
            No account needed. 5 free generations a day. Screenshots are deleted after each request.
          </p>
        </section>
        <ExampleDemo />
      </main>
      <SiteFooter />
    </div>
  );
}
