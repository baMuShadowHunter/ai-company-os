import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const navigation = ["Overview", "Today", "Personal Planner", "Projects", "Tasks", "AI Workforce", "CEO Decisions", "Plans & Reviews"];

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
  await expect(page.getByText("Browser records remain local until you explicitly import or link them to the private cloud workspace.")).toBeVisible();
});

test("Personal Planner opens without a Company OS login or browser credentials", async ({ page }) => {
  await page.getByRole("navigation", { name: "Workspace navigation" }).getByRole("button", { name: "Personal Planner" }).click();
  await expect(page.getByRole("heading", { name: "Personal Planner" }).first()).toBeVisible();
  await expect(page.getByRole("link", { name: /sign in/i })).toHaveCount(0);
  await expect(page.getByRole("button", { name: /sign in|sign out/i })).toHaveCount(0);
  await expect(page.getByRole("link", { name: /login/i })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Connect account" })).toHaveCount(0);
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


test("Founder direct access shares Planner data without Company OS login credentials", async ({ page, browser }) => {
  const founderContext = {
    principalId: "8b1db0ed-44fe-4a45-ad1e-284a43e1305c",
    principalKind: "human",
    organizationId: "e3219384-261a-4619-8e17-fb4ae7c7676b",
  };
  const today = new Date().toISOString().slice(0, 10);
  let databaseDocument = {
    items: [{
      id: "database-planner-existing", title: "Review the company schedule", kind: "task", priority: "high",
      date: today, startTime: "09:00", endTime: "09:30", details: "Existing database entry.", status: "open",
      createdAt: "2026-12-08T08:00:00.000Z", updatedAt: "2026-12-08T08:00:00.000Z",
    }],
    version: 2,
    updatedAt: "2026-12-08T08:00:00.000Z",
  };

  const installFounderRoutes = async (context) => {
    await context.route("**/api/v1/identity/context", async (route) => {
      const headers = route.request().headers();
      expect(headers.cookie).toBeUndefined();
      expect(headers.authorization).toBeUndefined();
      expect(headers["x-organization-id"]).toBeUndefined();
      await route.fulfill({ json: founderContext });
    });
    await context.route("**/api/v1/personal-planner", async (route) => {
      const request = route.request();
      const headers = request.headers();
      expect(headers.cookie).toBeUndefined();
      expect(headers.authorization).toBeUndefined();
      expect(headers["x-organization-id"]).toBeUndefined();
      if (request.method() === "GET") {
        await route.fulfill({ json: { document: databaseDocument } });
        return;
      }
      expect(request.method()).toBe("PUT");
      const body = request.postDataJSON();
      expect(body.expectedVersion).toBe(databaseDocument.version);
      databaseDocument = {
        items: body.items,
        version: databaseDocument.version + 1,
        updatedAt: "2026-12-09T08:05:00.000Z",
      };
      await route.fulfill({ json: { document: databaseDocument } });
    });
  };

  // Existing workspace records remain local until the separately approved import.
  await page.getByRole("navigation", { name: "Workspace navigation" }).getByRole("button", { name: "Projects" }).click();
  await page.getByRole("button", { name: /New project/ }).click();
  await page.getByLabel("Project name").fill("Keep browser-local data");
  await page.getByLabel("Project key").fill("keep-browser-local");
  await page.getByRole("button", { name: "Save project" }).click();
  await expect(page.getByText("Keep browser-local data", { exact: true })).toBeVisible();

  await page.evaluate(() => {
    localStorage.setItem("company-os.personal-planner.v1", JSON.stringify({
      format: "company-os-planner", version: 1,
      items: [{
        id: "local-planner-import", title: "Local meeting note", kind: "note", priority: "medium",
        date: "", startTime: "", endTime: "", details: "Keep the original browser copy.",
        status: "open",
      }],
    }));
  });

  await installFounderRoutes(page.context());
  await page.reload();

  await page.getByRole("navigation", { name: "Workspace navigation" }).getByRole("button", { name: "Personal Planner" }).click();
  await expect(page.getByRole("heading", { name: "Personal Planner" }).first()).toBeVisible();
  await expect(page.getByText("Review the company schedule", { exact: true })).toBeVisible();
  await page.getByLabel("Note title (optional)").fill("Mobile follow-up task");
  await page.getByRole("button", { name: "Task", exact: true }).click();
  await page.getByLabel("Text block 1").fill("Created through the private Founder workspace.");
  await page.locator(".planner-properties summary").click();
  await page.getByLabel("Date").fill(today);
  await page.getByLabel("Start time").fill("15:00");
  await page.getByLabel("End time").fill("15:30");
  await page.getByRole("button", { name: "Add to Planner" }).click();
  await expect(page.getByText("Task added to your private workspace.")).toBeVisible();
  await expect(page.getByText("Mobile follow-up task", { exact: true })).toBeVisible();

  await page.locator(".planner-import-panel summary").click();
  await page.getByRole("button", { name: "Inspect local entries" }).click();
  await expect(page.getByText(/1 local · 1 new · 0 already in cloud/)).toBeVisible();
  page.once("dialog", dialog => dialog.accept());
  await page.getByRole("button", { name: "Import 1 entries" }).click();
  await expect(page.getByText("Local entries imported.", { exact: false })).toBeVisible();
  expect(databaseDocument.items.map(item => item.id)).toContain("database-planner-existing");
  expect(databaseDocument.items.map(item => item.id)).toContain("local-planner-import");
  expect(databaseDocument.items.map(item => item.title)).toContain("Mobile follow-up task");
  expect(databaseDocument.items).toHaveLength(3);

  // A new browser context has no shared cookie or bearer token, but resolves to the same private Founder workspace.
  const secondContext = await browser.newContext({ baseURL: "http://127.0.0.1:4173" });
  await installFounderRoutes(secondContext);
  const secondPage = await secondContext.newPage();
  await secondPage.goto("/app/");
  await secondPage.getByRole("navigation", { name: "Workspace navigation" }).getByRole("button", { name: "Personal Planner" }).click();
  await expect(secondPage.getByText("Mobile follow-up task", { exact: true })).toBeVisible();
  await expect(secondPage.getByText("Local meeting note", { exact: true })).toBeVisible();
  await secondContext.close();

  const local = await page.evaluate(() => JSON.parse(localStorage.getItem("company-os.local.v1") || "{}"));
  expect(local.projects.map(project => project.name)).toContain("Keep browser-local data");
});
async function installFounderIdentity(page, principalId = "8b1db0ed-44fe-4a45-ad1e-284a43e1305c") {
  await page.route("**/api/v1/identity/context", route => route.fulfill({
    status: 200, contentType: "application/json",
    body: JSON.stringify({ principalId, principalKind: "human" }),
  }));
}

async function installPlannerApi(page, initialItems = []) {
  let document = { items: initialItems, version: 1, updatedAt: "2026-12-09T00:00:00.000Z" };
  await page.route("**/api/v1/personal-planner", async route => {
    if (route.request().method() === "GET") {
      await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ document }) });
      return;
    }
    if (route.request().method() === "PUT") {
      const body = route.request().postDataJSON();
      if (body.expectedVersion !== document.version) {
        await route.fulfill({ status: 409, contentType: "application/json", body: JSON.stringify({ error: { message: "Version conflict" } }) });
        return;
      }
      document = { items: body.items, version: document.version + 1, updatedAt: "2026-12-09T00:01:00.000Z" };
      await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ document }) });
      return;
    }
    await route.fulfill({ status: 405, body: "Method not allowed" });
  });
  return () => document;
}

