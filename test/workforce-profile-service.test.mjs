import test from "node:test";
import assert from "node:assert/strict";
import { WorkforceProfileService } from "../src/application/workforce/workforce-profile-service.ts";

const context = { principalId: "ceo-1", principalKind: "human", organizationId: "org-1" };
const now = "2026-12-04T10:00:00.000Z";
const charter = {
  mission: "Lead engineering delivery.",
  expertise: "Software engineering.",
  competencyLimits: "No production deploy without approval.",
  deliverables: "Reviewed implementation.",
  qualityStandards: "Tests and type-check pass.",
  decisionRights: "Choose implementation within task scope.",
  successMeasures: "Accepted work with evidence.",
  capabilities: ["typescript"],
};
const manager = {
  id: "manager-1", organizationId: "org-1", name: "CTO", title: "CTO",
  departmentId: "technology", kind: "ai", roleLevel: "manager",
  reportsToProfileId: null, principalId: "agent-cto", principalKind: "agent",
  status: "active", charter, charterVersion: 1, version: 2,
  createdAt: now, updatedAt: now,
};
const existing = {
  id: "profile-1", organizationId: "org-1", name: "Engineer", title: "Engineer",
  departmentId: "technology", kind: "ai", roleLevel: "specialist",
  reportsToProfileId: null, principalId: null, principalKind: null,
  status: "planned", charter, charterVersion: 1, version: 0,
  createdAt: now, updatedAt: now,
};

function setup(options = {}) {
  const calls = { auth: [], create: [], find: [], list: [], update: [], principal: [] };
  const store = new Map([[manager.id, manager], [existing.id, existing]]);
  const service = new WorkforceProfileService({
    authorization: {
      async isAllowed(input) { calls.auth.push(input); return options.allowed ?? true; },
    },
    profiles: {
      async create(profile, actorPrincipalId) { calls.create.push({ profile, actorPrincipalId }); store.set(profile.id, profile); return profile; },
      async findById(orgId, id) { calls.find.push({ orgId, id }); const value = store.get(id); return value?.organizationId === orgId ? value : null; },
      async list(orgId) { calls.list.push(orgId); return [...store.values()].filter((value) => value.organizationId === orgId); },
      async update(profile, expectedVersion, actorPrincipalId) {
        calls.update.push({ profile, expectedVersion, actorPrincipalId });
        const current = store.get(profile.id);
        if (!current || current.version !== expectedVersion) return null;
        store.set(profile.id, profile);
        return profile;
      },
    },
    principals: {
      async findById(orgId, principalId) {
        calls.principal.push({ orgId, principalId });
        if (options.principal === null) return null;
        return options.principal ?? { principalId, kind: "agent", status: "active" };
      },
    },
    ids: { next: () => "new-profile" },
    clock: { now: () => now },
  });
  return { service, calls, store };
}

function createCommand(overrides = {}) {
  return {
    name: "New Engineer", title: "Software Engineer", departmentId: "technology",
    kind: "ai", roleLevel: "specialist", reportsToProfileId: "manager-1",
    charter, ...overrides,
  };
}

test("create derives organization and ID from trusted context and validates manager", async () => {
  const { service, calls } = setup();
  const result = await service.create(context, createCommand());
  assert.equal(result.ok, true);
  if (result.ok) {
    assert.equal(result.profile.organizationId, context.organizationId);
    assert.equal(result.profile.id, "new-profile");
    assert.equal(result.profile.status, "planned");
  }
  assert.deepEqual(calls.auth[0], {
    actorPrincipalId: context.principalId,
    organizationId: context.organizationId,
    permission: "agent.profile.configure",
  });
  assert.equal(calls.create.length, 1);
  assert.equal(calls.create[0].actorPrincipalId, context.principalId);
});

test("create denies before directory reads or persistence", async () => {
  const { service, calls } = setup({ allowed: false });
  const result = await service.create(context, createCommand());
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.code, "forbidden");
  assert.equal(calls.list.length, 0);
  assert.equal(calls.create.length, 0);
});

