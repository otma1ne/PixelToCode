import { SiteFooter, SiteHeader } from "@/components/site-chrome";
import { ExampleDemo } from "@/features/landing/example-demo";
import { HeroVisual } from "@/features/landing/hero-visual";
import { Faq, Features, FinalCta, FrameworksStrip, HowItWorks } from "@/features/landing/sections";
import { UploadBox } from "@/features/landing/upload-box";

export default function Home() {
  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader />
      <main className="flex flex-1 flex-col gap-[88px] pb-[72px] max-[720px]:gap-12 max-[720px]:pb-10">
        <div>
          <section
            id="start"
            aria-labelledby="hero-title"
            className="mx-auto grid w-full max-w-[1200px] scroll-mt-16 grid-cols-[minmax(0,1fr)_minmax(0,1.08fr)] items-center gap-12 px-6 pt-16 pb-10 max-[1024px]:grid-cols-1 max-[1024px]:gap-8 max-[720px]:px-4 max-[720px]:pt-8 max-[720px]:pb-8"
          >
            <div>
              <h1
                id="hero-title"
                className="text-[clamp(40px,5vw,60px)] leading-[1.02] font-semibold tracking-[-0.045em]"
              >
                Build from
                <br />
                what you see.
              </h1>
              <p className="mt-4 mb-7 max-w-[470px] text-body-lg text-ink-2 max-[720px]:mb-5 max-[720px]:text-[16px]">
                Drop a screenshot. Get a clean, reusable component for{" "}
                <span className="text-ink">Angular, React, Vue or HTML</span>, split into real
                files, with a live preview you can check against the original.
              </p>
              <UploadBox />
            </div>
            <HeroVisual />
          </section>
          <FrameworksStrip />
        </div>
        <HowItWorks />
        <ExampleDemo />
        <Features />
        <Faq />
        <FinalCta />
      </main>
      <SiteFooter />
    </div>
  );
}