test("Founder reviews immutable approval evidence and records a human decision without credentials or execution", async ({ page }) => {
  const founderActorId = "11000000-0000-4000-8000-000000000001";
  const requesterActorId = "12000000-0000-4000-8000-000000000001";
  const approvalId = "40000000-0000-4000-8000-000000000004";
  const payload = JSON.stringify({
    actionType: "company.workspace_import.commit",
    target: { resourceId: "personal-workspace:workspace-demo", resourceType: "company_workspace_import" },
    sourceWorkspaceId: "workspace-demo",
    records: [{ id: "project-1", action: "create" }],
  });
  let decisionBody;
  let decisionRecorded = false;

  await page.route("**/api/v1/approvals?**", async route => {
    const url = new URL(route.request().url());
    if (url.searchParams.get("events") === "1") {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          actorId: founderActorId,
          events: [{
            id: "50000000-0000-4000-8000-000000000005",
            fromState: "requested",
            toState: "approved",
            actorId: founderActorId,
            actorKind: "founder",
            previousVersion: 2,
            newVersion: 3,
            reason: "Approved after reviewing the immutable import preview.",
            occurredAt: "2026-12-09T11:00:00.000Z",
          }],
        }),
      });
      return;
    }
    const headers = route.request().headers();
    expect(headers.cookie).toBeUndefined();
    expect(headers.authorization).toBeUndefined();
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        actorId: founderActorId,
        page: {
          items: decisionRecorded ? [] : [{
            approval: {
              id: approvalId,
              requesterActorId,
              state: "requested",
              version: 2,
              actionType: "company.workspace_import.commit",
              target: { resourceType: "company_workspace_import", resourceId: "personal-workspace:workspace-demo" },
              payloadHash: "sha256:" + "a".repeat(64),
              policyVersion: "founder-approval-v1",
              expiresAt: "2026-12-16T00:00:00.000Z",
              createdAt: "2026-12-09T10:00:00.000Z",
              decision: null,
            },
            snapshot: {
              actionType: "company.workspace_import.commit",
              target: { resourceType: "company_workspace_import", resourceId: "personal-workspace:workspace-demo" },
              payloadHash: "sha256:" + "a".repeat(64),
              previewHash: "sha256:" + "b".repeat(64),
              payloadSnapshot: payload,
            },
          }],
          total: decisionRecorded ? 0 : 1,
          limit: 50,
          offset: 0,
        },
      }),
    });
  });

  await page.route("**/api/v1/approvals", async route => {
    expect(route.request().method()).toBe("POST");
    expect(route.request().headers().cookie).toBeUndefined();
    expect(route.request().headers().authorization).toBeUndefined();
    decisionBody = route.request().postDataJSON();
    decisionRecorded = true;
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ approval: { id: approvalId, state: "approved", version: 3 } }),
    });
  });

  await page.reload();
  await page.getByRole("navigation", { name: "Workspace navigation" }).getByRole("button", { name: "CEO Decisions" }).click();
  await expect(page.getByRole("heading", { name: "CEO approval inbox" })).toBeVisible();
  await expect(page.getByText("company.workspace_import.commit", { exact: true })).toBeVisible();
  await page.getByText("Inspect immutable action snapshot").click();
  await expect(page.locator(".approval-evidence pre")).toContainText("workspace-demo");
  await page.getByRole("button", { name: "Load decision history" }).click();
  await expect(page.getByText(/requested → approved/)).toBeVisible();
  page.on("dialog", dialog => dialog.accept());
  await page.getByRole("button", { name: "Approve" }).click();
  await expect(page.getByText("Founder approval recorded. No provider action was executed.")).toBeVisible();
  expect(decisionBody).toMatchObject({
    approvalId,
    expectedVersion: 2,
    command: { type: "decide", outcome: "approved", reason: null, findings: [] },
  });
  await expect(page.getByText("No AI or system approval requests are waiting for review. AI execution is not connected yet.")).toBeVisible();
});

