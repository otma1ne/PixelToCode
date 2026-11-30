import type { GenerationResult, GenerationSettings } from "@pixeltocode/schema";
import { strFromU8, unzipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { buildZip, exportFiles, exportReadme, kebab, zipName } from "./build";

const result: GenerationResult = {
  componentName: "InviteMembersCard",
  summary: "Invite members card with a member list.",
  entry: "src/app/invite-members-card/invite-members-card.component.ts",
  files: [
    {
      path: "src/app/invite-members-card/invite-members-card.component.ts",
      content:
        '@Component({ selector: "app-invite-members-card" })\nexport class InviteMembersCardComponent {}\n',
    },
    {
      path: "src/app/invite-members-card/invite-members-card.component.html",
      content: "<h2>Hi</h2>",
    },
  ],
  subcomponents: [],
  dependencies: [{ name: "@angular/core", version: "22.2.6" }],
  removedDependencies: ["@angular/material"],
  assumptions: ["Roles are Owner, Editor and Viewer."],
  durationMs: 1000,
  usage: { inputTokens: 1, cachedInputTokens: 0, outputTokens: 1, costUsd: 0 },
};
const settings: GenerationSettings = { framework: "angular", style: "scss", instructions: "" };

describe("export", () => {
  it("names the archive after the component and framework", () => {
    expect(kebab("InviteMembersCard")).toBe("invite-members-card");
    expect(zipName(result, settings)).toBe("invite-members-card-angular.zip");
  });

  it("writes a README with usage, dependencies and assumptions", () => {
    const readme = exportReadme(result, settings, [result.files[1]!.path]);
    expect(readme).toContain("# InviteMembersCard");
    expect(readme).toContain("npm install @angular/core@22.2.6");
    expect(readme).toContain("imports: [InviteMembersCardComponent]");
    expect(readme).toContain("<app-invite-members-card />");
    expect(readme).toContain("invite-members-card.component.html` (edited)");
    expect(readme).toContain("- Roles are Owner, Editor and Viewer.");
    expect(readme).toContain("@angular/material");
  });

  it("explains how to use React, Vue and HTML exports", () => {
    const react = { ...result, entry: "src/components/Card/Card.tsx", componentName: "Card" };
    expect(exportReadme(react, { ...settings, framework: "react" }, [])).toContain(
      'import { Card } from "./components/Card/Card";',
    );
    const vue = { ...result, entry: "src/components/Card/Card.vue", componentName: "Card" };
    expect(exportReadme(vue, { ...settings, framework: "vue" }, [])).toContain(
      'import Card from "./components/Card/Card.vue";',
    );
    expect(exportReadme(result, { ...settings, framework: "html" }, [])).toContain("index.html");
  });

  it("puts the current files under one folder and keeps a generated README", () => {
    const edited = [{ ...result.files[1]!, content: "<h2>Edited</h2>" }];
    const files = exportFiles(result, settings, edited, []);
    expect(files.map((f) => f.path)).toEqual([
      "invite-members-card/src/app/invite-members-card/invite-members-card.component.html",
      "invite-members-card/README.md",
    ]);
    expect(files[0]!.content).toBe("<h2>Edited</h2>");
    const withReadme = exportFiles(result, settings, [{ path: "README.md", content: "x" }], []);
    expect(withReadme.map((f) => f.path)).toContain("invite-members-card/USAGE.md");
  });

  it("builds a ZIP that unpacks to the same files", () => {
    const files = exportFiles(result, settings, result.files, []);
    const unzipped = unzipSync(buildZip(files));
    expect(Object.keys(unzipped)).toEqual(files.map((f) => f.path));
    expect(strFromU8(unzipped[files[1]!.path]!)).toBe("<h2>Hi</h2>");
  });
});
