import { joinPath } from "../paths";
import { addStyle } from "../styles";
import { CompileError, type RenderResult } from "../types";

type Listener = Parameters<Document["addEventListener"]>;

const isExternal = (url: string) => /^([a-z]+:)?\/\//i.test(url) || url.startsWith("data:");

/**
 * Renders a plain HTML page: its stylesheets go in the head, its body in the root, then its
 * scripts run in order. Listeners for DOMContentLoaded and load fire right away, since the
 * sandbox page has already loaded.
 */
export async function renderHtml(
  root: HTMLElement,
  entry: string,
  files: ReadonlyMap<string, string>,
): Promise<RenderResult> {
  const timings: Record<string, number> = {};
  const t = performance.now();
  const source = files.get(entry);
  if (source === undefined) throw new CompileError(`Cannot find ${entry}`, entry);
  const page = new DOMParser().parseFromString(source, "text/html");
  const dir = entry.includes("/") ? entry.slice(0, entry.lastIndexOf("/")) : "";

  for (const el of Array.from(page.querySelectorAll("style, link[rel~='stylesheet']"))) {
    if (el instanceof HTMLStyleElement) {
      addStyle(el.textContent ?? "", entry);
      continue;
    }
    const href = el.getAttribute("href") ?? "";
    if (isExternal(href)) continue;
    const path = joinPath(dir, href);
    const css = files.get(path);
    if (css === undefined) throw new CompileError(`${entry}: cannot find ${href}`, entry);
    addStyle(css, path);
  }

  const scripts = Array.from(page.querySelectorAll("script"));
  for (const s of scripts) s.remove();
  const body = document.body;
  const previousClass = body.getAttribute("class");
  const previousStyle = body.getAttribute("style");
  if (page.body.getAttribute("class"))
    body.setAttribute("class", page.body.getAttribute("class") ?? "");
  if (page.body.getAttribute("style"))
    body.setAttribute("style", page.body.getAttribute("style") ?? "");
  root.innerHTML = page.body.innerHTML;

  // Listeners added by the page's scripts are removed with the page.
  const added: { target: EventTarget; args: Listener }[] = [];
  const dispose = () => {
    for (const { target, args } of added) target.removeEventListener(args[0], args[1], args[2]);
    if (previousClass === null) body.removeAttribute("class");
    else body.setAttribute("class", previousClass);
    if (previousStyle === null) body.removeAttribute("style");
    else body.setAttribute("style", previousStyle);
  };

  const ready: EventListenerOrEventListenerObject[] = [];
  const originals = new Map<EventTarget, EventTarget["addEventListener"]>();
  const restore = () => {
    for (const [target, original] of originals) target.addEventListener = original;
  };
  for (const target of [document, window] as EventTarget[]) {
    const original = target.addEventListener.bind(target);
    originals.set(target, target.addEventListener);
    target.addEventListener = ((...args: Listener) => {
      const [type, listener] = args;
      if ((type === "DOMContentLoaded" || type === "load") && listener) ready.push(listener);
      else {
        added.push({ target, args });
        original(...args);
      }
    }) as EventTarget["addEventListener"];
  }
  try {
    for (const s of scripts) {
      const src = s.getAttribute("src");
      if (src && isExternal(src)) continue;
      const path = src ? joinPath(dir, src) : entry;
      const code = src ? files.get(path) : s.textContent;
      if (code === undefined || code === null) {
        throw new CompileError(`${entry}: cannot find ${src}`, entry);
      }
      try {
        new Function(`${code}\n//# sourceURL=pixeltocode:///${path}`)();
      } catch (err) {
        if (err instanceof SyntaxError) throw new CompileError(`${path}: ${err.message}`, path);
        throw err;
      }
    }
    const event = new Event("DOMContentLoaded");
    for (const listener of ready) {
      if (typeof listener === "function") listener.call(document, event);
      else listener.handleEvent(event);
    }
  } catch (err) {
    // A script that fails half way leaves no listeners or body classes behind.
    restore();
    dispose();
    throw err;
  } finally {
    restore();
  }
  timings.render = performance.now() - t;

  return { timings, dispose };
}