test("cloud Planner captures tasks, events and notes and reloads the server copy", async ({ page }) => {
  const readDocument = await installPlannerApi(page);
  await page.getByRole("navigation", { name: "Workspace navigation" }).getByRole("button", { name: "Personal Planner" }).click();
  await expect(page.getByRole("heading", { name: "Personal Planner" }).first()).toBeVisible();

  await page.getByLabel("Note title (optional)").fill("Review the manager workflow");
  await page.getByRole("button", { name: "Task", exact: true }).click();
  await page.getByLabel("Text block 1").fill("Check the approval lifecycle and record blockers.");
  await page.locator(".planner-properties summary").click();
  await page.getByLabel("Priority").selectOption("urgent");
  await page.getByLabel("Date").fill("2026-12-07");
  await page.getByLabel("Start time").fill("13:00");
  await page.getByLabel("End time").fill("13:45");
  await page.getByRole("button", { name: "Add to Planner" }).click();
  await expect(page.getByText("Task added to your private workspace.")).toBeVisible();

  await page.getByLabel("Note title (optional)").fill("Founder planning meeting");
  await page.getByRole("button", { name: "Event", exact: true }).click();
  await page.locator(".planner-properties summary").click();
  await page.getByLabel("Date").fill("2026-12-07");
  await page.getByLabel("Start time").fill("11:00");
  await page.getByLabel("End time").fill("11:30");
  await page.getByRole("button", { name: "Add to Planner" }).click();
  await expect(page.getByText("Event added to your private workspace.")).toBeVisible();

  await page.getByLabel("Note title (optional)").fill("Idea: connect calendar later");
  await page.getByLabel("Text block 1").fill("Evaluate calendar sync after Planner QA.");
  await page.getByRole("button", { name: "Add to Planner" }).click();
  await expect(page.getByText("Note added to your private workspace.")).toBeVisible();
  expect(readDocument().items).toHaveLength(3);

  await page.reload();
  await page.getByRole("navigation", { name: "Workspace navigation" }).getByRole("button", { name: "Personal Planner" }).click();
  await expect(page.getByText("Idea: connect calendar later", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: /Schedule/ }).click();
  await page.getByLabel("Planner date").fill("2026-12-07");
  await expect(page.getByText("Review the manager workflow", { exact: true })).toBeVisible();
  await expect(page.getByText("Founder planning meeting", { exact: true })).toBeVisible();
  const saved = readDocument();
  expect(saved.items).toHaveLength(3);
  expect(saved.items.find(item => item.title === "Review the manager workflow").priority).toBe("urgent");
});

