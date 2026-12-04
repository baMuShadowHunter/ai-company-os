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


test("Founder can create a role charter and assign a specialist reporting line", async ({ page }) => {
  await page.getByRole("navigation", { name: "Workspace navigation" }).getByRole("button", { name: "AI Workforce" }).click();
  await page.getByRole("button", { name: /Add role profile/ }).click();
  await page.getByLabel("Name").fill("Browser QA Specialist");
  await page.getByLabel("Title").fill("Quality Engineer");
  await page.getByLabel("Department").fill("Engineering");
  await page.getByLabel("Role level").selectOption("specialist");
  await page.getByLabel("Reports to").selectOption({ label: "CTO" });
  await page.getByLabel("Responsibility").fill("Verifies product quality and browser behavior.");
  await page.getByLabel("Mission").fill("Prevent regressions through reliable test coverage.");
  await page.getByLabel("Expertise").fill("Browser automation and accessibility testing.");
  await page.getByLabel("Competency limits").fill("Cannot approve production releases.");
  await page.getByLabel("Expected deliverables").fill("Test reports and reproducible defects.");
  await page.getByLabel("Quality standards").fill("Evidence-backed, repeatable checks.");
  await page.getByLabel("Decision rights").fill("May recommend fixes; cannot deploy.");
  await page.getByLabel("Success measures").fill("Critical workflows covered by automated tests.");
  await page.getByRole("button", { name: "Create profile" }).click();

  await expect(page.getByText("Browser QA Specialist", { exact: true })).toBeVisible();
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("company-os.local.v1") || "{}"));
  const profile = saved.people.find((person) => person.name === "Browser QA Specialist");
  expect(profile).toMatchObject({ roleLevel: "specialist", reportsTo: "role-cto", status: "Planned" });
});

test("CEO decision and manager plan approvals preserve explicit boundaries", async ({ page }) => {
  await page.getByRole("navigation", { name: "Workspace navigation" }).getByRole("button", { name: "Projects" }).click();
  await page.getByRole("button", { name: /New project/ }).click();
  await page.getByLabel("Project name").fill("Approval workflow project");
  await page.getByLabel("Project key").fill("approval-workflow");
  await page.getByRole("button", { name: "Save project" }).click();

  await page.getByRole("navigation", { name: "Workspace navigation" }).getByRole("button", { name: "CEO Decisions" }).click();
  await page.getByRole("button", { name: /Record decision/ }).click();
  await page.getByLabel("Decision title").fill("Approve browser QA milestone");
  await page.getByLabel("Context").fill("The browser test suite now verifies the core local workspace.");
  await page.getByLabel("Recommendation").fill("Approve the tested local workflow milestone.");
  await page.getByRole("button", { name: "Save for review" }).click();
  await page.getByRole("button", { name: "Approve decision Approve browser QA milestone" }).click();
  await expect(page.getByText("Approved by Founder")).toBeVisible();

  await page.getByRole("navigation", { name: "Workspace navigation" }).getByRole("button", { name: "Plans & Reviews" }).click();
  await page.getByRole("button", { name: /New plan/ }).click();
  await page.getByLabel("Plan title").fill("Prepare first execution contract");
  await page.locator('.form-panel select[name="projectId"]').selectOption({ label: "Approval workflow project" });
  await page.locator('.form-panel select[name="managerId"]').selectOption({ label: "CTO" });
  await page.getByLabel("Founder instruction").fill("Prepare task contracts for the next engineering milestone.");
  await page.getByLabel("Objective").fill("Create reviewable task drafts without claiming execution.");
  await page.getByLabel("Proposed tasks (one per line)").fill("Define API integration contract\nReview authentication boundaries");
  await page.getByRole("button", { name: "Save draft plan" }).click();
  page.once("dialog", async (dialog) => {
    expect(dialog.message()).toContain("Approve this plan");
    await dialog.accept();
  });
  await page.getByRole("button", { name: /Approve & create drafts/ }).click();
  await expect(page.getByText("approved", { exact: true })).toBeVisible();

  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("company-os.local.v1") || "{}"));
  expect(saved.plans.find((plan) => plan.title === "Prepare first execution contract")?.status).toBe("approved");
  const drafts = saved.tasks.filter((task) => ["Define API integration contract", "Review authentication boundaries"].includes(task.title));
  expect(drafts).toHaveLength(2);
  for (const draft of drafts) {
    expect(draft).toMatchObject({
      assignee: "",
      status: "todo",
      executionReadiness: "needs_contract",
      deliverable: "",
      acceptanceCriteria: [],
      evidenceRequired: "",
      accountableManagerProfileId: "role-cto",
    });
  }
});
