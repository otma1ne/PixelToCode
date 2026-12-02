"use client";

import { defaultKeymap, history, historyKeymap, indentWithTab } from "@codemirror/commands";
import { css } from "@codemirror/lang-css";
import { html } from "@codemirror/lang-html";
import { javascript } from "@codemirror/lang-javascript";
import { json } from "@codemirror/lang-json";
import { sass } from "@codemirror/lang-sass";
import {
  bracketMatching,
  HighlightStyle,
  indentOnInput,
  indentUnit,
  syntaxHighlighting,
} from "@codemirror/language";
import { EditorState, type Extension } from "@codemirror/state";
import {
  drawSelection,
  EditorView,
  highlightActiveLine,
  highlightActiveLineGutter,
  keymap,
  lineNumbers,
} from "@codemirror/view";
import { tags as t } from "@lezer/highlight";
import { useEffect, useRef } from "react";

/** Token colours come from the code-* design tokens, so both themes follow the design system. */
const highlight = HighlightStyle.define([
  { tag: [t.keyword, t.modifier, t.controlKeyword, t.operatorKeyword], color: "var(--code-kw)" },
  { tag: [t.string, t.special(t.string), t.regexp], color: "var(--code-str)" },
  {
    tag: [t.comment, t.lineComment, t.blockComment],
    color: "var(--code-com)",
    fontStyle: "italic",
  },
  { tag: [t.tagName, t.angleBracket], color: "var(--code-tag)" },
  { tag: [t.attributeName, t.propertyName], color: "var(--code-attr)" },
  { tag: [t.number, t.bool, t.null, t.atom, t.unit], color: "var(--code-num)" },
  { tag: [t.typeName, t.className, t.namespace], color: "var(--code-type)" },
  { tag: [t.punctuation, t.separator, t.bracket, t.operator], color: "var(--code-punc)" },
  { tag: [t.variableName, t.function(t.variableName)], color: "var(--code-fn)" },
]);

const theme = EditorView.theme({
  "&": {
    height: "100%",
    color: "var(--code-fn)",
    backgroundColor: "transparent",
    fontSize: "var(--text-code-size)",
  },
  "&.cm-focused": { outline: "none" },
  ".cm-scroller": {
    fontFamily: "var(--font-mono)",
    lineHeight: "var(--text-code-line-height)",
    fontVariantLigatures: "none",
  },
  ".cm-content": { padding: "12px 0", caretColor: "var(--ink)" },
  ".cm-line": { padding: "0 16px 0 12px" },
  ".cm-gutters": {
    backgroundColor: "transparent",
    // Line numbers are text, so they take the muted text colour, not the non-text one.
    color: "var(--muted)",
    border: "none",
    paddingLeft: "8px",
  },
  ".cm-lineNumbers .cm-gutterElement": { minWidth: "28px", padding: "0 4px 0 0" },
  ".cm-activeLine, .cm-activeLineGutter": { backgroundColor: "var(--hover)" },
  ".cm-activeLineGutter": { color: "var(--ink-2)" },
  ".cm-cursor": { borderLeftColor: "var(--ink)" },
  "&.cm-focused .cm-selectionBackground, .cm-selectionBackground, ::selection": {
    backgroundColor: "var(--accent-soft) !important",
  },
  ".cm-matchingBracket": {
    backgroundColor: "var(--raised)",
    outline: "1px solid var(--line-strong)",
  },
});

function languageFor(path: string): Extension {
  const ext = path.slice(path.lastIndexOf(".")).toLowerCase();
  switch (ext) {
    case ".ts":
      return javascript({ typescript: true });
    case ".tsx":
      return javascript({ typescript: true, jsx: true });
    case ".js":
      return javascript();
    case ".html":
    case ".vue":
      return html();
    case ".css":
      return css();
    case ".scss":
      return sass();
    case ".json":
      return json();
    default:
      return [];
  }
}

export interface CodeEditorProps {
  path: string;
  value: string;
  onChange?: (value: string) => void;
  /** Shows the code without letting it change, as in the landing demo. */
  readOnly?: boolean;
}

/** An editable code panel: tab size 2, no wrapping, Geist Mono 13/20, undo with Ctrl+Z. */
export default function CodeEditor({ path, value, onChange, readOnly = false }: CodeEditorProps) {
  const host = useRef<HTMLDivElement>(null);
  const view = useRef<EditorView | null>(null);
  const onChangeRef = useRef(onChange);

  useEffect(() => {
    onChangeRef.current = onChange;
  });

  // One editor per file, so undo history never crosses files.
  useEffect(() => {
    if (!host.current) return;
    const editor = new EditorView({
      parent: host.current,
      state: EditorState.create({
        doc: value,
        extensions: [
          lineNumbers(),
          highlightActiveLineGutter(),
          highlightActiveLine(),
          history(),
          drawSelection(),
          indentOnInput(),
          bracketMatching(),
          indentUnit.of("  "),
          EditorState.tabSize.of(2),
          keymap.of([...defaultKeymap, ...historyKeymap, indentWithTab]),
          languageFor(path),
          syntaxHighlighting(highlight),
          theme,
          EditorView.contentAttributes.of({ "aria-label": `Code of ${path}` }),
          EditorState.readOnly.of(readOnly),
          EditorView.updateListener.of((update) => {
            if (update.docChanged) onChangeRef.current?.(update.state.doc.toString());
          }),
        ],
      }),
    });
    view.current = editor;
    if (readOnly) {
      // Read-only code still scrolls, so keyboard users need to reach it.
      editor.scrollDOM.tabIndex = 0;
      editor.scrollDOM.setAttribute("aria-label", `Code of ${path}`);
    }
    return () => {
      editor.destroy();
      view.current = null;
    };
    // The value is read once here; outside changes (Reset) are applied below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path]);

  // Applies a change made outside the editor, such as Reset, without losing the cursor.
  useEffect(() => {
    const editor = view.current;
    if (!editor) return;
    const current = editor.state.doc.toString();
    if (current === value) return;
    editor.dispatch({ changes: { from: 0, to: current.length, insert: value } });
  }, [value]);

  return <div ref={host} className="h-full min-h-0 overflow-hidden" />;
}