test("legacy browser Planner import defaults missing priorities and preserves the original local copy", async ({ page }) => {
  const readDocument = await installPlannerApi(page);
  await page.evaluate(() => localStorage.setItem("company-os.personal-planner.v1", JSON.stringify({
    format: "company-os-planner", version: 1,
    items: [
      { id: "legacy-note", title: "Legacy planner note", kind: "note", date: "", startTime: "", endTime: "", details: "Saved before priorities existed.", status: "open" },
      { id: "legacy-note-two", title: "Another legacy note", kind: "note", date: "", startTime: "", endTime: "", details: "Also has no priority.", status: "open" },
    ],
  })));
  await page.getByRole("navigation", { name: "Workspace navigation" }).getByRole("button", { name: "Personal Planner" }).click();
  await page.locator(".planner-import-panel summary").click();
  await page.getByRole("button", { name: "Inspect local entries" }).click();
  await expect(page.getByText("2 local · 2 new · 0 already in cloud")).toBeVisible();
  page.on("dialog", dialog => dialog.accept());
  await page.getByRole("button", { name: "Import 2 entries" }).click();
  await expect(page.getByText("Local entries imported. The original browser copy remains available.")).toBeVisible();
  expect(readDocument().items).toHaveLength(2);
  expect(readDocument().items.every(item => item.priority === "medium")).toBe(true);
  const local = await page.evaluate(() => JSON.parse(localStorage.getItem("company-os.personal-planner.v1") || "{}"));
  expect(local.items).toHaveLength(2);
});

test("note-first capture supports titleless notes and inline checklist toggles", async ({ page }) => {
  const readDocument = await installPlannerApi(page);
  await page.getByRole("navigation", { name: "Workspace navigation" }).getByRole("button", { name: "Personal Planner" }).click();

  await expect(page.getByLabel("Note title (optional)")).toBeVisible();
  await expect(page.locator(".planner-properties")).not.toHaveAttribute("open", "");
  await page.getByLabel("Text block 1").fill("Prepare for next week");
  await page.getByRole("button", { name: "Add checklist item" }).click();
  await page.getByRole("textbox", { name: "Checklist item 2", exact: true }).fill("Review the open tasks");
  await page.getByRole("button", { name: "Add checklist item" }).click();
  await page.getByRole("textbox", { name: "Checklist item 3", exact: true }).fill("Organise project notes");
  await page.getByRole("button", { name: "Add to Planner" }).click();

  await expect(page.getByText("Note added to your private workspace.")).toBeVisible();
  expect(readDocument().items[0].title).toBe("");
  expect(readDocument().items[0].details).toBe("Prepare for next week\n- [ ] Review the open tasks\n- [ ] Organise project notes");

  await page.getByLabel("Complete checklist item Review the open tasks").check();
  await expect(page.getByText("Checklist updated.")).toBeVisible();
  expect(readDocument().items[0].details).toBe("Prepare for next week\n- [x] Review the open tasks\n- [ ] Organise project notes");
});

test("cloud Planner view has no automated WCAG 2.1 AA violations", async ({ page }) => {
  await installPlannerApi(page);
  await page.getByRole("navigation", { name: "Workspace navigation" }).getByRole("button", { name: "Personal Planner" }).click();
  await expect(page.getByRole("heading", { name: "Personal Planner" }).first()).toBeVisible();
  const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  expect(results.violations, "Personal Planner accessibility violations").toEqual([]);
});

test("Planner rejects malformed browser-local imports without overwriting the original backup", async ({ page }) => {
  await installPlannerApi(page);
  const malformed = JSON.stringify({ format: "company-os-planner", version: 1, items: [{ id: "bad", title: "", kind: "task" }] });
  await page.evaluate(value => localStorage.setItem("company-os.personal-planner.v1", value), malformed);
  await page.getByRole("navigation", { name: "Workspace navigation" }).getByRole("button", { name: "Personal Planner" }).click();
  await page.locator(".planner-import-panel summary").click();
  await page.getByRole("button", { name: "Inspect local entries" }).click();
  await expect(page.getByRole("alert")).toContainText("malformed or uses an unsupported format");
  expect(await page.evaluate(() => localStorage.getItem("company-os.personal-planner.v1"))).toBe(malformed);
});

