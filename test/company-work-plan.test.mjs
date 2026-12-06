import test from "node:test";
import assert from "node:assert/strict";
import { validateCompanyWorkPlan } from "../src/domain/company-work-plan.ts";

const workforce = [
  { id: "ceo-office", departmentId: "executive", level: "executive", status: "active", capabilities: ["portfolio-planning"] },
  { id: "engineering-manager", departmentId: "engineering", level: "manager", status: "active", capabilities: ["engineering-planning"] },
  { id: "research-manager", departmentId: "research", level: "manager", status: "active", capabilities: ["research-planning"] },
  { id: "engineer", departmentId: "engineering", level: "specialist", status: "active", capabilities: ["typescript", "testing"] },
  { id: "researcher", departmentId: "research", level: "specialist", status: "active", capabilities: ["market-research"] },
];

function item(overrides = {}) {
  return {
    id: "build-api",
    title: "Build the API slice",
    departmentId: "engineering",
    accountableManagerProfileId: "engineering-manager",
    assignedSpecialistProfileId: "engineer",
    requiredCapability: "typescript",
    deliverable: "A tested API implementation",
    acceptanceCriteria: ["Routes validate input", "Unauthorized access is denied"],
    evidenceRequirement: "Automated test report and reviewed diff",
    dependencies: [],
    riskLevel: "medium",
    requiresCeoApproval: false,
    ...overrides,
  };
}

function plan(workItems = [item()], overrides = {}) {
  return {
    id: "plan-1",
    goal: "Deliver a secure first product release",
    proposingManagerProfileId: "ceo-office",
    workItems,
    ...overrides,
  };
}

test("accepts a complete multi-department plan and returns dependency-safe order", () => {
  const result = validateCompanyWorkPlan(plan([
    item({ id: "research", assignedSpecialistProfileId: "researcher", departmentId: "research", requiredCapability: "market-research" }),
    item({ id: "build-api", dependencies: ["research"] }),
  ]), workforce);
  assert.equal(result.ok, true);
  if (result.ok) {
    assert.deepEqual(result.topologicalOrder, ["research", "build-api"]);
    assert.equal(result.requiresCeoApproval, false);
  }
});

test("rejects malformed or empty model output", () => {
  const result = validateCompanyWorkPlan({ id: "plan-1", workItems: [] }, workforce);
  assert.equal(result.ok, false);
  if (!result.ok) assert.ok(result.issues.some((issue) => issue.code === "invalid_plan"));
});

test("rejects an unavailable proposing manager", () => {
  const result = validateCompanyWorkPlan(plan([item()], { proposingManagerProfileId: "unknown" }), workforce);
  assert.equal(result.ok, false);
  if (!result.ok) assert.ok(result.issues.some((issue) => issue.code === "manager_not_available"));
});

test("rejects an inactive accountable manager", () => {
  const inactive = workforce.map((profile) => profile.id === "engineering-manager" ? { ...profile, status: "inactive" } : profile);
  const result = validateCompanyWorkPlan(plan(), inactive);
  assert.equal(result.ok, false);
  if (!result.ok) assert.ok(result.issues.some((issue) => issue.code === "manager_not_available_for_item"));
});

test("rejects an unavailable assigned specialist", () => {
  const result = validateCompanyWorkPlan(plan([item({ assignedSpecialistProfileId: "unknown" })]), workforce);
  assert.equal(result.ok, false);
  if (!result.ok) assert.ok(result.issues.some((issue) => issue.code === "specialist_not_available"));
});

test("rejects a specialist without the required declared capability", () => {
  const result = validateCompanyWorkPlan(plan([item({ requiredCapability: "rust" })]), workforce);
  assert.equal(result.ok, false);
  if (!result.ok) assert.ok(result.issues.some((issue) => issue.code === "specialist_capability_missing"));
});

test("requires acceptance criteria and evidence for every delegated work item", () => {
  const result = validateCompanyWorkPlan(plan([item({ acceptanceCriteria: [], evidenceRequirement: "" })]), workforce);
  assert.equal(result.ok, false);
  if (!result.ok) {
    assert.ok(result.issues.some((issue) => issue.code === "missing_acceptance_criteria"));
    assert.ok(result.issues.some((issue) => issue.code === "missing_evidence_requirement"));
  }
});

test("rejects duplicate work item IDs", () => {
  const result = validateCompanyWorkPlan(plan([item(), item({ title: "Duplicate ID" })]), workforce);
  assert.equal(result.ok, false);
  if (!result.ok) assert.ok(result.issues.some((issue) => issue.code === "duplicate_work_item"));
});

test("rejects missing and self-referential dependencies", () => {
  const missing = validateCompanyWorkPlan(plan([item({ dependencies: ["missing"] })]), workforce);
  assert.equal(missing.ok, false);
  if (!missing.ok) assert.ok(missing.issues.some((issue) => issue.code === "invalid_dependency"));

  const self = validateCompanyWorkPlan(plan([item({ dependencies: ["build-api"] })]), workforce);
  assert.equal(self.ok, false);
  if (!self.ok) assert.ok(self.issues.some((issue) => issue.code === "invalid_dependency"));
});

test("rejects dependency cycles", () => {
  const result = validateCompanyWorkPlan(plan([
    item({ id: "first", dependencies: ["second"] }),
    item({ id: "second", dependencies: ["first"] }),
  ]), workforce);
  assert.equal(result.ok, false);
  if (!result.ok) assert.ok(result.issues.some((issue) => issue.code === "dependency_cycle"));
});

test("high-risk work cannot bypass the CEO approval gate", () => {
  const result = validateCompanyWorkPlan(plan([item({ riskLevel: "high", requiresCeoApproval: false })]), workforce);
  assert.equal(result.ok, false);
  if (!result.ok) assert.ok(result.issues.some((issue) => issue.code === "approval_gate_missing"));
});

test("a valid high-risk plan explicitly reports its CEO approval requirement", () => {
  const result = validateCompanyWorkPlan(plan([item({ riskLevel: "high", requiresCeoApproval: true })]), workforce);
  assert.equal(result.ok, true);
  if (result.ok) assert.equal(result.requiresCeoApproval, true);
});

test("rejects duplicate workforce identities instead of silently selecting one", () => {
  const result = validateCompanyWorkPlan(plan(), [...workforce, workforce[0]]);
  assert.equal(result.ok, false);
  if (!result.ok) assert.ok(result.issues.some((issue) => issue.code === "duplicate_workforce_profile"));
});


test("rejects work assigned to a department with no active workforce", () => {
  const result = validateCompanyWorkPlan(plan([item({ departmentId: "finance" })]), workforce);
  assert.equal(result.ok, false);
  if (!result.ok) assert.ok(result.issues.some((issue) => issue.code === "department_not_available"));
});
