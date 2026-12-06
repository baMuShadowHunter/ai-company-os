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
  await page.getByLabel("Priority").selectOption("urgent");
  await page.locator('.form-panel select[name="projectId"]').selectOption({ label: "Browser QA Project" });
  await page.getByLabel("Expected deliverable").fill("A browser test proves this task survives reload.");
  await page.getByLabel("Acceptance criteria").fill("Task is visible after reload.");
  await page.getByLabel("Evidence required").fill("Playwright assertion and CI run.");
  await page.getByRole("button", { name: "Save task" }).click();
  await expect(page.getByText("Verify browser persistence", { exact: true })).toBeVisible();
  await expect(page.getByText("Urgent", { exact: true })).toBeVisible();
  const savedTask = await page.evaluate(() => JSON.parse(localStorage.getItem("company-os.local.v1") || "{}").tasks.find(task => task.title === "Verify browser persistence"));
  expect(savedTask.priority).toBe("urgent");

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


test("cloud account remains optional when Supabase Auth is not configured",async({page})=>{
 await page.route("**/api/v1/client-config",route=>route.fulfill({json:{authConfigured:false}}));
 await page.getByRole("button",{name:"Connect account"}).click();
 await expect(page.getByRole("heading",{name:"Cloud account"})).toBeVisible();
 await expect(page.getByText(/Supabase sign-in is not configured/)).toBeVisible();
 await expect(page.getByText(/Nothing is uploaded, merged or replaced/)).toBeVisible();
 await expect(page.getByRole("heading",{name:"Overview"})).toBeVisible();
});
test("Supabase sign-in verifies organization without uploading browser-local records",async({page})=>{
 await page.getByRole("navigation",{name:"Workspace navigation"}).getByRole("button",{name:"Projects"}).click();
 await page.getByRole("button",{name:/New project/}).click();
 await page.getByLabel("Project name").fill("Keep browser-local data");
 await page.getByLabel("Project key").fill("keep-browser-local");
 await page.getByRole("button",{name:"Save project"}).click();
 const authUrl="https://auth-test.supabase.co",organizationId="20000000-0000-4000-8000-000000000002";
 await page.route("**/api/v1/client-config",route=>route.fulfill({json:{authConfigured:true,supabaseUrl:authUrl,supabasePublishableKey:"sb_publishable_browser_test",managerPlanningAvailable:true,geminiConfigured:true}}));
 await page.route(authUrl+"/auth/v1/token?grant_type=password",route=>route.fulfill({json:{
  access_token:"browser-test-access-token",token_type:"bearer",expires_in:3600,refresh_token:"browser-test-refresh-token",
  user:{id:"10000000-0000-4000-8000-000000000001",aud:"authenticated",role:"authenticated",email:"founder@example.com",email_confirmed_at:"2026-12-01T00:00:00.000Z",app_metadata:{provider:"email",providers:["email"]},user_metadata:{},created_at:"2026-12-01T00:00:00.000Z",updated_at:"2026-12-01T00:00:00.000Z"}
 }}));
 await page.route("**/api/v1/identity/organizations",async route=>{expect(route.request().headers().authorization).toBe("Bearer browser-test-access-token");await route.fulfill({json:{organizations:[{organizationId,slug:"personal-company",displayName:"Personal Company",status:"active"}]}});});
 await page.route("**/api/v1/identity/context",async route=>{const h=route.request().headers();expect(h.authorization).toBe("Bearer browser-test-access-token");expect(h["x-organization-id"]).toBe(organizationId);await route.fulfill({json:{principalId:"10000000-0000-4000-8000-000000000001",principalKind:"human",organizationId}});});
 const cloudProjects=Array.from({length:51},(_,index)=>({id:"cloud-project-"+index,key:"cloud-demo-"+index,name:index===50?"Cloud project on page two":"Cloud-only project "+index,status:"active",version:4}));
 const cloudTasks=Array.from({length:51},(_,index)=>({id:"cloud-task-"+index,projectId:"cloud-project-0",title:index===50?"Cloud task on page two":"Cloud-only task "+index,state:"ready",version:2}));
 await page.route(/\/api\/v1\/projects\?limit=50&offset=\d+$/,async route=>{
  const h=route.request().headers(),url=new URL(route.request().url()),offset=Number(url.searchParams.get("offset"));
  expect(route.request().method()).toBe("GET");expect(h.authorization).toBe("Bearer browser-test-access-token");expect(h["x-organization-id"]).toBe(organizationId);
  await route.fulfill({json:{ok:true,page:{items:cloudProjects.slice(offset,offset+50),total:51,limit:50,offset}}});
 });
 await page.route(/\/api\/v1\/tasks\?limit=50&offset=\d+$/,async route=>{
  const h=route.request().headers(),url=new URL(route.request().url()),offset=Number(url.searchParams.get("offset"));
  expect(route.request().method()).toBe("GET");expect(h.authorization).toBe("Bearer browser-test-access-token");expect(h["x-organization-id"]).toBe(organizationId);
  await route.fulfill({json:{ok:true,page:{items:cloudTasks.slice(offset,offset+50),total:51,limit:50,offset}}});
 });
 const planId="31000000-0000-4000-8000-000000000001";
 const pendingPlan={id:planId,state:"awaiting_ceo_review",version:0,proposedByPrincipalId:"agent-manager-1",managerProfileId:"manager-profile",highRiskApprovalRequired:false,decision:null,draftTasksCreatedAt:null,draftTasksCreatedByPrincipalId:null,draftTasksCreatedCount:null,createdAt:"2026-12-06T10:00:00.000Z",plan:{id:planId,goal:"Deliver a reviewed API milestone",workItems:[{id:"api-contract",title:"Define API contract",departmentId:"engineering",accountableManagerProfileId:"manager-profile",assignedSpecialistProfileId:"engineer-profile",requiredCapability:"typescript",deliverable:"Reviewed API contract",acceptanceCriteria:["Contract tests pass"],evidenceRequirement:"Test report and reviewed diff",dependencies:[],riskLevel:"medium",requiresCeoApproval:false}]}};
 await page.route(/\/api\/v1\/projects\/[^/]+\/manager-plans$/,async route=>{
  expect(route.request().method()).toBe("GET");
  expect(route.request().headers().authorization).toBe("Bearer browser-test-access-token");
  await route.fulfill({json:{ok:true,items:[pendingPlan],profiles:[{id:"manager-profile",title:"Engineering Manager",level:"manager",departmentId:"engineering",status:"active",capabilities:["engineering-planning"]},{id:"engineer-profile",title:"Software Engineer",level:"specialist",departmentId:"engineering",status:"active",capabilities:["typescript"]}],canDecide:true,canCreateDraftTasks:true}});
 });
 let submittedPlanDecision;
 await page.route("**/api/v1/manager-plans/"+planId+"/decision",async route=>{
  expect(route.request().method()).toBe("PATCH");
  expect(route.request().headers().authorization).toBe("Bearer browser-test-access-token");
  submittedPlanDecision=route.request().postDataJSON();
  await route.fulfill({json:{ok:true,plan:{...pendingPlan,state:"approved",version:1,decision:{outcome:"approved",decidedByPrincipalId:"10000000-0000-4000-8000-000000000001",decidedAt:"2026-12-06T11:00:00.000Z",reason:"The proposal is complete and evidence-backed.",findings:[]},draftTasksCreatedAt:null,draftTasksCreatedByPrincipalId:null,draftTasksCreatedCount:null}}});
 });
 let submittedTaskConversion;
 await page.route("**/api/v1/manager-plans/"+planId+"/draft-tasks",async route=>{
  expect(route.request().method()).toBe("POST");
  expect(route.request().headers().authorization).toBe("Bearer browser-test-access-token");
  submittedTaskConversion=route.request().postDataJSON();
  await route.fulfill({status:201,json:{ok:true,conversion:{plan:{...pendingPlan,state:"approved",version:2,decision:{outcome:"approved",decidedByPrincipalId:"10000000-0000-4000-8000-000000000001",decidedAt:"2026-12-06T11:00:00.000Z",reason:"The proposal is complete and evidence-backed.",findings:[]},draftTasksCreatedAt:"2026-12-06T11:05:00.000Z",draftTasksCreatedByPrincipalId:"10000000-0000-4000-8000-000000000001",draftTasksCreatedCount:1},tasks:[{id:"41000000-0000-4000-8000-000000000001",title:"Define API contract",state:"draft",accountableOwnerPrincipalId:"manager-profile",assigneePrincipalId:null,acceptanceCriteria:[{id:"ac-1",description:"Contract tests pass"}]}],alreadyCreated:false}}});
 });
 await page.route(authUrl+"/auth/v1/logout**",route=>route.fulfill({status:204,body:""}));
 await page.getByRole("button",{name:"Connect account"}).click();
 await page.getByLabel("Email address").fill("founder@example.com");
 await page.getByLabel("Password").fill("browser-test-password");
 await page.getByRole("button",{name:"Sign in"}).click();
 await expect(page.getByText("Signed in as")).toBeVisible();
 await expect(page.getByText("founder@example.com")).toBeVisible();
 await expect(page.getByLabel("Organization")).toHaveValue(organizationId);
 await expect(page.getByText(/Organization membership verified for Personal Company/)).toBeVisible();
 await expect(page.getByRole("heading",{name:"Cloud workspace · read-only"})).toBeVisible();
 await expect(page.getByText("Cloud-only project 0",{exact:true})).toBeVisible();
 await expect(page.getByText("Cloud-only task 0",{exact:true})).toBeVisible();
 await expect(page.getByText("Cloud project on page two",{exact:true})).toBeVisible();
 await expect(page.getByText("Cloud task on page two",{exact:true})).toBeVisible();
 await expect(page.getByText(/cloud-demo-50 · active · v4/)).toBeVisible();
 await expect(page.getByText(/ready · v2 · project cloud-project-0/).first()).toBeVisible();
 await expect(page.getByRole("heading",{name:"Local → cloud migration preview"})).toBeVisible();
 await expect(page.getByText("Writes disabled",{exact:true})).toBeVisible();
 await expect(page.getByText(/local status: planning · cloud status mapping: requires review · candidate create/)).toBeVisible();
 await expect(page.getByText(/local status “planning” requires an explicit status decision/)).toBeVisible();
 await expect(page.getByText(/Complete paginated inventory: 51 of 51 projects and 51 of 51 tasks/)).toBeVisible();
 await expect(page.getByRole("heading",{name:"Manager proposals"})).toBeVisible();
 await expect(page.getByText("Deliver a reviewed API milestone")).toBeVisible();
 await page.getByRole("button",{name:"Review decision"}).click();
 await page.getByLabel("CEO decision outcome").selectOption("approved");
 await page.getByLabel("Reason *").fill("The proposal is complete and evidence-backed.");
 await page.getByRole("button",{name:"Submit CEO decision"}).click();
 await expect(page.getByText("Approved",{exact:true}).first()).toBeVisible();
 expect(submittedPlanDecision).toEqual({expectedVersion:0,outcome:"approved",reason:"The proposal is complete and evidence-backed.",findings:[]});
 await page.getByRole("button",{name:"Create unassigned draft tasks"}).click();
 await expect(page.getByRole("heading",{name:"Confirm draft task creation"})).toBeVisible();
 await page.getByRole("button",{name:"Confirm and create draft tasks"}).click();
 await expect(page.getByText("1 draft task created",{exact:true})).toBeVisible();
 await expect(page.getByText(/Created 1 unassigned draft task\./)).toBeVisible();
 expect(submittedTaskConversion).toEqual({expectedVersion:1});
 const local=await page.evaluate(()=>JSON.parse(localStorage.getItem("company-os.local.v1")||"{}"));
 expect(local.projects.map(project=>project.name)).toContain("Keep browser-local data");
 expect(local.tasks).toEqual([]);
 await page.getByRole("button",{name:"Sign out"}).click();
 await expect(page.getByRole("button",{name:"Sign in"})).toBeVisible();
 const after=await page.evaluate(()=>JSON.parse(localStorage.getItem("company-os.local.v1")||"{}"));
 expect(after.projects.map(project=>project.name)).toContain("Keep browser-local data");
});


