"use client";

import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import { Check, ChevronDown } from "lucide-react";
import { Button } from "./button";

export interface MenuSelectOption<T extends string> {
  value: T;
  label: string;
  hint?: string;
}

/** A compact button that opens a menu of choices, such as the zoom level. */
export function MenuSelect<T extends string>({
  label,
  value,
  display,
  options,
  onChange,
  tip,
  className,
}: {
  /** Accessible name; the current value is added to it. */
  label: string;
  value: T;
  /** Text on the button, such as "Fit" or "75%". */
  display: string;
  options: readonly MenuSelectOption<T>[];
  onChange: (value: T) => void;
  tip?: string;
  className?: string;
}) {
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        <Button
          variant="ghost"
          size="sm"
          aria-label={`${label}, ${display}`}
          data-tip={tip ?? label}
          className={className}
        >
          {display}
          <ChevronDown aria-hidden strokeWidth={1.5} className="text-muted" />
        </Button>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align="end"
          sideOffset={6}
          className="z-50 min-w-44 rounded-[10px] bg-panel p-1.5 shadow-menu"
        >
          <DropdownMenu.Label className="px-2 py-1 text-caption text-muted">
            {label}
          </DropdownMenu.Label>
          <DropdownMenu.RadioGroup value={value} onValueChange={(v) => onChange(v as T)}>
            {options.map((o) => (
              <DropdownMenu.RadioItem
                key={o.value}
                value={o.value}
                className="flex h-control items-center gap-2 rounded-sm px-2 text-body-sm text-ink-2 outline-none data-[highlighted]:bg-hover data-[highlighted]:text-ink data-[state=checked]:text-ink"
              >
                <span className="grid w-4 place-items-center">
                  <DropdownMenu.ItemIndicator>
                    <Check aria-hidden strokeWidth={1.5} className="size-4 text-accent-ink" />
                  </DropdownMenu.ItemIndicator>
                </span>
                {o.label}
                {o.hint ? (
                  <span className="ml-auto pl-4 text-caption text-muted">{o.hint}</span>
                ) : null}
              </DropdownMenu.RadioItem>
            ))}
          </DropdownMenu.RadioGroup>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
