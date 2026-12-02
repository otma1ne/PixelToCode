import Link from "next/link";
import { Wordmark } from "@/components/brand/logo";
import { ThemeMenu } from "@/components/theme-menu";
import { Button } from "@/components/ui/button";

const NAV = [
  { href: "/#examples", label: "Examples" },
  { href: "/docs", label: "Docs" },
  { href: "/privacy", label: "Privacy" },
];

/** Top bar of the public pages: brand, navigation, theme and the way into the app. */
export function SiteHeader() {
  return (
    <header className="sticky top-0 z-10 border-b border-line bg-bg">
      <div className="mx-auto flex h-14 max-w-[1200px] items-center gap-7 px-6 max-[720px]:px-4">
        <Link href="/" aria-label="PixelToCode home">
          <Wordmark />
        </Link>
        <nav aria-label="Main" className="flex gap-1 max-[720px]:hidden">
          {NAV.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="inline-flex h-control items-center rounded-sm px-2.5 text-[13.5px] text-ink-2 hover:bg-hover hover:text-ink"
            >
              {item.label}
            </Link>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-1.5">
          <ThemeMenu />
          <Button asChild>
            <Link href="/app">Open app</Link>
          </Button>
        </div>
      </div>
    </header>
  );
}

const COLUMNS = [
  {
    title: "Product",
    links: [
      { href: "/app", label: "Workspace" },
      { href: "/#examples", label: "Examples" },
    ],
  },
  {
    title: "Docs",
    links: [
      { href: "/docs", label: "Documentation" },
      { href: "/docs#frameworks", label: "Supported frameworks" },
      { href: "/docs#limits", label: "Limits and usage" },
    ],
  },
  {
    title: "Legal",
    links: [{ href: "/privacy", label: "Privacy" }],
  },
];

export function SiteFooter() {
  return (
    <footer className="border-t border-line">
      <div className="mx-auto grid max-w-[1200px] grid-cols-[1.6fr_repeat(3,minmax(0,1fr))] gap-6 px-6 pt-8 pb-6 max-[1024px]:grid-cols-3 max-[720px]:grid-cols-2 max-[720px]:px-4">
        <div className="max-[1024px]:col-span-full">
          <Link href="/" aria-label="PixelToCode home" className="text-ink">
            <Wordmark />
          </Link>
          <p className="mt-2 max-w-[300px] text-body-sm text-muted">
            Screenshots to Angular, React, Vue and HTML components.
          </p>
        </div>
        {COLUMNS.map((col) => (
          <div key={col.title}>
            <h2 className="mb-2 text-[12.5px] font-medium text-ink-3">{col.title}</h2>
            <ul className="grid gap-1.5">
              {col.links.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    className="text-[13.5px] text-ink-2 hover:text-ink hover:underline hover:underline-offset-[3px]"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="border-t border-line">
        <div className="mx-auto flex max-w-[1200px] flex-wrap gap-x-6 gap-y-2 px-6 pt-3.5 pb-[18px] text-[12.5px] text-muted max-[720px]:px-4">
          <span>© 2026 PixelToCode</span>
          <span>Screenshots are deleted after each request.</span>
        </div>
      </div>
    </footer>
  );
}