test("cloud Planner keeps an entry unchanged when the server rejects a state change", async ({ page }) => {
  const initial = [{
    id: "planner-entry", title: "Persist only when the server succeeds", kind: "task", date: "2026-12-09",
    startTime: "", endTime: "", details: "Server is the source of truth.", status: "open", priority: "medium",
    createdAt: "2026-12-09T09:00:00.000Z", updatedAt: "2026-12-09T09:00:00.000Z",
  }];
  let savedDocument = { items: initial, version: 1, updatedAt: null };
  await page.route("**/api/v1/personal-planner", async route => {
    if (route.request().method() === "GET") {
      await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ document: savedDocument }) });
      return;
    }
    await route.fulfill({ status: 500, contentType: "application/json", body: JSON.stringify({ error: { message: "Simulated server write failure." } }) });
  });
  await page.getByRole("navigation", { name: "Workspace navigation" }).getByRole("button", { name: "Personal Planner" }).click();
  await expect(page.getByText("Persist only when the server succeeds", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Complete" }).click();
  await expect(page.getByRole("alert")).toContainText("Simulated server write failure.");
  await expect(page.getByRole("button", { name: "Complete" })).toBeVisible();
  expect(savedDocument.items[0].status).toBe("open");
});


async function installWorkspaceApi(page, initialDocument = null) {
  let document = initialDocument;
  const writes = [];
  await page.route("**/api/v1/workspace", async route => {
    if (route.request().method() === "GET") {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ document, version: document?.version ?? 0 }),
      });
      return;
    }
    if (route.request().method() === "PUT") {
      const body = route.request().postDataJSON();
      writes.push(body);
      if (body.expectedVersion !== (document?.version ?? 0)) {
        await route.fulfill({
          status: 409,
          contentType: "application/json",
          body: JSON.stringify({ error: { code: "VERSION_CONFLICT", message: "Workspace changed." }, currentVersion: document?.version ?? 0 }),
        });
        return;
      }
      document = {
        state: body.state,
        version: (document?.version ?? 0) + 1,
        updatedAt: "2026-12-09T06:00:00.000Z",
      };
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ document, version: document.version }),
      });
      return;
    }
    await route.fulfill({ status: 405, body: "Method not allowed" });
  });
  return {
    readDocument: () => document,
    writes,
  };
}


test("first cloud workspace upload is explicit, backed up, and preserves every local collection", async ({ page }) => {
  const api = await installWorkspaceApi(page);
  await page.getByRole("button", { name: "Refresh" }).click();
  await expect(page.getByRole("heading", { name: "Cloud workspace is empty" })).toBeVisible();
  expect(api.writes).toHaveLength(0);

  const local = await page.evaluate(() => JSON.parse(localStorage.getItem("company-os.local.v1") || "{}"));
  expect(local.workspaceId).toBeTruthy();
  expect(Array.isArray(local.projects)).toBe(true);
  expect(Array.isArray(local.tasks)).toBe(true);
  expect(Array.isArray(local.people)).toBe(true);
  expect(Array.isArray(local.decisions)).toBe(true);
  expect(Array.isArray(local.plans)).toBe(true);

  page.on("dialog", dialog => dialog.accept());
  await page.getByRole("button", { name: "Upload this browser workspace" }).click();
  await expect(page.getByText("Browser workspace uploaded to the private cloud. Existing IDs and unrecognized record fields were preserved.")).toBeVisible();

  expect(api.writes).toHaveLength(1);
  expect(api.writes[0].expectedVersion).toBe(0);
  expect(api.writes[0].state).toEqual(local);
  expect(api.readDocument().version).toBe(1);
  expect(api.readDocument().state.workspaceId).toBe(local.workspaceId);
  await expect(page.getByRole("heading", { name: "Cloud workspace connected" })).toBeVisible();
});

