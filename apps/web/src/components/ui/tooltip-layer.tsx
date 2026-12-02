"use client";

import { useEffect, useRef, useState } from "react";

interface Tip {
  text: string;
  kbd?: string;
  x: number;
  y: number;
  below: boolean;
}

/**
 * One tooltip for the whole page. Any element with data-tip shows it on hover and on keyboard
 * focus; data-kbd adds a shortcut. The text is visual only: elements keep their own aria-label.
 */
export function TooltipLayer() {
  const [tip, setTip] = useState<Tip | null>(null);
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => {
    let current: HTMLElement | null = null;
    const show = (el: HTMLElement, delay: number) => {
      const text = el.dataset.tip;
      if (!text) return;
      current = el;
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => {
        if (current !== el || !el.isConnected) return;
        const r = el.getBoundingClientRect();
        const below = r.top < 48;
        setTip({
          text,
          kbd: el.dataset.kbd,
          x: r.left + r.width / 2,
          y: below ? r.bottom + 6 : r.top - 6,
          below,
        });
      }, delay);
    };
    const hide = () => {
      current = null;
      window.clearTimeout(timer.current);
      setTip(null);
    };
    const over = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      const el = (e.target as Element | null)?.closest<HTMLElement>("[data-tip]");
      if (el === current) return;
      if (el) show(el, 350);
      else hide();
    };
    const focus = (e: FocusEvent) => {
      const el = (e.target as Element | null)?.closest<HTMLElement>("[data-tip]");
      // Only keyboard focus: a click should not leave a tooltip behind.
      if (el && el.matches(":focus-visible")) show(el, 0);
      else hide();
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") hide();
    };
    document.addEventListener("pointerover", over);
    document.addEventListener("pointerdown", hide);
    document.addEventListener("focusin", focus);
    document.addEventListener("focusout", hide);
    document.addEventListener("keydown", key);
    window.addEventListener("scroll", hide, true);
    return () => {
      document.removeEventListener("pointerover", over);
      document.removeEventListener("pointerdown", hide);
      document.removeEventListener("focusin", focus);
      document.removeEventListener("focusout", hide);
      document.removeEventListener("keydown", key);
      window.removeEventListener("scroll", hide, true);
      window.clearTimeout(timer.current);
    };
  }, []);

  if (!tip) return null;
  return (
    <div
      aria-hidden
      className="pointer-events-none fixed z-[1000] flex max-w-[280px] items-center gap-2 rounded-sm bg-ink px-2 py-1 text-caption text-bg shadow-menu"
      style={{
        left: Math.min(Math.max(tip.x, 8 + 140), window.innerWidth - 8 - 140),
        top: tip.y,
        transform: `translate(-50%, ${tip.below ? "0" : "-100%"})`,
      }}
    >
      <span className="break-words">{tip.text}</span>
      {tip.kbd ? <kbd className="font-sans text-[11px] opacity-70">{tip.kbd}</kbd> : null}
    </div>
  );
}