test("authenticated CEO inbox reviews immutable evidence and records a human decision without executing it", async ({ page }) => {
  const organizationId = "10000000-0000-4000-8000-000000000001";
  const principalId = "20000000-0000-4000-8000-000000000002";
  const requesterId = "30000000-0000-4000-8000-000000000003";
  const approvalId = "40000000-0000-4000-8000-000000000004";
  const payload = JSON.stringify({ action: "company.workspace_import.commit", sourceWorkspaceId: "workspace-demo", records: [{ id: "project-1", action: "create" }] });
  let decisionBody;
  let decisionRecorded = false;

  await page.route("**/api/v1/client-config", route => route.fulfill({
    status: 200, contentType: "application/json",
    body: JSON.stringify({ authConfigured: true, supabaseUrl: "https://test-project.supabase.co", supabasePublishableKey: "test-publishable-key" }),
  }));
  await page.route("**/api/v1/identity/organizations", route => route.fulfill({
    status: 200, contentType: "application/json",
    body: JSON.stringify({ organizations: [{ organizationId, slug: "personal-company", displayName: "Personal Company", status: "active" }] }),
  }));
  await page.route("**/api/v1/identity/context", route => route.fulfill({
    status: 200, contentType: "application/json",
    body: JSON.stringify({ principalId, principalKind: "human", organizationId }),
  }));
  await page.route("**/api/v1/projects?**", route => route.fulfill({
    status: 200, contentType: "application/json",
    body: JSON.stringify({ ok: true, page: { items: [], total: 0, limit: 50, offset: 0 } }),
  }));
  await page.route("**/api/v1/tasks?**", route => route.fulfill({
    status: 200, contentType: "application/json",
    body: JSON.stringify({ ok: true, page: { items: [], total: 0, limit: 50, offset: 0 } }),
  }));
  await page.route("**/api/v1/approvals*", route => route.fulfill({
    status: 200, contentType: "application/json",
    body: JSON.stringify({ page: { items: decisionRecorded ? [] : [{
      approval: { id: approvalId, requesterPrincipalId: requesterId, state: "requested", version: 2,
        actionType: "company.workspace_import.commit",
        target: { resourceType: "company_workspace_import", resourceId: organizationId + ":workspace-demo" },
        payloadHash: "sha256:" + "a".repeat(64), expiresAt: new Date(Date.now() + 60 * 60 * 1000).toISOString(), createdAt: "2026-12-05T10:00:00.000Z" },
      snapshot: { actionType: "company.workspace_import.commit",
        target: { resourceType: "company_workspace_import", resourceId: organizationId + ":workspace-demo" },
        payloadHash: "sha256:" + "a".repeat(64), previewHash: "sha256:" + "b".repeat(64), payloadSnapshot: payload },
    }] , total: decisionRecorded ? 0 : 1, limit: 50, offset: 0 } }),
  }));
  await page.route("**/api/v1/approvals/" + approvalId + "/events", route => route.fulfill({
    status: 200, contentType: "application/json",
    body: JSON.stringify({ events: [{ id: "50000000-0000-4000-8000-000000000005", fromState: "requested", toState: "approved",
      actorPrincipalId: principalId, actorKind: "human", previousVersion: 2, newVersion: 3,
      reason: "Approved after reviewing the immutable import preview.", occurredAt: "2026-12-05T11:00:00.000Z" }] }),
  }));
  await page.route("**/api/v1/approvals/" + approvalId, async route => {
    decisionBody = route.request().postDataJSON();
    decisionRecorded = true;
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ approval: { id: approvalId, state: "approved", version: 3 } }) });
  });

  await page.evaluate(() => {
    const now = Math.floor(Date.now() / 1000);
    localStorage.setItem("sb-test-project-auth-token", JSON.stringify({
      access_token: "browser-test-access-token", refresh_token: "browser-test-refresh-token",
      token_type: "bearer", expires_in: 3600, expires_at: now + 3600,
      user: { id: "20000000-0000-4000-8000-000000000002", aud: "authenticated", role: "authenticated",
        email: "founder@example.test", app_metadata: { provider: "email", providers: ["email"] },
        user_metadata: {}, identities: [], created_at: "2026-12-01T00:00:00.000Z" },
    }));
  });
  await page.reload();
  await page.getByRole("button", { name: "Connect account" }).click();
  await expect(page.getByRole("heading", { name: "CEO approval inbox" })).toBeVisible();
  await expect(page.getByText("company.workspace_import.commit", { exact: true })).toBeVisible();
  await page.getByText("Inspect immutable action payload").click();
  await expect(page.locator(".approval-evidence pre")).toContainText("workspace-demo");

  await page.getByRole("button", { name: "Load decision history" }).click();
  await expect(page.getByText(/requested → approved/)).toBeVisible();

  await page.getByRole("button", { name: "Approve" }).click();
  await expect(page.getByRole("group", { name: "Confirm CEO decision" })).toBeVisible();
  await page.getByRole("button", { name: "Confirm approval" }).click();
  await expect(page.getByText("Approval recorded. No provider action was executed.")).toBeVisible();
  expect(decisionBody).toMatchObject({ expectedVersion: 2, command: { type: "decide", outcome: "approved" } });
  await expect(page.getByText("No approval requests are waiting for review.")).toBeVisible();
});


