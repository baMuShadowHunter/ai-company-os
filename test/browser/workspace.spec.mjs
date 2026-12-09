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
  await expect(page.getByText("The Personal Planner is shared across devices. Projects, tasks, workforce profiles, plans and local decisions remain in this browser until their cloud migration is completed.")).toBeVisible();
});

test("signed-out Personal Planner explains the single-owner session requirement", async ({ page }) => {
  await page.getByRole("navigation", { name: "Workspace navigation" }).getByRole("button", { name: "Personal Planner" }).click();
  await expect(page.getByRole("heading", { name: "Personal Planner" }).first()).toBeVisible();
  await expect(page.getByText(/The shared Planner requires your private owner session and the server database/)).toBeVisible();
  await expect(page.getByRole("link", { name: "Sign in to your private workspace" })).toHaveAttribute("href", "/login");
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


test("owner cookie shares Planner updates across fresh browser contexts without organization or bearer headers", async ({ page, browser }) => {
  const token = "o".repeat(43);
  const actor = { principalId: "8b1db0ed-44fe-4a45-ad1e-284a43e1305c", principalKind: "human" };
  const today = new Date().toISOString().slice(0, 10);
  const cookie = { name: "company_os_session", value: token, domain: "127.0.0.1", path: "/", httpOnly: true, sameSite: "Strict" };
  let cloudDocument = {
    items: [{
      id: "cloud-planner-existing", title: "Review the company schedule", kind: "task", priority: "high",
      date: today, startTime: "09:00", endTime: "09:30", details: "Existing server entry.", status: "open",
      createdAt: "2026-12-08T08:00:00.000Z", updatedAt: "2026-12-08T08:00:00.000Z",
    }],
    version: 2,
    updatedAt: "2026-12-08T08:00:00.000Z",
  };

  const installOwnerRoutes = async (context) => {
    await context.route("**/api/v1/auth/session", async (route) => {
      const headers = route.request().headers();
      expect(headers.cookie || "").toContain("company_os_session=" + token);
      expect(headers.authorization).toBeUndefined();
      expect(headers["x-organization-id"]).toBeUndefined();
      await route.fulfill({ json: { authenticated: true, actor } });
    });
    await context.route("**/api/v1/personal-planner", async (route) => {
      const request = route.request();
      const headers = request.headers();
      expect(headers.cookie || "").toContain("company_os_session=" + token);
      expect(headers.authorization).toBeUndefined();
      expect(headers["x-organization-id"]).toBeUndefined();
      if (request.method() === "GET") {
        await route.fulfill({ json: { document: cloudDocument } });
        return;
      }
      expect(request.method()).toBe("PUT");
      const body = request.postDataJSON();
      expect(body.expectedVersion).toBe(cloudDocument.version);
      cloudDocument = {
        items: body.items,
        version: cloudDocument.version + 1,
        updatedAt: "2026-12-09T08:05:00.000Z",
      };
      await route.fulfill({ json: { document: cloudDocument } });
    });
  };

  // Create a project locally first; the Planner migration must not alter this browser-only record.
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
  await page.context().addCookies([cookie]);
  await installOwnerRoutes(page.context());
  await page.reload();

  await page.getByRole("navigation", { name: "Workspace navigation" }).getByRole("button", { name: "Personal Planner" }).click();
  await expect(page.getByRole("heading", { name: "Personal Planner" }).first()).toBeVisible();
  await expect(page.getByText("Review the company schedule", { exact: true })).toBeVisible();
  await page.getByLabel("Title").fill("Mobile follow-up task");
  await page.getByLabel("Type").selectOption("task");
  await page.locator(".personal-planner-form input[type=date]").fill(today);
  await page.getByLabel("Start time").fill("15:00");
  await page.getByLabel("End time").fill("15:30");
  await page.getByLabel("Details / notes").fill("Created from the owner cookie-backed Planner.");
  await page.getByRole("button", { name: "Add to Planner" }).click();
  await expect(page.getByText("Planner entry saved to your private workspace.")).toBeVisible();
  await expect(page.getByText("Mobile follow-up task", { exact: true })).toBeVisible();

  await page.getByRole("button", { name: "Inspect local entries" }).click();
  await expect(page.getByText(/1 local · 1 new · 0 already in cloud/)).toBeVisible();
  page.once("dialog", dialog => dialog.accept());
  await page.getByRole("button", { name: "Import 1 entries" }).click();
  await expect(page.getByText("Local Planner entries imported.", { exact: false })).toBeVisible();
  expect(cloudDocument.items.map(item => item.id)).toContain("cloud-planner-existing");
  expect(cloudDocument.items.map(item => item.id)).toContain("local-planner-import");
  expect(cloudDocument.items.map(item => item.title)).toContain("Mobile follow-up task");
  expect(cloudDocument.items).toHaveLength(3);

  // A clean second browser context with the same owner cookie reads the same persisted document.
  const secondContext = await browser.newContext({ baseURL: "http://127.0.0.1:4173" });
  await secondContext.addCookies([cookie]);
  await installOwnerRoutes(secondContext);
  const secondPage = await secondContext.newPage();
  await secondPage.goto("/app/");
  await secondPage.getByRole("navigation", { name: "Workspace navigation" }).getByRole("button", { name: "Personal Planner" }).click();
  await expect(secondPage.getByText("Mobile follow-up task", { exact: true })).toBeVisible();
  await expect(secondPage.getByText("Local meeting note", { exact: true })).toBeVisible();

  // Sign-out revokes the browser session and leaves browser-local Projects untouched.
  await page.context().route("**/api/v1/auth/logout", async route => {
    const headers = route.request().headers();
    expect(headers.cookie || "").toContain("company_os_session=" + token);
    expect(headers.authorization).toBeUndefined();
    expect(headers["x-organization-id"]).toBeUndefined();
    await route.fulfill({ json: { authenticated: false } });
  });
  await page.route("**/login", route => route.fulfill({
    status: 200, contentType: "text/html",
    body: "<!doctype html><html><body><button>Sign in</button></body></html>",
  }));
  await secondContext.close();
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page.getByRole("button", { name: "Sign in" })).toBeVisible();
  const local = await page.evaluate(() => JSON.parse(localStorage.getItem("company-os.local.v1") || "{}"));
  expect(local.projects.map(project => project.name)).toContain("Keep browser-local data");
});

test("authenticated CEO inbox reviews immutable evidence and records a human decision without executing it", async ({ page }) => {
  const token = "a".repeat(43);
  const principalId = "8b1db0ed-44fe-4a45-ad1e-284a43e1305c";
  const requesterId = "30000000-0000-4000-8000-000000000003";
  const approvalId = "40000000-0000-4000-8000-000000000004";
  const payload = JSON.stringify({ action: "company.workspace_import.commit", sourceWorkspaceId: "workspace-demo", records: [{ id: "project-1", action: "create" }] });
  let decisionBody;
  let decisionRecorded = false;
  const cookie = { name: "company_os_session", value: token, domain: "127.0.0.1", path: "/", httpOnly: true, sameSite: "Strict" };

  await page.context().addCookies([cookie]);
  await page.context().route("**/api/v1/auth/session", async route => {
    expect(route.request().headers().cookie || "").toContain("company_os_session=" + token);
    await route.fulfill({ json: { authenticated: true, actor: { principalId, principalKind: "human" } } });
  });
  await page.context().route("**/api/v1/approvals?**", async route => {
    const headers = route.request().headers();
    expect(headers.cookie || "").toContain("company_os_session=" + token);
    expect(headers.authorization).toBeUndefined();
    expect(headers["x-organization-id"]).toBeUndefined();
    await route.fulfill({
      status: 200, contentType: "application/json",
      body: JSON.stringify({ page: { items: decisionRecorded ? [] : [{
        approval: {
          id: approvalId, requesterPrincipalId: requesterId, state: "requested", version: 2,
          actionType: "company.workspace_import.commit",
          target: { resourceType: "company_workspace_import", resourceId: "personal-workspace:workspace-demo" },
          payloadHash: "sha256:" + "a".repeat(64), expiresAt: "2026-12-16T00:00:00.000Z", createdAt: "2026-12-09T10:00:00.000Z",
        },
        snapshot: {
          actionType: "company.workspace_import.commit",
          target: { resourceType: "company_workspace_import", resourceId: "personal-workspace:workspace-demo" },
          payloadHash: "sha256:" + "a".repeat(64), previewHash: "sha256:" + "b".repeat(64), payloadSnapshot: payload,
        },
      }] , total: decisionRecorded ? 0 : 1, limit: 50, offset: 0 } }),
    });
  });
  await page.context().route("**/api/v1/approvals/" + approvalId + "/events", async route => {
    const headers = route.request().headers();
    expect(headers.cookie || "").toContain("company_os_session=" + token);
    expect(headers.authorization).toBeUndefined();
    await route.fulfill({
      status: 200, contentType: "application/json",
      body: JSON.stringify({ events: [{
        id: "50000000-0000-4000-8000-000000000005", fromState: "requested", toState: "approved",
        actorPrincipalId: principalId, actorKind: "human", previousVersion: 2, newVersion: 3,
        reason: "Approved after reviewing the immutable import preview.", occurredAt: "2026-12-09T11:00:00.000Z",
      }] }),
    });
  });
  await page.context().route("**/api/v1/approvals/" + approvalId, async route => {
    const headers = route.request().headers();
    expect(headers.cookie || "").toContain("company_os_session=" + token);
    expect(headers.authorization).toBeUndefined();
    expect(headers["x-organization-id"]).toBeUndefined();
    decisionBody = route.request().postDataJSON();
    decisionRecorded = true;
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ approval: { id: approvalId, state: "approved", version: 3 } }) });
  });

  await page.reload();
  await page.getByRole("navigation", { name: "Workspace navigation" }).getByRole("button", { name: "CEO Decisions" }).click();
  await expect(page.getByRole("heading", { name: "CEO approval inbox" })).toBeVisible();
  await expect(page.getByText("company.workspace_import.commit", { exact: true })).toBeVisible();
  await page.getByText("Inspect immutable action payload").click();
  await expect(page.locator(".approval-evidence pre")).toContainText("workspace-demo");

  await page.getByRole("button", { name: "Load decision history" }).click();
  await expect(page.getByText(/requested → approved/)).toBeVisible();

  page.on("dialog", dialog => dialog.accept());
  await page.getByRole("button", { name: "Approve" }).click();
  await expect(page.getByText("Approval recorded. No provider action was executed.")).toBeVisible();
  expect(decisionBody).toMatchObject({ expectedVersion: 2, command: { type: "decide", outcome: "approved" } });
  await expect(page.getByText("No approval requests are waiting for review.")).toBeVisible();
});


