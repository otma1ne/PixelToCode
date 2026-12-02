import type { Metadata } from "next";
import { ProsePage } from "@/components/prose-page";

export const metadata: Metadata = {
  title: "Docs · PixelToCode",
  description: "How PixelToCode turns a screenshot into a component, and what it supports.",
};

export default function DocsPage() {
  return (
    <ProsePage
      title="Documentation"
      lead="Drop a screenshot, pick a framework and a styling system, and get component files you can preview, edit and download."
    >
      <section>
        <h2 id="how-it-works">How it works</h2>
        <ul>
          <li>Add a PNG, JPEG or WebP screenshot, up to 5 MB, by dropping, pasting or browsing.</li>
          <li>
            Generate. The steps you see (checking limits, preparing the screenshot, writing the
            component, validating files, checking paths and dependencies) come from the server as
            they happen. You can cancel at any time.
          </li>
          <li>
            Check the result in Preview, Code, Split or Compare. Edits in the code view update the
            preview.
          </li>
          <li>Export downloads a ZIP with the files, your edits and a README.</li>
        </ul>
      </section>
      <section>
        <h2 id="frameworks">Supported frameworks</h2>
        <ul>
          <li>Angular: standalone components, with CSS, SCSS or Tailwind.</li>
          <li>React: function components in TypeScript, with CSS, SCSS or Tailwind.</li>
          <li>Vue: single-file components, with CSS, SCSS or Tailwind.</li>
          <li>HTML: plain HTML with CSS or Tailwind.</li>
        </ul>
        <p>
          The preview compiles the files in your browser, in an isolated page. It cannot load extra
          npm packages, so packages it does not have are removed and listed under Assumptions.
        </p>
      </section>
      <section>
        <h2 id="limits">Limits and usage</h2>
        <ul>
          <li>No account is needed. Each visitor has 5 generations a day.</li>
          <li>
            A run counts as soon as it starts, so a cancelled or failed run still uses one of them.
          </li>
          <li>Opening a saved example never uses a generation.</li>
        </ul>
      </section>
      <section>
        <h2 id="shortcuts">Keyboard shortcuts</h2>
        <ul>
          <li>
            <code>Ctrl</code> + <code>Enter</code> (<code>⌘</code> on macOS): generate.
          </li>
          <li>
            <code>Ctrl</code> + <code>B</code>: show or hide the sidebar.
          </li>
          <li>
            <code>1</code> to <code>4</code>: Preview, Code, Split, Compare.
          </li>
          <li>Arrow keys move the resize handles and the compare slider. Shift moves further.</li>
        </ul>
      </section>
    </ProsePage>
  );
}
