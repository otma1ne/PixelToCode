import AxeBuilder from "@axe-core/playwright";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { strFromU8, unzipSync } from "fflate";

// Each test gets its own address, so the per-visitor limit starts fresh.
let ip = 0;
test.beforeEach(async ({ context, page }) => {
  ip += 1;
  await context.setExtraHTTPHeaders({ "x-forwarded-for": `198.51.100.${ip}` });
  await page.goto("/app");
  await page.evaluate(() => sessionStorage.clear());
  await page.reload();
});

const EXAMPLE_PNG = join(__dirname, "../public/examples/invite-members.png");

/** Uploads the example screenshot. The example chips in the app open saved results instead. */
async function startFromExample(page: Page) {
  await page.getByTestId("screenshot-input").setInputFiles(EXAMPLE_PNG);
  await expect(page.getByText("invite-members.png")).toBeVisible();
}

const resultView = (page: Page, name: string) =>
  page.getByRole("group", { name: "Result view" }).getByRole("button", { name });

const generateButton = (page: Page) => page.getByRole("button", { name: /^Generat/ });

/** The generated component, compiled and rendered by the preview sandbox. */
async function expectRenderedPreview(page: Page, heading = "Invite members") {
  const frame = page.frameLocator('iframe[title="Component preview"]');
  await expect(frame.getByRole("heading", { name: heading })).toBeVisible({ timeout: 45_000 });
}

test("generates a component and shows the real steps and files", async ({ page }) => {
  await startFromExample(page);
  await generateButton(page).click();

  // The steps come from the server as they happen, in one place, with a way to stop.
  await expect(page.getByRole("heading", { name: "Generating Angular component" })).toBeVisible();
  await expect(page.getByRole("list", { name: "Generation steps" })).toHaveCount(1);
  await expect(page.getByRole("button", { name: "Cancel" }).first()).toBeVisible();

  await expect(page.getByRole("heading", { name: "Last run" })).toBeVisible();
  await expect(page.getByText("Angular · SCSS · 3 files")).toBeVisible();
  await expect(page.getByRole("heading", { level: 1 })).toContainText("InviteMembersCard");
  await page.getByText("Assumptions").click();
  await expect(page.getByText("The role menu shows Admin, Editor and Viewer.")).toBeVisible();
  await expect(
    page.getByText("Removed packages the preview cannot load: @angular/material."),
  ).toBeVisible();
  await expectRenderedPreview(page);

  // The files are in the code view's tree.
  await resultView(page, "Code").click();
  const tree = page.getByRole("navigation", { name: "Files" });
  await expect(tree.getByRole("button", { name: /\.(ts|html|scss)$/ })).toHaveCount(3);
  await resultView(page, "Preview").click();

  // The result survives a reload in the same tab.
  await page.reload();
  await expectRenderedPreview(page);

  const axe = await new AxeBuilder({ page }).analyze();
  expect(axe.violations.map((v) => v.id)).toEqual([]);
});

test("reports a failed generation with a retry", async ({ page }) => {
  await startFromExample(page);
  await page.getByLabel(/Instructions/).fill("FAIL_PLEASE");
  await generateButton(page).click();
  await expect(page.getByRole("heading", { name: "Generation failed" })).toBeVisible();
  await expect(page.getByText("The model could not be reached.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Retry" })).toBeVisible();
  await expect(page.getByText("Your screenshot and settings are kept.")).toBeVisible();
  await expect(page.getByText("invite-members.png")).toBeVisible();
});

test("says when the model service is busy", async ({ page }) => {
  await startFromExample(page);
  await page.getByLabel(/Instructions/).fill("BUSY_PLEASE");
  await generateButton(page).click();
  await expect(page.getByRole("heading", { name: "Service busy" })).toBeVisible();
  await expect(
    page.getByText("The model service is busy right now. Try again in a minute."),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "Retry" })).toBeVisible();
});

