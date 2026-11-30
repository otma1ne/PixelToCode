"use client";

import type { Framework, GeneratedFile, StyleSystem } from "@pixeltocode/schema";
import { useEffect, useRef, useState } from "react";
import { publicEnv } from "@/env";
import { nextStatus, readPreviewMessage, renderMessage, type PreviewStatus } from "./protocol";

/** How long the sandbox has to answer before it counts as unreachable. */
const CONNECT_TIMEOUT_MS = 15_000;
const PING_EVERY_MS = 250;
/** Edits re-render after a short pause in typing. */
const EDIT_DEBOUNCE_MS = 400;

export interface PreviewFrameProps {
  framework: Framework;
  style: StyleSystem;
  entry: string;
  files: GeneratedFile[];
  width: number;
  height: number;
  /** Changing it reloads the sandbox from scratch. */
  reloadKey: number;
  onStatus: (status: PreviewStatus) => void;
}

/**
 * The generated component, rendered by the preview sandbox on its own origin. The frame has no
 * same-origin access: it only receives files through postMessage and answers with its status.
 */
export function PreviewFrame({
  framework,
  style,
  entry,
  files,
  width,
  height,
  reloadKey,
  onStatus,
}: PreviewFrameProps) {
  const frameRef = useRef<HTMLIFrameElement>(null);
  // The reload key the sandbox last answered for; it is ready when that is the current one.
  const [connectedKey, setConnectedKey] = useState<number | null>(null);
  const ready = connectedKey === reloadKey;
  const statusRef = useRef<PreviewStatus>({ kind: "connecting" });
  const renderId = useRef(0);
  const rendered = useRef(false);
  const onStatusRef = useRef(onStatus);

  useEffect(() => {
    onStatusRef.current = onStatus;
  });

  // Handshake: ping until the sandbox answers, then listen for its status.
  useEffect(() => {
    const setStatus = (status: PreviewStatus) => {
      statusRef.current = status;
      onStatusRef.current(status);
    };
    rendered.current = false;
    setStatus({ kind: "connecting" });
    let connected = false;
    const started = Date.now();

    const onMessage = (event: MessageEvent) => {
      const msg = readPreviewMessage(event, frameRef.current?.contentWindow);
      if (!msg) return;
      if (msg.type === "pong") {
        if (!connected) {
          connected = true;
          setConnectedKey(reloadKey);
        }
        return;
      }
      if (msg.type === "rendered") rendered.current = true;
      const next = nextStatus(statusRef.current, msg, renderId.current);
      if (next !== statusRef.current) setStatus(next);
    };
    window.addEventListener("message", onMessage);

    const ping = window.setInterval(() => {
      if (connected) {
        window.clearInterval(ping);
        return;
      }
      if (Date.now() - started > CONNECT_TIMEOUT_MS) {
        window.clearInterval(ping);
        setStatus({ kind: "unreachable" });
        return;
      }
      frameRef.current?.contentWindow?.postMessage({ type: "ping", id: "host" }, "*");
    }, PING_EVERY_MS);

    return () => {
      window.removeEventListener("message", onMessage);
      window.clearInterval(ping);
    };
  }, [reloadKey]);

  // Render on connect, then after each change of the files.
  const lastSent = useRef<string | null>(null);
  useEffect(() => {
    if (!ready) {
      lastSent.current = null;
      return;
    }
    const payload = { framework, style, entry, files };
    const key = JSON.stringify(payload);
    if (key === lastSent.current) return;
    const delay = lastSent.current === null ? 0 : EDIT_DEBOUNCE_MS;
    const timer = window.setTimeout(() => {
      lastSent.current = key;
      renderId.current += 1;
      const status: PreviewStatus = { kind: "rendering", first: !rendered.current };
      statusRef.current = status;
      onStatusRef.current(status);
      // The sandbox has an opaque origin, so "*" is the only target that reaches it.
      frameRef.current?.contentWindow?.postMessage(renderMessage(renderId.current, payload), "*");
    }, delay);
    return () => window.clearTimeout(timer);
  }, [ready, framework, style, entry, files]);

  return (
    <iframe
      key={reloadKey}
      ref={frameRef}
      title="Component preview"
      src={`${publicEnv.NEXT_PUBLIC_PREVIEW_ORIGIN}/`}
      sandbox="allow-scripts allow-forms"
      referrerPolicy="no-referrer"
      style={{ width, height }}
      className="block border-0 bg-transparent"
    />
  );
}