test("CEO can explicitly execute an approved workspace import through the authenticated atomic endpoint", async ({ page }) => {
  const organizationId = "10000000-0000-4000-8000-000000000001";
  const principalId = "20000000-0000-4000-8000-000000000002";
  const approvalId = "40000000-0000-4000-8000-000000000004";
  const payload = JSON.stringify({
    sourceRecords: {
      projects: [{ id: "project-1", name: "Project One" }],
      tasks: [{ id: "task-1", title: "Task One", projectId: "project-1" }],
      people: [],
    },
    decisions: [],
    principalMappings: { resolved: { preservedLocalOnlyReferences: [] } },
  });
  let executionBody;
  let executed = false;

  await page.route("**/api/v1/client-config", route => route.fulfill({
    status: 200, contentType: "application/json",
    body: JSON.stringify({
      authConfigured: true,
      supabaseUrl: "https://test-project.supabase.co",
      supabasePublishableKey: "test-publishable-key",
      workspaceImportExecutionConfigured: true,
    }),
  }));
  await page.route("**/api/v1/identity/organizations", route => route.fulfill({
    status: 200, contentType: "application/json",
    body: JSON.stringify({ organizations: [{ organizationId, slug: "personal-company", displayName: "Personal Company", status: "active" }] }),
  }));
  await page.route("**/api/v1/identity/context", route => route.fulfill({
    status: 200, contentType: "application/json",
    body: JSON.stringify({ principalId, principalKind: "human", organizationId }),
  }));
  await page.route("**/api/v1/projects?**", route => route.fulfill({
    status: 200, contentType: "application/json",
    body: JSON.stringify({ ok: true, page: { items: [], total: 0, limit: 50, offset: 0 } }),
  }));
  await page.route("**/api/v1/tasks?**", route => route.fulfill({
    status: 200, contentType: "application/json",
    body: JSON.stringify({ ok: true, page: { items: [], total: 0, limit: 50, offset: 0 } }),
  }));
  await page.route("**/api/v1/approvals*", route => {
    const state = new URL(route.request().url()).searchParams.get("state");
    const items = state === "approved" && !executed ? [{
      approval: {
        id: approvalId, requesterPrincipalId: "30000000-0000-4000-8000-000000000003",
        state: "approved", version: 3, actionType: "company.workspace_import.commit",
        target: { resourceType: "company_workspace_import", resourceId: organizationId + ":workspace-demo" },
        payloadHash: "sha256:" + "a".repeat(64), expiresAt: "2026-12-07T00:00:00.000Z",
        createdAt: "2026-12-06T10:00:00.000Z",
      },
      snapshot: {
        actionType: "company.workspace_import.commit",
        target: { resourceType: "company_workspace_import", resourceId: organizationId + ":workspace-demo" },
        payloadHash: "sha256:" + "a".repeat(64), previewHash: "sha256:" + "b".repeat(64),
        payloadSnapshot: payload,
      },
    }] : [];
    return route.fulfill({
      status: 200, contentType: "application/json",
      body: JSON.stringify({ page: { items, total: items.length, limit: 100, offset: 0 } }),
    });
  });
  await page.route("**/api/v1/workspace-imports/approval-requests/" + approvalId + "/execute", async route => {
    executionBody = route.request().postDataJSON();
    executed = true;
    await route.fulfill({
      status: 201, contentType: "application/json",
      body: JSON.stringify({ execution: {
        status: "executed", records: [
          { outcome: "created" }, { outcome: "reused" }, { outcome: "skipped" },
        ],
      } }),
    });
  });
  await page.evaluate(() => {
    const now = Math.floor(Date.now() / 1000);
    localStorage.setItem("sb-test-project-auth-token", JSON.stringify({
      access_token: "browser-test-access-token", refresh_token: "browser-test-refresh-token",
      token_type: "bearer", expires_in: 3600, expires_at: now + 3600,
      user: { id: "20000000-0000-4000-8000-000000000002", aud: "authenticated", role: "authenticated",
        email: "founder@example.test", app_metadata: { provider: "email", providers: ["email"] },
        user_metadata: {}, identities: [], created_at: "2026-12-01T00:00:00.000Z" },
    }));
  });
  await page.reload();
  await page.getByRole("button", { name: "Connect account" }).click();
  await expect(page.getByRole("heading", { name: "Approved imports ready to execute" })).toBeVisible();
  await expect(page.getByText("Inspect approved import evidence")).toBeVisible();
  page.on("dialog", dialog => dialog.accept());
  await page.getByRole("button", { name: "Execute approved import" }).click();
  await expect(page.getByText("Import transaction committed: 1 created, 1 reused, 1 skipped. The approval is consumed.")).toBeVisible();
  expect(executionBody).toEqual({ expectedVersion: 3 });
});


