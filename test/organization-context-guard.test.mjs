import test from "node:test";
import assert from "node:assert/strict";
import Fastify from "fastify";
import { createOrganizationContextGuard } from "../src/interfaces/http/organization-context-guard.ts";

const principal = {
  principalId: "11000000-0000-4000-8000-000000000001",
  kind: "human",
  status: "active",
};
const organizationId = "10000000-0000-4000-8000-000000000001";
const membership = {
  principalId: principal.principalId,
  organizationId,
  status: "active",
};

function setup(overrides = {}) {
  const app = Fastify({ logger: false });
  const dependencies = {
    authentication: {
      async verifyCredential(credential) {
        assert.equal(credential.value, "valid-test-token");
        return principal;
      },
    },
    memberships: {
      async findForPrincipalInOrganization(principalId, requestedOrganizationId) {
        assert.equal(principalId, principal.principalId);
        if (overrides.lookupError) throw new Error("database unavailable");
        if (overrides.ambiguous) return [membership, membership];
        if (overrides.missing || requestedOrganizationId !== organizationId) return [];
        return [membership];
      },
    },
    ...overrides.dependencies,
  };
  const guard = createOrganizationContextGuard(app, dependencies);
  app.get("/protected", { preHandler: guard }, async (request) => ({
    context: request.organizationContext,
  }));
  app.get("/public", async () => ({ status: "ok" }));
  return app;
}

test("protected route receives only the verified principal and current membership context", async () => {
  const app = setup();
  const response = await app.inject({
    method: "GET",
    url: "/protected",
    headers: {
      authorization: "Bearer valid-test-token",
      "x-organization-id": organizationId,
    },
  });
  assert.equal(response.statusCode, 200);
  assert.deepEqual(response.json().context, {
    principalId: principal.principalId,
    principalKind: "human",
    organizationId,
  });
  await app.close();
});

test("request body or unrelated headers cannot supply the principal identity", async () => {
  const app = setup();
  const response = await app.inject({
    method: "GET",
    url: "/protected",
    headers: {
      "x-principal-id": "attacker-controlled-principal",
      "x-organization-id": organizationId,
    },
  });
  assert.equal(response.statusCode, 401);
  assert.equal(response.json().error.code, "AUTHENTICATION_REQUIRED");
  await app.close();
});

test("organization selector is required before identity lookup", async () => {
  const app = setup();
  const response = await app.inject({
    method: "GET",
    url: "/protected",
    headers: { authorization: "Bearer valid-test-token" },
  });
  assert.equal(response.statusCode, 400);
  assert.equal(response.json().error.code, "ORGANIZATION_REQUIRED");
  await app.close();
});

test("missing membership is forbidden", async () => {
  const app = setup({ missing: true });
  const response = await app.inject({
    method: "GET",
    url: "/protected",
    headers: {
      authorization: "Bearer valid-test-token",
      "x-organization-id": organizationId,
    },
  });
  assert.equal(response.statusCode, 403);
  assert.equal(response.json().error.code, "FORBIDDEN");
  await app.close();
});

test("ambiguous membership fails closed as an integrity error", async () => {
  const app = setup({ ambiguous: true });
  const response = await app.inject({
    method: "GET",
    url: "/protected",
    headers: {
      authorization: "Bearer valid-test-token",
      "x-organization-id": organizationId,
    },
  });
  assert.equal(response.statusCode, 500);
  assert.equal(response.json().error.code, "IDENTITY_DATA_INTEGRITY_ERROR");
  await app.close();
});

test("identity store outage is not misreported as unauthenticated", async () => {
  const app = setup({ lookupError: true });
  const response = await app.inject({
    method: "GET",
    url: "/protected",
    headers: {
      authorization: "Bearer valid-test-token",
      "x-organization-id": organizationId,
    },
  });
  assert.equal(response.statusCode, 503);
  assert.equal(response.json().error.code, "IDENTITY_LOOKUP_UNAVAILABLE");
  await app.close();
});

test("routes without the guard remain public", async () => {
  const app = setup();
  const response = await app.inject({ method: "GET", url: "/public" });
  assert.equal(response.statusCode, 200);
  assert.deepEqual(response.json(), { status: "ok" });
  await app.close();
});
