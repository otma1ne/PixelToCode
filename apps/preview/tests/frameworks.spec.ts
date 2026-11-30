import { expect, test, type Page } from "@playwright/test";
import {
  ANGULAR_SCSS_PARTIALS,
  HTML_CSS,
  REACT_SCSS,
  REACT_TAILWIND,
  REACT_THROWS,
  VUE_SCSS,
  type Example,
} from "../src/examples/frameworks";

interface LogEntry {
  type: string;
  message?: string;
  file?: string;
}

async function renderExample(page: Page, example: Example): Promise<LogEntry> {
  await page.goto("/spike.html");
  await expect(page.frameLocator("#frame").locator("#root")).toBeAttached();
  await page.evaluate(
    (e) =>
      (
        window as unknown as {
          renderFiles: (f: unknown, entry: string, fw: string, style: string) => void;
        }
      ).renderFiles(e.files, e.entry, e.framework, e.style),
    example,
  );
  await expect(page.locator("#status")).not.toHaveAttribute("data-status", /idle|rendering/, {
    timeout: 45_000,
  });
  const lines = (await page.locator("#log").textContent())?.trim().split("\n") ?? [];
  return JSON.parse(lines[lines.length - 1] ?? "{}") as LogEntry;
}

const ink = "rgb(17, 18, 16)";

test("renders React with state, a subcomponent and compiled SCSS", async ({ page }) => {
  const result = await renderExample(page, REACT_SCSS);
  expect(result.type, result.message).toBe("rendered");
  const frame = page.frameLocator("#frame");
  const heading = frame.getByRole("heading", { name: "Invite to Fieldnote Studio" });
  await expect(heading).toHaveCSS("color", ink);
  await expect(frame.locator("li.row")).toHaveCount(2);
  await frame.getByLabel("Email address").fill("lea@example.com");
  await frame.getByRole("button", { name: "Send invite" }).click();
  await expect(frame.getByText("3 members")).toBeVisible();
});

test("renders Vue single-file components with scoped SCSS", async ({ page }) => {
  const result = await renderExample(page, VUE_SCSS);
  expect(result.type, result.message).toBe("rendered");
  const frame = page.frameLocator("#frame");
  await expect(frame.getByRole("heading", { name: "Invite members" })).toHaveCSS("color", ink);
  await expect(frame.locator("li.row")).toHaveCount(2);
  await frame.getByLabel("Email address").fill("lea@example.com");
  await frame.getByRole("button", { name: "Send invite" }).click();
  await expect(frame.getByText("3 members")).toBeVisible();
});

test("renders a plain HTML page with its stylesheet and script", async ({ page }) => {
  const result = await renderExample(page, HTML_CSS);
  expect(result.type, result.message).toBe("rendered");
  const frame = page.frameLocator("#frame");
  await expect(frame.getByRole("heading", { name: "Invite members" })).toHaveCSS("color", ink);
  await frame.getByRole("button", { name: "Add member" }).click();
  await expect(frame.getByText("3 members")).toBeVisible();
  // Inline handlers work too, under the sandbox's Content Security Policy.
  await frame.getByRole("button", { name: "Clear" }).click();
  await expect(frame.getByText("0 members")).toBeVisible();
});

test("compiles SCSS partials only through the file that uses them", async ({ page }) => {
  const result = await renderExample(page, ANGULAR_SCSS_PARTIALS);
  expect(result.type, result.message).toBe("rendered");
  const heading = page.frameLocator("#frame").getByRole("heading", { name: "Title card" });
  await expect(heading).toHaveCSS("color", ink);
});

test("an edit sent during the first render replaces it instead of mounting twice", async ({
  page,
}) => {
  await page.goto("/spike.html");
  await expect(page.frameLocator("#frame").locator("#root")).toBeAttached();
  await page.evaluate((e) => {
    const render = (
      window as unknown as {
        renderFiles: (f: unknown, entry: string, fw: string, style: string) => void;
      }
    ).renderFiles;
    render(e.files, e.entry, e.framework, e.style);
    render(e.files, e.entry, e.framework, e.style);
  }, VUE_SCSS);
  const frame = page.frameLocator("#frame");
  await expect(page.locator("#status")).toHaveAttribute("data-status", "rendered", {
    timeout: 45_000,
  });
  // Two overlapping renders would each add the component's styles and leave two apps mounted.
  await expect(
    frame.locator('style[data-source^="src/components/InviteCard/InviteCard.vue"]'),
  ).toHaveCount(1);
  await expect(frame.getByRole("heading", { name: "Invite members" })).toHaveCount(1);
});

test("styles Tailwind classes with the bundled Tailwind", async ({ page }) => {
  const result = await renderExample(page, REACT_TAILWIND);
  expect(result.type, result.message).toBe("rendered");
  const heading = page.frameLocator("#frame").getByRole("heading", { name: "Tailwind banner" });
  await expect(heading).toHaveCSS("padding-top", "24px");
  await expect(heading).toHaveCSS("color", ink);
});

test("reports a React component that throws", async ({ page }) => {
  const result = await renderExample(page, REACT_THROWS);
  expect(result.type).toBe("runtimeError");
  expect(result.message).toContain("Broken on purpose");
});