test("local Founder planner supports manual task, event and note capture with reload persistence", async ({ page }) => {
  await page.goto("http://127.0.0.1:4317/");
  await page.evaluate(() => window.localStorage.clear());
  await page.reload();
  const nav = page.getByRole("navigation", { name: "Primary navigation" });
  await nav.getByRole("button", { name: /Planner & notes/ }).click();
  await expect(page.locator("main h2", { hasText: "Personal planner" })).toBeVisible();

  await page.getByLabel("Title *").fill("Review the manager workflow");
  await page.getByLabel("Type").selectOption("task");
  await page.getByLabel("Priority").selectOption("urgent");
  await page.getByLabel("Date").fill("2026-12-07");
  await page.getByLabel("Start time").fill("13:00");
  await page.getByLabel("End time").fill("13:45");
  await page.getByLabel("Details / notes").fill("Check the approval lifecycle and record blockers.");
  await page.getByRole("button", { name: "Add to planner" }).click();
  await expect(page.getByText("Review the manager workflow", { exact: true })).toBeVisible();

  await page.getByLabel("Title *").fill("Founder planning meeting");
  await page.getByLabel("Type").selectOption("event");
  await page.getByLabel("Priority").selectOption("high");
  await page.getByLabel("Start time").fill("11:00");
  await page.getByLabel("End time").fill("11:30");
  await page.getByRole("button", { name: "Add to planner" }).click();
  await expect(page.getByText("Founder planning meeting", { exact: true })).toBeVisible();

  await page.getByLabel("Title *").fill("Send follow-up reminder");
  await page.getByLabel("Type").selectOption("reminder");
  await page.getByLabel("Priority").selectOption("low");
  await page.getByLabel("Start time").fill("09:30");
  await page.getByRole("button", { name: "Add to planner" }).click();
  await expect(page.getByText("Send follow-up reminder", { exact: true })).toBeVisible();

  await page.getByLabel("Title *").fill("Idea: connect calendar later");
  await page.getByLabel("Type").selectOption("note");
  await page.getByLabel("Date").fill("");
  await page.getByLabel("Details / notes").fill("Evaluate Google Calendar sync after local planner QA.");
  await page.getByRole("button", { name: "Add to planner" }).click();
  await expect(page.getByText("Idea: connect calendar later", { exact: true })).toBeVisible();

  await page.reload();
  await nav.getByRole("button", { name: /Planner & notes/ }).click();
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("company-os.personal-planner.v1") || "{}"));
  expect(saved.items).toHaveLength(4);
  expect(saved.items.find(item => item.title === "Review the manager workflow")?.priority).toBe("urgent");
  expect(saved.items.find(item => item.title === "Founder planning meeting")?.priority).toBe("high");
  expect(saved.items.find(item => item.title === "Send follow-up reminder")?.priority).toBe("low");
  expect(saved.items.find(item => item.title === "Idea: connect calendar later")?.priority).toBe("medium");
  await page.locator('[data-planner-date="2026-12-07"]').click();
  await expect(page.locator('[data-planner-date="2026-12-07"]')).toHaveAttribute("aria-label", /December 7, 2026/);
  await expect(page.getByText("Review the manager workflow", { exact: true })).toBeVisible();
  await expect(page.getByText("Founder planning meeting", { exact: true })).toBeVisible();
  await expect(page.getByText("Send follow-up reminder", { exact: true })).toBeVisible();
  await expect(page.getByText("Idea: connect calendar later", { exact: true })).toBeVisible();
  const agendaTitles = await page.locator(".planner-agenda .planner-entry h4").allTextContents();
  expect(agendaTitles).toEqual(["Send follow-up reminder", "Founder planning meeting", "Review the manager workflow"]);
});

