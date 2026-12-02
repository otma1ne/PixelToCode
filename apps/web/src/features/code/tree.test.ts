import { describe, expect, it } from "vitest";
import { allDirs, buildTree, commonDir, fileName, fileRows, treeRows } from "./tree";

const file = (path: string) => ({ path, content: "" });

describe("file tree", () => {
  it("drops the shared folder and indents subfolders", () => {
    const rows = fileRows([
      file("src/app/card/card.component.ts"),
      file("src/app/card/row/row.component.ts"),
    ]);
    expect(rows).toEqual([
      { path: "src/app/card/card.component.ts", label: "card.component.ts", depth: 0 },
      { path: "src/app/card/row/row.component.ts", label: "row/row.component.ts", depth: 1 },
    ]);
  });

  it("handles files at the root", () => {
    expect(commonDir(["index.html", "styles.css"])).toBe("");
    expect(fileRows([file("index.html")])[0]).toMatchObject({ label: "index.html", depth: 0 });
  });

  it("stops at the last shared segment", () => {
    expect(commonDir(["src/a/x.ts", "src/ab/y.ts"])).toBe("src");
  });

  it("reads the file name", () => {
    expect(fileName("src/app/a.ts")).toBe("a.ts");
    expect(fileName("a.ts")).toBe("a.ts");
  });
});

describe("buildTree", () => {
  const paths = [
    "src/app/invite-members-card/invite-members-card.component.ts",
    "src/app/invite-members-card/member-row/member-row.component.ts",
    "src/app/invite-members-card/invite-members-card.component.html",
  ];

  it("joins single-folder chains and sorts folders before files", () => {
    const rows = treeRows(buildTree(paths), new Set());
    expect(rows.map((r) => `${r.depth}:${r.kind}:${r.name}`)).toEqual([
      "0:dir:src/app/invite-members-card",
      "1:dir:member-row",
      "2:file:member-row.component.ts",
      "1:file:invite-members-card.component.html",
      "1:file:invite-members-card.component.ts",
    ]);
  });

  it("hides the contents of closed folders", () => {
    const tree = buildTree(paths);
    const rows = treeRows(tree, new Set(["src/app/invite-members-card/member-row"]));
    expect(rows.map((r) => r.name)).not.toContain("member-row.component.ts");
    expect(allDirs(tree)).toEqual([
      "src/app/invite-members-card",
      "src/app/invite-members-card/member-row",
    ]);
  });
});
