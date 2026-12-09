import test from "node:test";
import assert from "node:assert/strict";
import {
  canTransitionLocalTask, createTaskDraftsFromPlan, hasCompleteTaskContract,
  hasReportingCycle, isManagerProfile,
} from "../frontend/workspace-operations.ts";

const incomplete = { id: "t1", title: "Write report", projectId: "p1", status: "todo" };
const complete = { ...incomplete, deliverable: "Research report", acceptanceCriteria: ["Sources cited"], evidenceRequired: "Report link" };

test("task execution cannot start until deliverable, acceptance and evidence are defined", () => {
  assert.equal(hasCompleteTaskContract(incomplete), false);
  assert.deepEqual(canTransitionLocalTask(incomplete, "in_progress"), {
    allowed: false,
    reason: "This task cannot start until its deliverable, acceptance criteria and evidence requirement are complete.",
  });
  assert.equal(canTransitionLocalTask(complete, "in_progress").allowed, true);
});

test("local task workflow never claims review or completion without evidence and independent review", () => {
  assert.equal(canTransitionLocalTask(complete, "review").allowed, false);
  assert.equal(canTransitionLocalTask(complete, "done").allowed, false);
  assert.equal(canTransitionLocalTask({ ...complete, status: "done" }, "todo").allowed, false);
  assert.equal(canTransitionLocalTask(complete, "blocked").allowed, true);
});

test("reporting lines detect direct and indirect cycles and manager eligibility is role-based", () => {
  const people = [
    { id: "ceo", name: "Founder", roleLevel: "executive" },
    { id: "m1", name: "Manager", roleLevel: "manager", reportsTo: "ceo" },
    { id: "s1", name: "Specialist", roleLevel: "specialist", reportsTo: "m1" },
  ];
  assert.equal(isManagerProfile(people[0]), true);
  assert.equal(isManagerProfile(people[2]), false);
  assert.equal(hasReportingCycle({ ...people[1], reportsTo: "s1" }, people), true);
  assert.equal(hasReportingCycle({ ...people[2], reportsTo: "ceo" }, people), false);
});

test("approved planning briefs produce unassigned task drafts that still need a task contract", () => {
  let id = 0;
  const plan = { id: "plan1", instruction: "Prepare the first release", projectId: "p1", managerId: "m1", proposedTasks: ["Build onboarding", "Review security"] };
  const manager = { id: "m1", name: "CTO", department: "Technology", roleLevel: "manager" };
  const drafts = createTaskDraftsFromPlan(plan, manager, () => "task-" + (++id), () => "2026-12-04T12:00:00.000Z");
  assert.equal(drafts.length, 2);
  assert.equal(drafts[0].assignee, "");
  assert.equal(drafts[0].accountableManagerProfileId, "m1");
  assert.equal(drafts[0].executionReadiness, "needs_contract");
  assert.equal(drafts[0].status, "todo");
  assert.equal(hasCompleteTaskContract(drafts[0]), false);
});