test("planner assigns a safe default priority to entries saved before priority support", async ({ page }) => {
  await page.goto("http://127.0.0.1:4317/");
  await page.evaluate(() => {
    localStorage.setItem("company-os.personal-planner.v1", JSON.stringify({
      format: "company-os-planner", version: 1,
      items: [
        { id: "legacy-note", title: "Legacy planner note", kind: "note", date: "",
          startTime: "", endTime: "", details: "Saved before priorities existed.", status: "open",
        },
        { id: "legacy-note-two", title: "Another legacy note", kind: "note", date: "",
          startTime: "", endTime: "", details: "Also has no timestamp fields.", status: "open",
        },
      ],
    }));
  });
  await page.reload();
  await page.getByRole("navigation", { name: "Primary navigation" }).getByRole("button", { name: /Planner & notes/ }).click();
  await expect(page.getByText("Legacy planner note", { exact: true })).toBeVisible();
  await expect(page.getByText("Another legacy note", { exact: true })).toBeVisible();
  await expect(page.locator(".planner-priority.medium")).toHaveCount(2);
  const firstLegacyCard = page.locator(".planner-note-list .planner-entry").filter({ hasText: "Legacy planner note" });
  await firstLegacyCard.getByRole("button", { name: "Edit" }).click();
  await page.getByRole("button", { name: "Save changes" }).click();
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("company-os.personal-planner.v1") || "{}"));
  expect(saved.items).toHaveLength(2);
  const editedLegacy = saved.items.find(item => item.id === "legacy-note");
  const untouchedLegacy = saved.items.find(item => item.id === "legacy-note-two");
  expect(editedLegacy.priority).toBe("medium");
  expect(Number.isFinite(Date.parse(editedLegacy.createdAt))).toBe(true);
  expect(Number.isFinite(Date.parse(editedLegacy.updatedAt))).toBe(true);
  expect(untouchedLegacy.priority).toBe("medium");
  expect(untouchedLegacy.createdAt).toBeUndefined();
  expect(untouchedLegacy.updatedAt).toBeUndefined();
});

