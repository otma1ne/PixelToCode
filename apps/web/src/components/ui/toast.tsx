"use client";

import { X } from "lucide-react";
import { useEffect } from "react";
import { create } from "zustand";
import { Button } from "./button";

interface ToastData {
  id: number;
  message: string;
  action?: { label: string; run: () => void };
}

const useToastStore = create<{ toast: ToastData | null }>(() => ({ toast: null }));
let nextId = 1;

/** Shows a short message at the bottom of the page, with an optional action such as Undo. */
export function showToast(message: string, action?: ToastData["action"]) {
  useToastStore.setState({ toast: { id: nextId++, message, action } });
}

export function ToastHost() {
  const toast = useToastStore((s) => s.toast);
  const close = () => useToastStore.setState({ toast: null });

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(close, 6000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 bottom-5 z-[900] flex justify-center px-4"
    >
      {toast ? (
        <div
          key={toast.id}
          className="pointer-events-auto flex max-w-full items-center gap-3 rounded-md bg-panel py-1.5 pr-1.5 pl-3.5 text-body-sm shadow-menu"
        >
          <span className="min-w-0">{toast.message}</span>
          {toast.action ? (
            <Button
              size="sm"
              onClick={() => {
                toast.action?.run();
                close();
              }}
            >
              {toast.action.label}
            </Button>
          ) : null}
          <Button variant="ghost" size="icon" aria-label="Dismiss" onClick={close}>
            <X aria-hidden strokeWidth={1.5} />
          </Button>
        </div>
      ) : null}
    </div>
  );
}
