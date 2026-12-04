import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const navigation = ["Overview", "Today", "Projects", "Tasks", "AI Workforce", "CEO Decisions", "Plans & Reviews"];

test.beforeEach(async ({ page }) => {
  await page.goto("/app/");
  await page.evaluate(() => window.localStorage.clear());
  await page.reload();
});

test("Founder can navigate every workspace area and the current page is announced", async ({ page }) => {
  const nav = page.getByRole("navigation", { name: "Workspace navigation" });
  for (const label of navigation) {
    const item = nav.getByRole("button", { name: new RegExp(label.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")) });
    await item.click();
    await expect(item).toHaveAttribute("aria-current", "page");
  }
  await expect(page.getByText("Cloud sync and AI execution are not connected yet.")).toBeVisible();
});

test("project and task creation persist after a browser reload", async ({ page }) => {
  await page.getByRole("navigation", { name: "Workspace navigation" }).getByRole("button", { name: "Projects" }).click();
  await page.getByRole("button", { name: /New project/ }).click();
  await page.getByLabel("Project name").fill("Browser QA Project");
  await page.getByLabel("Project key").fill("browser-qa");
  await page.getByRole("button", { name: "Save project" }).click();
  await expect(page.getByText("Browser QA Project", { exact: true })).toBeVisible();

  await page.getByRole("navigation", { name: "Workspace navigation" }).getByRole("button", { name: "Tasks" }).click();
  await page.getByRole("button", { name: /New task/ }).click();
  await page.getByLabel("Task title").fill("Verify browser persistence");
  await page.locator('.form-panel select[name="projectId"]').selectOption({ label: "Browser QA Project" });
  await page.getByLabel("Expected deliverable").fill("A browser test proves this task survives reload.");
  await page.getByLabel("Acceptance criteria").fill("Task is visible after reload.");
  await page.getByLabel("Evidence required").fill("Playwright assertion and CI run.");
  await page.getByRole("button", { name: "Save task" }).click();
  await expect(page.getByText("Verify browser persistence", { exact: true })).toBeVisible();

  await page.reload();
  await expect(page.getByRole("heading", { name: "Overview" })).toBeVisible();
  await page.getByRole("navigation", { name: "Workspace navigation" }).getByRole("button", { name: "Tasks" }).click();
  await expect(page.getByText("Verify browser persistence", { exact: true })).toBeVisible();
});

test("backup restore is previewed, cancellable and only replaces data after confirmation", async ({ page }) => {
  await page.getByRole("navigation", { name: "Workspace navigation" }).getByRole("button", { name: "Projects" }).click();
  await page.getByRole("button", { name: /New project/ }).click();
  await page.getByLabel("Project name").fill("Keep this project");
  await page.getByLabel("Project key").fill("keep-this-project");
  await page.getByRole("button", { name: "Save project" }).click();
  await expect(page.getByText("Keep this project", { exact: true })).toBeVisible();

  const backup = JSON.stringify({
    format: "company-os-backup-v1",
    exportedAt: "2026-12-04T00:00:00.000Z",
    data: {
      projects: [{ id: "restored-project", name: "Restored project", key: "restored-project" }],
      tasks: [], people: [], decisions: [], plans: [],
    },
  });
  const file = { name: "restore-preview.json", mimeType: "application/json", buffer: Buffer.from(backup) };
  const picker = page.getByLabel("Import Company OS backup");
  await picker.setInputFiles(file);
  await expect(page.getByRole("heading", { name: "Review before replacing this workspace" })).toBeVisible();
  await expect(page.getByText("Projects in backup")).toBeVisible();
  await expect(page.getByText("Keep this project", { exact: true })).toBeVisible();

  await page.getByRole("button", { name: "Cancel restore" }).click();
  await expect(page.getByText("Keep this project", { exact: true })).toBeVisible();

  await picker.setInputFiles(file);
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Confirm restore" }).click();
  const safetyCopy = await download;
  expect(safetyCopy.suggestedFilename()).toContain("company-os-pre-restore-safety");
  await expect(page.getByText("Restored project", { exact: true })).toBeVisible();
  await expect(page.getByText("Keep this project", { exact: true })).toHaveCount(0);
});

test("mobile layout keeps workspace navigation usable without horizontal page overflow", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.reload();
  const dimensions = await page.evaluate(() => ({
    viewport: document.documentElement.clientWidth,
    content: document.documentElement.scrollWidth,
  }));
  expect(dimensions.content).toBeLessThanOrEqual(dimensions.viewport);
  const nav = page.getByRole("navigation", { name: "Workspace navigation" });
  await nav.getByRole("button", { name: "Projects" }).click();
  await expect(page.locator("main h2", { hasText: "Projects" })).toBeVisible();
});

test("all primary workspace views pass automated WCAG 2.1 AA accessibility checks", async ({ page }) => {
  const nav = page.getByRole("navigation", { name: "Workspace navigation" });
  for (const label of navigation) {
    await nav.getByRole("button", { name: new RegExp(label.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")) }).click();
    const results = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze();
    expect(results.violations, label + " accessibility violations").toEqual([]);
  }
});
