import {
  PreviewToHostMessage,
  type Framework,
  type GeneratedFile,
  type RenderMessage,
  type StyleSystem,
} from "@pixeltocode/schema";

/** A message from the preview frame, or null when it comes from elsewhere or is malformed. */
export function readPreviewMessage(
  event: Pick<MessageEvent, "source" | "data">,
  frame: Window | null | undefined,
): PreviewToHostMessage | null {
  if (!frame || event.source !== frame) return null;
  const parsed = PreviewToHostMessage.safeParse(event.data);
  return parsed.success ? parsed.data : null;
}

export function renderMessage(
  id: number,
  input: { framework: Framework; style: StyleSystem; entry: string; files: GeneratedFile[] },
): RenderMessage {
  return { type: "render", id: String(id), ...input };
}

export type PreviewStatus =
  | { kind: "connecting" }
  | { kind: "unreachable" }
  | { kind: "rendering"; first: boolean }
  | { kind: "rendered" }
  | { kind: "error"; error: "compile" | "runtime"; message: string; file?: string };

/**
 * Applies a frame message to the status. Answers to an older render are ignored, so a slow first
 * render cannot hide the result of a newer edit. Runtime errors without an id come from event
 * handlers inside the rendered component and always count.
 */
export function nextStatus(
  status: PreviewStatus,
  message: PreviewToHostMessage,
  latestId: number,
): PreviewStatus {
  const stale = "id" in message && message.id !== "" && message.id !== String(latestId);
  switch (message.type) {
    case "rendered":
      return stale ? status : { kind: "rendered" };
    case "compileError":
      return stale
        ? status
        : { kind: "error", error: "compile", message: message.message, file: message.file };
    case "runtimeError":
      return stale ? status : { kind: "error", error: "runtime", message: message.message };
    default:
      return status;
  }
}