test("local Founder planner view has no automated WCAG 2.1 AA violations", async ({ page }) => {
  await page.goto("http://127.0.0.1:4317/");
  await page.evaluate(() => window.localStorage.clear());
  await page.reload();
  await page.getByRole("navigation", { name: "Primary navigation" }).getByRole("button", { name: /Planner & notes/ }).click();
  const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  expect(results.violations, "Personal planner accessibility violations").toEqual([]);
});


test("planner rejects invalid dates, time ranges, timestamps and duplicate IDs without overwriting the saved backup", async ({ page }) => {
  await page.goto("http://127.0.0.1:4317/");
  const base = {
    id: "planner-entry", title: "Imported planner entry", kind: "task", date: "",
    startTime: "", endTime: "", details: "Backup validation fixture.", status: "open", priority: "medium",
    createdAt: "2026-12-07T09:00:00.000Z", updatedAt: "2026-12-07T09:00:00.000Z",
  };
  const invalidBackups = [
    { items: [{ ...base, date: "2026-02-30" }] },
    { items: [{ ...base, startTime: "14:00", endTime: "13:59" }] },
    { items: [{ ...base, startTime: "", endTime: "13:00" }] },
    { items: [{ ...base, createdAt: "not-a-timestamp" }] },
    { items: [{ ...base, updatedAt: "not-a-timestamp" }] },
    { items: [{ ...base, title: "x".repeat(181) }] },
    { items: [{ ...base, details: "x".repeat(12001) }] },
    { items: [{ ...base }, { ...base, title: "Duplicate ID" }] },
  ];

  for (const backup of invalidBackups) {
    const raw = JSON.stringify({ format: "company-os-planner", version: 1, items: backup.items });
    await page.evaluate((value) => localStorage.setItem("company-os.personal-planner.v1", value), raw);
    await page.reload();
    await page.getByRole("navigation", { name: "Primary navigation" }).getByRole("button", { name: /Planner & notes/ }).click();
    await expect(page.getByRole("alert")).toContainText("Planner data could not be read safely");
    const preserved = await page.evaluate(() => localStorage.getItem("company-os.personal-planner.v1"));
    expect(preserved).toBe(raw);
  }
});

