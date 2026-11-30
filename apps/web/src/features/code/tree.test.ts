import { describe, expect, it } from "vitest";
import { commonDir, fileName, fileRows } from "./tree";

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