test("an existing different cloud workspace is shown as a conflict, never auto-imported or overwritten", async ({ page }) => {
  const local = await page.evaluate(() => JSON.parse(localStorage.getItem("company-os.local.v1") || "{}"));
  const cloudState = {
    ...local,
    workspaceId: "cloud-source-workspace",
    projects: [{ id: "cloud-project", name: "Cloud project", key: "cloud-project", customCloudField: "preserve" }],
    tasks: [],
    people: [{ id: "cloud-founder", name: "Founder", customProfileField: "preserve" }],
    decisions: [{ id: "cloud-decision", title: "Cloud decision", extra: { preserved: true } }],
    plans: [],
  };
  const api = await installWorkspaceApi(page, {
    state: cloudState,
    version: 7,
    updatedAt: "2026-12-09T05:00:00.000Z",
  });

  await page.getByRole("button", { name: "Refresh" }).click();
  await expect(page.getByRole("heading", { name: "Review browser and cloud copies" })).toBeVisible();
  expect(api.writes).toHaveLength(0);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem("company-os.local.v1") || "{}"))).toEqual(local);

  page.on("dialog", dialog => dialog.accept());
  await page.getByRole("button", { name: "Use cloud copy on this browser" }).click();
  await expect(page.getByText("This browser is now using the cloud workspace. Your previous browser copy was downloaded as a backup.")).toBeVisible();
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem("company-os.local.v1") || "{}"))).toEqual(cloudState);
  expect(api.writes).toHaveLength(0);
});

test("linked workspace edits are written to the cloud with the current version", async ({ page }) => {
  const local = await page.evaluate(() => JSON.parse(localStorage.getItem("company-os.local.v1") || "{}"));
  const api = await installWorkspaceApi(page, {
    state: local,
    version: 4,
    updatedAt: "2026-12-09T05:00:00.000Z",
  });
  await page.getByRole("button", { name: "Refresh" }).click();
  await expect(page.getByRole("heading", { name: "Cloud workspace connected" })).toBeVisible();

  await page.getByRole("navigation", { name: "Workspace navigation" }).getByRole("button", { name: "Projects" }).click();
  await page.getByRole("button", { name: /New project/ }).click();
  await page.getByLabel("Project name").fill("Cloud-backed project");
  await page.getByLabel("Project key").fill("cloud-backed-project");
  await page.getByRole("button", { name: "Save project" }).click();

  await expect(page.getByText("Saved to the private database and cached in this browser.")).toBeVisible();
  expect(api.writes).toHaveLength(1);
  expect(api.writes[0].expectedVersion).toBe(4);
  expect(api.writes[0].state.projects.some(project => project.name === "Cloud-backed project")).toBe(true);
  expect(api.readDocument().version).toBe(5);
  await expect(page.getByText("Cloud synced · v5")).toBeVisible();
});


test("an edit made while the first cloud upload is in flight is kept local and shown as a conflict", async ({ page }) => {
  let document = null;
  let completeUpload = null;
  const writes = [];
  await page.route("**/api/v1/workspace", async route => {
    if (route.request().method() === "GET") {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ document, version: document?.version ?? 0 }),
      });
      return;
    }
    if (route.request().method() === "PUT") {
      const body = route.request().postDataJSON();
      writes.push(body);
      await new Promise(resolve => { completeUpload = resolve; });
      document = { state: body.state, version: 1, updatedAt: "2026-12-09T07:00:00.000Z" };
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ document, version: 1 }),
      });
      return;
    }
    await route.fulfill({ status: 405, body: "Method not allowed" });
  });

  await page.getByRole("button", { name: "Refresh" }).click();
  await expect(page.getByRole("heading", { name: "Cloud workspace is empty" })).toBeVisible();
  page.on("dialog", dialog => dialog.accept());

  await page.getByRole("button", { name: "Upload this browser workspace" }).click();
  await expect.poll(() => completeUpload !== null).toBe(true);
  const uploadedState = writes[0].state;

  await page.getByRole("navigation", { name: "Workspace navigation" }).getByRole("button", { name: "Projects" }).click();
  await page.getByRole("button", { name: /New project/ }).click();
  await page.getByLabel("Project name").fill("Created during upload");
  await page.getByLabel("Project key").fill("created-during-upload");
  await page.getByRole("button", { name: "Save project" }).click();
  await expect(page.getByText("Development-only browser save. This change is not stored in the shared database.")).toBeVisible();

  completeUpload();
  await expect(page.getByRole("heading", { name: "Review browser and cloud copies" })).toBeVisible();
  expect(document.state).toEqual(uploadedState);
  expect(document.state.projects.some(project => project.name === "Created during upload")).toBe(false);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem("company-os.local.v1") || "{}").projects
    .some(project => project.name === "Created during upload"))).toBe(true);
});