test("cancels a run and keeps the screenshot and settings", async ({ page }) => {
  await startFromExample(page);
  await page.getByLabel(/Instructions/).fill("SLOW_PLEASE");
  await generateButton(page).click();
  await expect(page.getByRole("heading", { name: "Generating Angular component" })).toBeVisible();
  await page
    .getByRole("region", { name: "Result" })
    .getByRole("button", { name: "Cancel" })
    .click();
  await expect(page.getByRole("heading", { name: "Generation cancelled" })).toBeVisible();
  await expect(
    page.getByText(/^You stopped the run during .+\. No files were produced\.$/),
  ).toBeVisible();
  await expect(page.getByRole("img", { name: "Screenshot: invite-members.png" })).toBeVisible();
  await expect(page.getByLabel(/Instructions/)).toHaveValue("SLOW_PLEASE");
  await expect(page.getByRole("button", { name: "Generate again" })).toBeEnabled();
});

test("shows code and preview side by side, and folds the sidebar", async ({ page }) => {
  await startFromExample(page);
  await generateButton(page).click();
  await expectRenderedPreview(page);
  await resultView(page, "Split").click();
  await expect(page.getByRole("textbox", { name: /Code of .*component\.ts/ })).toBeVisible();
  await expectRenderedPreview(page);
  const resize = page.getByRole("separator", { name: "Resize code and preview" });
  await resize.focus();
  await page.keyboard.press("ArrowRight");
  await expect(resize).toHaveAttribute("aria-valuenow", "0.52");

  await page.getByRole("button", { name: "Collapse sidebar" }).click();
  await expect(page.getByRole("complementary", { name: "Screenshot and settings" })).toHaveCount(0);
  await page
    .getByRole("navigation", { name: "Collapsed sidebar" })
    .getByRole("button", { name: "Expand sidebar" })
    .click();
  await expect(page.getByRole("complementary", { name: "Screenshot and settings" })).toBeVisible();
});

test("stops at the daily limit and says when it resets", async ({ page }) => {
  await startFromExample(page);
  for (let i = 0; i < 2; i++) {
    await generateButton(page).click();
    await expect(page.getByRole("heading", { level: 1 })).toContainText("InviteMembersCard");
  }
  await generateButton(page).click();
  await expect(page.getByText("Usage limit reached").first()).toBeVisible();
  await expect(
    page.getByText(/You have used all your generations for today\. You can generate again at/),
  ).toBeVisible();
  // The previous result stays available.
  await expectRenderedPreview(page);
});

test("starts the generation from the landing page", async ({ page }) => {
  await page.goto("/");
  await page.getByTestId("screenshot-input").setInputFiles(EXAMPLE_PNG);
  // The examples demo below also names this file, so match the upload box's exact text.
  await expect(page.getByText("invite-members.png", { exact: true })).toBeVisible();
  await page.getByRole("combobox", { name: "Framework" }).click();
  await page.getByRole("option", { name: "Angular", exact: true }).click();
  await page.getByRole("button", { name: "Generate", exact: true }).click();
  await expect(page).toHaveURL(/\/app$/);
  await expect(page.getByRole("heading", { level: 1 })).toContainText("InviteMembersCard");
});

test("blocks generation while offline", async ({ page, context }) => {
  await startFromExample(page);
  await context.setOffline(true);
  await expect(page.getByText("Offline. Generation needs a connection.")).toBeVisible();
  await expect(generateButton(page)).toBeDisabled();
  await context.setOffline(false);
  await expect(generateButton(page)).toBeEnabled();
});

test("edits the generated code and the preview follows", async ({ page }) => {
  await startFromExample(page);
  await generateButton(page).click();
  await expectRenderedPreview(page);

  // A file in the tree opens in the editor.
  await resultView(page, "Code").click();
  await expect(resultView(page, "Code")).toHaveAttribute("aria-pressed", "true");
  const tree = page.getByRole("navigation", { name: "Files" });
  await expect(tree.getByRole("button", { name: /\.(ts|html|scss)$/ })).toHaveCount(3);
  await tree.getByRole("button", { name: /component\.html/ }).click();
  await expect(tree.getByRole("button", { name: /component\.html/ })).toHaveAttribute(
    "aria-current",
    "true",
  );
  const editor = page.getByRole("textbox", { name: /Code of .*component\.html/ });
  await expect(editor).toContainText("<h2>Invite members</h2>");

  await editor.click();
  await page.keyboard.press("ControlOrMeta+a");
  // insertText behaves like a paste, so the editor does not auto-close the tags.
  await page.keyboard.insertText("<section><h2>Invite your team</h2></section>");
  await expect(tree.getByText("Edited")).toBeVisible();

  await page
    .getByRole("group", { name: "Result view" })
    .getByRole("button", { name: "Preview" })
    .click();
  await expectRenderedPreview(page, "Invite your team");

  // Reset brings the generated file back.
  await page
    .getByRole("group", { name: "Result view" })
    .getByRole("button", { name: "Code" })
    .click();
  await page.getByRole("button", { name: "Reset changes" }).click();
  await expect(editor).toContainText("<h2>Invite members</h2>");
  await expect(tree.getByText("Edited")).toHaveCount(0);

  // Viewports resize the frame.
  await page
    .getByRole("group", { name: "Result view" })
    .getByRole("button", { name: "Preview" })
    .click();
  await page.getByRole("button", { name: "Mobile · 375 px" }).click();
  await expect(page.locator('iframe[title="Component preview"]')).toHaveCSS("width", "375px");
  await expectRenderedPreview(page);
});