test("planner leaves in-memory and saved records unchanged when browser storage rejects a state change", async ({ page }) => {
  await page.goto("http://127.0.0.1:4317/");
  await page.evaluate(() => window.localStorage.clear());
  await page.reload();
  await page.getByRole("navigation", { name: "Primary navigation" }).getByRole("button", { name: /Planner & notes/ }).click();

  await page.getByLabel("Title *").fill("Persist only when storage succeeds");
  await page.getByLabel("Type").selectOption("task");
  await page.getByRole("button", { name: "Add to planner" }).click();
  await expect(page.getByText("Persist only when storage succeeds", { exact: true })).toBeVisible();

  await page.evaluate(() => {
    const original = Storage.prototype.setItem;
    window.__plannerOriginalSetItem = original;
    Storage.prototype.setItem = function (key, value) {
      if (key === "company-os.personal-planner.v1") throw new Error("simulated storage quota failure");
      return original.call(this, key, value);
    };
  });

  let failureMessage = "";
  page.once("dialog", async (dialog) => {
    failureMessage = dialog.message();
    await dialog.accept();
  });
  await page.getByRole("button", { name: "Complete" }).click();
  expect(failureMessage).toContain("simulated storage quota failure");
  await expect(page.getByRole("button", { name: "Complete" })).toBeVisible();

  const afterFailure = await page.evaluate(() => JSON.parse(localStorage.getItem("company-os.personal-planner.v1") || "{}"));
  expect(afterFailure.items[0].status).toBe("open");

  await page.evaluate(() => {
    Storage.prototype.setItem = window.__plannerOriginalSetItem;
    delete window.__plannerOriginalSetItem;
  });
  await page.getByRole("button", { name: "Complete" }).click();
  await expect(page.getByRole("button", { name: "Reopen" })).toBeVisible();
  const afterSuccess = await page.evaluate(() => JSON.parse(localStorage.getItem("company-os.personal-planner.v1") || "{}"));
  expect(afterSuccess.items[0].status).toBe("done");
});
