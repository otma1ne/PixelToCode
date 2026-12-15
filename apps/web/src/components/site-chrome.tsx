import Link from "next/link";
import { Wordmark } from "@/components/brand/logo";
import { ThemeMenu } from "@/components/theme-menu";
import { Button } from "@/components/ui/button";

const NAV = [
  { href: "/#how", label: "How it works" },
  { href: "/#examples", label: "Examples" },
  { href: "/#frameworks", label: "Frameworks" },
  { href: "/docs", label: "Docs" },
];

/** Top bar of the public pages: brand, navigation, theme and the way into the app. */
export function SiteHeader() {
  return (
    <header className="sticky top-0 z-10 border-b border-line bg-bg/90 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-[1200px] items-center gap-7 px-6 max-[720px]:px-4">
        <Link href="/" aria-label="PixelToCode home">
          <Wordmark />
        </Link>
        <nav aria-label="Main" className="flex gap-1 max-[860px]:hidden">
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
          <span className="mr-2 text-[12.5px] text-muted max-[1024px]:hidden">
            5 free a day, no account
          </span>
          <ThemeMenu />
          <Button asChild>
            <Link href="/app">Open app</Link>
          </Button>
        </div>
      </div>
    </header>
  );
}

const FOOTER_LINKS = [
  { href: "/#how", label: "How it works" },
  { href: "/#examples", label: "Examples" },
  { href: "/docs", label: "Docs" },
  { href: "/docs#frameworks", label: "Frameworks" },
  { href: "/docs#limits", label: "Limits" },
  { href: "/privacy", label: "Privacy" },
];

export function SiteFooter() {
  return (
    <footer className="border-t border-line">
      <div className="mx-auto flex max-w-[1200px] flex-wrap items-center gap-x-6 gap-y-3 px-6 py-[22px] text-[13px] text-muted max-[720px]:px-4">
        <Link href="/" aria-label="PixelToCode home" className="text-ink">
          <Wordmark size={16} className="text-[14px]" />
        </Link>
        <span>© 2026</span>
        <nav
          aria-label="Footer"
          className="ml-auto flex flex-wrap gap-x-5 gap-y-1 max-[720px]:ml-0 max-[720px]:w-full"
        >
          {FOOTER_LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="leading-8 text-ink-2 hover:text-ink hover:underline hover:underline-offset-[3px]"
            >
              {link.label}
            </Link>
          ))}
        </nav>
      </div>
    </footer>
  );
}