test("exports the current files as a ZIP with usage notes", async ({ page }) => {
  await startFromExample(page);
  await expect(page.getByRole("button", { name: "Export" })).toBeDisabled();
  await generateButton(page).click();
  await expectRenderedPreview(page);

  // A hand edit goes into the download instead of the generated file.
  await resultView(page, "Code").click();
  await page
    .getByRole("navigation", { name: "Files" })
    .getByRole("button", { name: /component\.html/ })
    .click();
  await page.getByRole("textbox", { name: /Code of .*component\.html/ }).click();
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.insertText("<h2>Edited heading</h2>");

  // Export shows what the ZIP holds before it downloads.
  await page.getByRole("button", { name: "Export" }).click();
  const dialog = page.getByRole("dialog", { name: "Export InviteMembersCard" });
  await expect(dialog.getByText("(1 file edited)")).toBeVisible();
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    dialog.getByRole("button", { name: "Download ZIP" }).click(),
  ]);
  expect(download.suggestedFilename()).toBe("invite-members-card-angular.zip");
  const bytes = await readFile((await download.path()) as string);
  const files = unzipSync(new Uint8Array(bytes));
  expect(Object.keys(files).sort()).toEqual([
    "invite-members-card/README.md",
    "invite-members-card/src/app/invite-members-card/invite-members-card.component.html",
    "invite-members-card/src/app/invite-members-card/invite-members-card.component.scss",
    "invite-members-card/src/app/invite-members-card/invite-members-card.component.ts",
  ]);
  const html =
    files["invite-members-card/src/app/invite-members-card/invite-members-card.component.html"];
  expect(strFromU8(html as Uint8Array)).toBe("<h2>Edited heading</h2>");
  const readme = strFromU8(files["invite-members-card/README.md"] as Uint8Array);
  expect(readme).toContain("<app-invite-members-card />");
});

test("compares the screenshot with the rendered component", async ({ page }) => {
  await startFromExample(page);
  await generateButton(page).click();
  await expectRenderedPreview(page);
  await page
    .getByRole("group", { name: "Result view" })
    .getByRole("button", { name: "Compare" })
    .click();

  await expect(
    page.getByRole("img", { name: "Screenshot: invite-members.png" }).last(),
  ).toBeVisible();
  const frame = page.frameLocator('iframe[title="Component preview"]');
  await expect(frame.getByRole("heading", { name: "Invite members" })).toBeAttached({
    timeout: 45_000,
  });
  // The frame takes the screenshot's size: 1280 × 1232.
  await expect(page.locator('iframe[title="Component preview"]')).toHaveCSS("width", "1280px");

  const slider = page.getByRole("slider", { name: "Swipe position" });
  await expect(slider).toHaveAttribute("aria-valuenow", "50");
  await slider.focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  await expect(slider).toHaveAttribute("aria-valuenow", "52");

  const modes = page.getByRole("group", { name: "Compare mode" });
  await modes.getByRole("button", { name: "Fade" }).click();
  await expect(page.getByRole("slider", { name: "Generated component opacity" })).toBeVisible();
  await modes.getByRole("button", { name: "Difference" }).click();
  await expect(page.locator("[data-compare-mode]")).toHaveAttribute(
    "data-compare-mode",
    "difference",
  );
});
