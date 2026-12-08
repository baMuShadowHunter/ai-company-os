import test from "node:test";
import assert from "node:assert/strict";
import { PersonalPlannerService } from "../src/application/personal-planner/personal-planner-service.ts";

const context = {
  principalId: "11000000-0000-4000-8000-000000000001",
  principalKind: "human",
  organizationId: "10000000-0000-4000-8000-000000000001",
};
const validLegacyItem = {
  id: "planner-legacy-id",
  title: "Review the daily plan",
  kind: "task",
  date: "2026-12-08",
  startTime: "09:00",
  endTime: "09:30",
  details: "Preserve this browser entry when cloud sync is enabled.",
  status: "open",
};

function setup({ allowed = true, currentVersion = 0, saved = null } = {}) {
  const calls = [];
  const document = { items: saved ?? [], version: currentVersion, updatedAt: currentVersion ? "2026-12-08T10:00:00.000Z" : null };
  const repository = {
    async get(organizationId, principalId) {
      calls.push({ operation: "get", organizationId, principalId });
      return document;
    },
    async replace(organizationId, principalId, expectedVersion, items) {
      calls.push({ operation: "replace", organizationId, principalId, expectedVersion, items });
      if (expectedVersion !== document.version) return null;
      document.items = items;
      document.version += 1;
      document.updatedAt = "2026-12-08T10:01:00.000Z";
      return { ...document };
    },
  };
  const authorization = {
    async isAllowed(input) {
      calls.push({ operation: "authorize", ...input });
      return allowed;
    },
  };
  return { service: new PersonalPlannerService({ authorization, repository }), calls, document };
}

test("saves legacy Planner IDs and missing legacy timestamps without inventing them", async () => {
  const { service, calls } = setup();
  const result = await service.replace(context, 0, [validLegacyItem]);
  assert.equal(result.ok, true);
  assert.equal(result.document.version, 1);
  assert.equal(result.document.items[0].id, "planner-legacy-id");
  assert.equal(result.document.items[0].priority, "medium");
  assert.equal("createdAt" in result.document.items[0], false);
  assert.equal("updatedAt" in result.document.items[0], false);
  assert.equal(calls.find((call) => call.operation === "replace").organizationId, context.organizationId);
  assert.equal(calls.find((call) => call.operation === "replace").principalId, context.principalId);
});

test("rejects impossible dates, reversed time ranges and duplicate IDs before persistence", async () => {
  const { service, calls } = setup();
  const impossible = { ...validLegacyItem, date: "2026-02-30" };
  const reversed = { ...validLegacyItem, startTime: "10:00", endTime: "09:00" };
  const duplicate = [{ ...validLegacyItem }, { ...validLegacyItem }];
  for (const items of [[impossible], [reversed], duplicate]) {
    const result = await service.replace(context, 0, items);
    assert.equal(result.ok, false);
    assert.equal(result.code, "invalid_input");
  }
  assert.equal(calls.some((call) => call.operation === "replace"), false);
});

test("rejects oversized collections and malformed optional timestamps", async () => {
  const { service, calls } = setup();
  const tooMany = Array.from({ length: 2001 }, (_, index) => ({ ...validLegacyItem, id: "id-" + index }));
  const malformedTimestamp = [{ ...validLegacyItem, createdAt: "not-a-date" }];
  assert.equal((await service.replace(context, 0, tooMany)).code, "invalid_input");
  assert.equal((await service.replace(context, 0, malformedTimestamp)).code, "invalid_input");
  assert.equal(calls.some((call) => call.operation === "replace"), false);
});

test("a stale device cannot overwrite a newer document and receives the latest version", async () => {
  const { service, calls } = setup({ currentVersion: 5, saved: [validLegacyItem] });
  const result = await service.replace(context, 4, [{ ...validLegacyItem, title: "Stale change" }]);
  assert.equal(result.ok, false);
  assert.equal(result.code, "version_conflict");
  assert.equal(result.currentVersion, 5);
  assert.equal(calls.some((call) => call.operation === "replace"), true);
});

test("personal Planner access is denied when the organization role lacks permission", async () => {
  const { service, calls } = setup({ allowed: false });
  const result = await service.replace(context, 0, [validLegacyItem]);
  assert.equal(result.ok, false);
  assert.equal(result.code, "forbidden");
  assert.equal(calls.some((call) => call.operation === "replace"), false);
});
