import test from "node:test";
import assert from "node:assert/strict";
import {
  resolveCredentialOrganizationContext,
  type IdentityAuthenticationPort,
  type OrganizationMembershipReader,
} from "../src/application/identity/organization-context-service.ts";

const principal = {
  principalId: "principal-human-1",
  kind: "human" as const,
  status: "active" as const,
};

const memberships = [
  {
    principalId: "principal-human-1",
    organizationId: "org-1",
    status: "active" as const,
  },
  {
    principalId: "principal-human-1",
    organizationId: "org-2",
    status: "revoked" as const,
  },
];

function dependencies(
  authenticatedPrincipal = principal,
  currentMemberships = memberships,
) {
  const authentication: IdentityAuthenticationPort = {
    async verifyCredential(credential) {
      assert.equal(credential.value, "opaque-test-credential");
      return authenticatedPrincipal;
    },
  };
  const membershipReader: OrganizationMembershipReader = {
    async findByPrincipalId(principalId) {
      assert.equal(principalId, principal.principalId);
      return currentMemberships;
    },
  };
  return { authentication, memberships: membershipReader };
}

test("verifies credential before resolving current organization membership", async () => {
  assert.deepEqual(
    await resolveCredentialOrganizationContext(
      { mechanism: "bearer", value: "opaque-test-credential" },
      "org-1",
      dependencies(),
    ),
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

test("rejects a missing credential without querying membership", async () => {
  let membershipLookups = 0;
  const deps = dependencies();
  const membershipReader: OrganizationMembershipReader = {
    async findByPrincipalId() {
      membershipLookups += 1;
      return memberships;
    },
  };

  assert.deepEqual(
    await resolveCredentialOrganizationContext(
      null,
      "org-1",
      { ...deps, memberships: membershipReader },
    ),
    { ok: false, code: "authentication_required" },
  );
  assert.equal(membershipLookups, 0);
});

test("rejects credentials that the trusted verifier cannot authenticate", async () => {
  const deps = dependencies();
  const authentication: IdentityAuthenticationPort = {
    async verifyCredential() {
      return null;
    },
  };

  assert.deepEqual(
    await resolveCredentialOrganizationContext(
      { mechanism: "session", value: "opaque-test-credential" },
      "org-1",
      { ...deps, authentication },
    ),
    { ok: false, code: "authentication_required" },
  );
});

test("does not query memberships for an inactive principal", async () => {
  let membershipLookups = 0;
  const deps = dependencies({ ...principal, status: "suspended" });
  const membershipReader: OrganizationMembershipReader = {
    async findByPrincipalId() {
      membershipLookups += 1;
      return memberships;
    },
  };

  assert.deepEqual(
    await resolveCredentialOrganizationContext(
      { mechanism: "bearer", value: "opaque-test-credential" },
      "org-1",
      { ...deps, memberships: membershipReader },
    ),
    { ok: false, code: "principal_inactive" },
  );
  assert.equal(membershipLookups, 0);
});

test("does not treat a requested organization as membership authority", async () => {
  assert.deepEqual(
    await resolveCredentialOrganizationContext(
      { mechanism: "bearer", value: "opaque-test-credential" },
      "org-2",
      dependencies(),
    ),
    { ok: false, code: "membership_missing" },
  );
});

test("propagates membership infrastructure failures instead of failing open", async () => {
  const deps = dependencies();
  const membershipReader: OrganizationMembershipReader = {
    async findByPrincipalId() {
      throw new Error("database unavailable");
    },
  };

  await assert.rejects(
    resolveCredentialOrganizationContext(
      { mechanism: "bearer", value: "opaque-test-credential" },
      "org-1",
      { ...deps, memberships: membershipReader },
    ),
    /database unavailable/,
  );
});