test("create rejects an unavailable or non-manager reporting target", async () => {
  const { service, calls } = setup();
  const result = await service.create(context, createCommand({ reportsToProfileId: "missing" }));
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.code, "manager_not_available");
  assert.equal(calls.create.length, 0);
});

test("get authorizes the exact workforce profile before reading", async () => {
  const { service, calls } = setup();
  const result = await service.get(context, existing.id);
  assert.equal(result.ok, true);
  assert.deepEqual(calls.auth[0], {
    actorPrincipalId: context.principalId,
    organizationId: context.organizationId,
    permission: "workforce.read",
    resourceId: existing.id,
  });
});

test("get denies before repository access", async () => {
  const { service, calls } = setup({ allowed: false });
  const result = await service.get(context, existing.id);
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.code, "forbidden");
  assert.equal(calls.find.length, 0);
});

test("principal assignment requires an active canonical principal of matching kind", async () => {
  const { service, calls } = setup();
  const result = await service.transition(context, existing.id, {
    type: "assign_principal", principalId: "agent-new", principalKind: "agent",
  }, 0);
  assert.equal(result.ok, true);
  if (result.ok) assert.equal(result.profile.principalId, "agent-new");
  assert.equal(calls.principal.length, 1);
  assert.equal(calls.update.length, 1);
  assert.equal(calls.update[0].actorPrincipalId, context.principalId);
});

test("inactive principal cannot be assigned", async () => {
  const { service, calls } = setup({ principal: { principalId: "agent-new", kind: "agent", status: "suspended" } });
  const result = await service.transition(context, existing.id, {
    type: "assign_principal", principalId: "agent-new", principalKind: "agent",
  }, 0);
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.code, "principal_not_active");
  assert.equal(calls.update.length, 0);
});

test("wrong principal kind is rejected before domain mutation", async () => {
  const { service, calls } = setup({ principal: { principalId: "human-new", kind: "human", status: "active" } });
  const result = await service.transition(context, existing.id, {
    type: "assign_principal", principalId: "human-new", principalKind: "human",
  }, 0);
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.code, "principal_kind_mismatch");
  assert.equal(calls.update.length, 0);
});

test("reporting line cannot point to a specialist or inactive manager", async () => {
  const { service, calls, store } = setup();
  store.set("specialist-2", { ...existing, id: "specialist-2", name: "Another Specialist" });
  const result = await service.transition(context, existing.id, {
    type: "set_reporting_line", reportsToProfileId: "specialist-2",
  }, 0);
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.code, "manager_not_available");
  assert.equal(calls.update.length, 0);
});

test("transition checks exact-resource read permission before loading the profile", async () => {
  const { service, calls } = setup({ allowed: false });
  const result = await service.transition(context, existing.id, {
    type: "suspend", reason: "Pause",
  }, 0);
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.code, "forbidden");
  assert.equal(calls.find.length, 0);
  assert.equal(calls.update.length, 0);
});

test("reporting line cycle is rejected", async () => {
  const { service, calls, store } = setup();
  const managerWithReports = { ...manager, reportsToProfileId: existing.id };
  store.set(manager.id, managerWithReports);
  const result = await service.transition(context, existing.id, {
    type: "set_reporting_line", reportsToProfileId: manager.id,
  }, 0);
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.code, "reporting_cycle");
  assert.equal(calls.update.length, 0);
});

test("activation is persisted only after the principal and complete charter are present", async () => {
  const { service, calls, store } = setup();
  const assigned = { ...existing, principalId: "agent-engineer", principalKind: "agent", version: 1 };
  store.set(existing.id, assigned);
  const result = await service.transition(context, existing.id, { type: "activate" }, 1);
  assert.equal(result.ok, true);
  if (result.ok) assert.equal(result.profile.status, "active");
  assert.equal(calls.update.length, 1);
});

test("database compare-and-swap miss is returned as version conflict", async () => {
  const { service, calls } = setup();
  const result = await service.transition(context, existing.id, { type: "activate" }, 9);
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.code, "version_conflict");
  assert.equal(calls.update.length, 0);
});
