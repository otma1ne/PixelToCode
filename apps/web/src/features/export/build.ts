import {
  FRAMEWORK_LABELS,
  STYLE_LABELS,
  type GeneratedFile,
  type GenerationResult,
  type GenerationSettings,
} from "@pixeltocode/schema";
import { strToU8, zipSync } from "fflate";

export function kebab(name: string): string {
  return name
    .replace(/([a-z0-9])([A-Z])/g, "$1-$2")
    .replace(/([A-Z])([A-Z][a-z])/g, "$1-$2")
    .toLowerCase();
}

/** "invite-members-card-angular.zip" */
export function zipName(result: GenerationResult, settings: GenerationSettings): string {
  return `${kebab(result.componentName)}-${settings.framework}.zip`;
}

function stripExtension(path: string): string {
  return path.replace(/\.(tsx?|jsx?)$/, "");
}

/** How to drop the component into a project, written for its framework. */
function usage(result: GenerationResult, settings: GenerationSettings, entry: string): string[] {
  const name = result.componentName;
  switch (settings.framework) {
    case "angular": {
      const source = result.files.find((f) => f.path === result.entry)?.content ?? "";
      const className = /export\s+class\s+(\w+)/.exec(source)?.[1] ?? `${name}Component`;
      const selector = /selector:\s*["'`]([^"'`]+)["'`]/.exec(source)?.[1] ?? `app-${kebab(name)}`;
      return [
        "Copy the `src/app` folders into your Angular project, then import the standalone component where you use it:",
        "",
        "```ts",
        `import { ${className} } from "./${stripExtension(entry.replace(/^src\/app\//, ""))}";`,
        "",
        "@Component({",
        `  imports: [${className}],`,
        `  template: \`<${selector} />\`,`,
        "})",
        "```",
      ];
    }
    case "react":
      return [
        "Copy the `src/components` folders into your React project, then render the component:",
        "",
        "```tsx",
        `import { ${name} } from "./${stripExtension(entry.replace(/^src\//, ""))}";`,
        "",
        `<${name} />`,
        "```",
      ];
    case "vue":
      return [
        "Copy the `src/components` folders into your Vue project, then use the component:",
        "",
        "```vue",
        '<script setup lang="ts">',
        `import ${name} from "./${entry.replace(/^src\//, "")}";`,
        "</script>",
        "",
        "<template>",
        `  <${name} />`,
        "</template>",
        "```",
      ];
    case "html":
      return [
        "Open `index.html` in a browser, or copy its markup, styles and script into your page.",
      ];
  }
}

/** The README that goes with every export: what was built, how to use it, what was assumed. */
export function exportReadme(
  result: GenerationResult,
  settings: GenerationSettings,
  edited: readonly string[],
): string {
  const lines = [
    `# ${result.componentName}`,
    "",
    result.summary,
    "",
    `- Framework: ${FRAMEWORK_LABELS[settings.framework]}`,
    `- Styling: ${STYLE_LABELS[settings.style]}`,
    "",
    "## Files",
    "",
    ...result.files.map((f) => `- \`${f.path}\`${edited.includes(f.path) ? " (edited)" : ""}`),
    "",
  ];
  if (result.dependencies.length > 0) {
    lines.push(
      "## Dependencies",
      "",
      "```bash",
      `npm install ${result.dependencies.map((d) => `${d.name}@${d.version}`).join(" ")}`,
      "```",
      "",
    );
  }
  if (settings.style === "tailwind" && settings.framework !== "html") {
    lines.push(
      "The markup uses Tailwind CSS v4 classes, so Tailwind must be set up in your project.",
      "",
    );
  }
  lines.push("## Usage", "", ...usage(result, settings, result.entry), "");
  if (result.assumptions.length > 0) {
    lines.push("## Assumptions", "", ...result.assumptions.map((a) => `- ${a}`), "");
  }
  if (result.removedDependencies.length > 0) {
    lines.push(
      "## Removed packages",
      "",
      `These packages were removed because the preview cannot load them: ${result.removedDependencies.join(", ")}.`,
      "",
    );
  }
  return lines.join("\n");
}

/**
 * Every file of the download, under one folder named after the component. Hand edits replace the
 * generated files. A generated README is kept, and the export notes then go in USAGE.md.
 */
export function exportFiles(
  result: GenerationResult,
  settings: GenerationSettings,
  files: readonly GeneratedFile[],
  edited: readonly string[],
): GeneratedFile[] {
  const root = kebab(result.componentName);
  const notes = files.some((f) => f.path.toLowerCase() === "readme.md") ? "USAGE.md" : "README.md";
  return [
    ...files.map((f) => ({ path: `${root}/${f.path}`, content: f.content })),
    { path: `${root}/${notes}`, content: exportReadme(result, settings, edited) },
  ];
}

export function buildZip(files: readonly GeneratedFile[]): Uint8Array {
  return zipSync(Object.fromEntries(files.map((f) => [f.path, strToU8(f.content)])), { level: 6 });
}

/** Starts the download of the ZIP in the browser. */
export function downloadZip(name: string, data: Uint8Array) {
  const url = URL.createObjectURL(new Blob([data as BlobPart], { type: "application/zip" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
