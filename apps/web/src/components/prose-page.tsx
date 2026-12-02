import type { ReactNode } from "react";
import { SiteFooter, SiteHeader } from "@/components/site-chrome";

/** A plain reading page with the site header and footer, such as Docs and Privacy. */
export function ProsePage({
  title,
  lead,
  children,
}: {
  title: string;
  lead: string;
  children: ReactNode;
}) {
  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader />
      <main className="mx-auto w-full max-w-[720px] flex-1 px-6 pt-12 pb-16 max-[720px]:px-4 max-[720px]:pt-8">
        <h1 className="text-title-1">{title}</h1>
        <p className="mt-3 text-body-lg text-ink-2">{lead}</p>
        <div className="mt-8 grid gap-8 text-[15px] leading-relaxed text-ink-2 [&_h2]:mb-2 [&_h2]:scroll-mt-20 [&_h2]:text-title-3 [&_h2]:text-ink [&_li]:mt-1 [&_p+p]:mt-2 [&_ul]:list-disc [&_ul]:pl-5 [&_code]:rounded-xs [&_code]:bg-raised [&_code]:px-1 [&_code]:text-[13px]">
          {children}
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