test("CEO can request and review an AI manager proposal without executing it", async ({ page }) => {
  const organizationId = "10000000-0000-4000-8000-000000000001";
  const principalId = "20000000-0000-4000-8000-000000000002";
  const projectId = "21000000-0000-4000-8000-000000000001";
  let proposalBody;
  const draft = {
    id: "plan-1", state: "awaiting_ceo_review", version: 0, proposedByPrincipalId: "agent-manager-1", managerProfileId: "manager-profile",
    highRiskApprovalRequired: true, decision: null, createdAt: "2026-12-06T12:00:00.000Z",
    plan: { id: "plan-1", goal: "Ship the secure Company OS release", workItems: [{
      id: "secure-api", title: "Harden the API", departmentId: "engineering",
      accountableManagerProfileId: "manager-profile", assignedSpecialistProfileId: "engineer-profile",
      requiredCapability: "typescript", deliverable: "Reviewed API hardening",
      acceptanceCriteria: ["Tenant isolation tests pass"], evidenceRequirement: "CI and security review report",
      dependencies: [], riskLevel: "high", requiresCeoApproval: true,
    }] },
  };
  await page.route("**/api/v1/client-config", route => route.fulfill({
    status: 200, contentType: "application/json",
    body: JSON.stringify({
      authConfigured: true, supabaseUrl: "https://test-project.supabase.co",
      supabasePublishableKey: "test-publishable-key", workspaceImportExecutionConfigured: false,
      geminiConfigured: true, managerPlanningAvailable: true,
    }),
  }));
  await page.route("**/api/v1/identity/organizations", route => route.fulfill({
    status: 200, contentType: "application/json",
    body: JSON.stringify({ organizations: [{ organizationId, slug: "personal-company", displayName: "Personal Company", status: "active" }] }),
  }));
  await page.route("**/api/v1/identity/context", route => route.fulfill({
    status: 200, contentType: "application/json",
    body: JSON.stringify({ principalId, principalKind: "human", organizationId }),
  }));
  await page.route("**/api/v1/projects?**", route => route.fulfill({
    status: 200, contentType: "application/json",
    body: JSON.stringify({ ok: true, page: { items: [{ id: projectId, key: "company-os", name: "AI Company OS", status: "active", version: 1 }], total: 1, limit: 50, offset: 0 } }),
  }));
  await page.route("**/api/v1/tasks?**", route => route.fulfill({
    status: 200, contentType: "application/json",
    body: JSON.stringify({ ok: true, page: { items: [], total: 0, limit: 50, offset: 0 } }),
  }));
  await page.route("**/api/v1/approvals*", route => route.fulfill({
    status: 200, contentType: "application/json",
    body: JSON.stringify({ page: { items: [], total: 0, limit: 50, offset: 0 } }),
  }));
  await page.route("**/api/v1/projects/" + projectId + "/manager-plans", async route => {
    if (route.request().method() === "GET") {
      await route.fulfill({
        status: 200, contentType: "application/json",
        body: JSON.stringify({ ok: true, items: [], canDecide: false, profiles: [
          { id: "manager-profile", title: "Engineering Manager", level: "manager", departmentId: "engineering", status: "active", capabilities: ["engineering-planning"] },
          { id: "engineer-profile", title: "Software Engineer", level: "specialist", departmentId: "engineering", status: "active", capabilities: ["typescript"] },
        ] }),
      });
      return;
    }
    proposalBody = route.request().postDataJSON();
    await route.fulfill({ status: 201, contentType: "application/json", body: JSON.stringify({ ok: true, draft }) });
  });
  await page.evaluate(() => {
    const now = Math.floor(Date.now() / 1000);
    localStorage.setItem("sb-test-project-auth-token", JSON.stringify({
      access_token: "browser-test-access-token", refresh_token: "browser-test-refresh-token",
      token_type: "bearer", expires_in: 3600, expires_at: now + 3600,
      user: { id: "20000000-0000-4000-8000-000000000002", aud: "authenticated", role: "authenticated",
        email: "founder@example.test", app_metadata: { provider: "email", providers: ["email"] },
        user_metadata: {}, identities: [], created_at: "2026-12-01T00:00:00.000Z" },
    }));
  });
  await page.reload();
  await page.getByRole("button", { name: "Connect account" }).click();
  await expect(page.getByRole("heading", { name: "Manager proposals" })).toBeVisible();
  await page.getByLabel("Company or project goal").fill("Ship the secure Company OS release");
  await page.getByLabel("Constraints and decision boundaries").fill("No production deployment without CEO approval.");
  await page.getByRole("button", { name: "Ask AI manager to propose a plan" }).click();
  await expect(page.getByText("Manager proposal saved for CEO review. No tasks were created or executed.")).toBeVisible();
  await expect(page.locator(".manager-plan-meta")).toContainText("Engineering Manager · manager");
  await expect(page.locator(".manager-plan-work-items")).toContainText("Software Engineer · specialist");
  await expect(page.getByText("This proposal contains high-risk work and requires a separate CEO approval before execution.")).toBeVisible();
  await expect(page.getByText(/Read-only proposal\. CEO decision controls appear only/)).toBeVisible();
  await expect(page.getByRole("button", { name: "Review decision" })).toHaveCount(0);
  expect(proposalBody).toEqual({
    goal: "Ship the secure Company OS release",
    constraints: "No production deployment without CEO approval.",
  });
});
