import test from "node:test";
import assert from "node:assert/strict";
import { resolveOrganizationContext } from "../src/application/identity/organization-context.ts";

const validIdentity = {
  verification: "server_verified",
  principal: {
    principalId: "principal-human-1",
    kind: "human",
    status: "active",
  },
  memberships: [
    {
      principalId: "principal-human-1",
      organizationId: "org-1",
      status: "active",
    },
    {
      principalId: "principal-human-1",
      organizationId: "org-2",
      status: "revoked",
    },
  ],
};

test("resolves only an active organization membership", () => {
  assert.deepEqual(
    resolveOrganizationContext(validIdentity, "org-1"),
    {
      ok: true,
      context: {
        principalId: "principal-human-1",
        principalKind: "human",
        organizationId: "org-1",
      },
    },
  );
});

test("does not treat the requested organization ID as authority", () => {
  assert.deepEqual(
    resolveOrganizationContext(validIdentity, "org-2"),
    { ok: false, code: "membership_missing" },
  );
});

test("rejects identities that were not verified by a trusted adapter", () => {
  assert.deepEqual(
    resolveOrganizationContext(
      { ...validIdentity, verification: "browser_claim" },
      "org-1",
    ),
    { ok: false, code: "identity_not_verified" },
  );
});

test("rejects inactive principals even when a membership is active", () => {
  assert.deepEqual(
    resolveOrganizationContext(
      {
        ...validIdentity,
        principal: { ...validIdentity.principal, status: "suspended" },
      },
      "org-1",
    ),
    { ok: false, code: "principal_inactive" },
  );
});

test("rejects memberships belonging to a different principal", () => {
  assert.deepEqual(
    resolveOrganizationContext(
      {
        ...validIdentity,
        memberships: [
          {
            principalId: "another-principal",
            organizationId: "org-1",
            status: "active",
          },
        ],
      },
      "org-1",
    ),
    { ok: false, code: "membership_missing" },
  );
});

test("fails closed when duplicate active memberships make identity ambiguous", () => {
  assert.deepEqual(
    resolveOrganizationContext(
      {
        ...validIdentity,
        memberships: [
          ...validIdentity.memberships,
          {
            principalId: "principal-human-1",
            organizationId: "org-1",
            status: "active",
          },
        ],
      },
      "org-1",
    ),
    { ok: false, code: "membership_ambiguous" },
  );
});

test("rejects an empty organization selector", () => {
  assert.deepEqual(
    resolveOrganizationContext(validIdentity, " "),
    { ok: false, code: "invalid_organization" },
  );
});
