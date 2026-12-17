import test from "node:test";
import assert from "node:assert/strict";
import { buildApiApp } from "../src/interfaces/http/app.ts";

const FOUNDER_CONTEXT = {
  principalId: "8b1db0ed-44fe-4a45-ad1e-284a43e1305c",
  principalKind: "human",
  organizationId: "e3219384-261a-4619-8e17-fb4ae7c7676b",
};

function makeApp() {
  const personalPlanner = {
    async read(context) {
      assert.deepEqual(context, FOUNDER_CONTEXT);
      return { ok: true, document: { items: [], version: 0, updatedAt: null } };
    },
    async replace(context, expectedVersion, items) {
      assert.deepEqual(context, FOUNDER_CONTEXT);
      return {
        ok: true,
        document: {
          items,
          version: expectedVersion + 1,
          updatedAt: "2026-12-09T08:00:00.000Z",
        },
      };
    },
  };
  return buildApiApp({
    checkReadiness: async () => true,
    founderContext: FOUNDER_CONTEXT,
    personalPlanner,
  });
}

test("private Founder context is server-derived without an app login or browser credential", async () => {
  const app = makeApp();
  try {
    const response = await app.inject({ method: "GET", url: "/api/v1/identity/context" });
    assert.equal(response.statusCode, 200);
    assert.deepEqual(response.json(), FOUNDER_CONTEXT);

    const planner = await app.inject({ method: "GET", url: "/api/v1/personal-planner" });
    assert.equal(planner.statusCode, 200);
    assert.equal(planner.json().document.version, 0);

    const loginPage = await app.inject({ method: "GET", url: "/login" });
    assert.equal(loginPage.statusCode, 404);

    const sessionEndpoint = await app.inject({ method: "GET", url: "/api/v1/auth/session" });
    assert.equal(sessionEndpoint.statusCode, 404);
  } finally {
    await app.close();
  }
});

test("Founder Planner writes require a same-origin request and preserve version checks", async () => {
  const app = makeApp();
  try {
    const denied = await app.inject({
      method: "PUT",
      url: "/api/v1/personal-planner",
      headers: {
        origin: "https://attacker.example",
        host: "127.0.0.1:4317",
        "content-type": "application/json",
      },
      payload: { expectedVersion: 0, items: [] },
    });
    assert.equal(denied.statusCode, 403);
    assert.equal(denied.json().error.code, "CROSS_ORIGIN_REQUEST_REJECTED");

    const saved = await app.inject({
      method: "PUT",
      url: "/api/v1/personal-planner",
      headers: {
        origin: "http://127.0.0.1:4317",
        host: "127.0.0.1:4317",
        "content-type": "application/json",
      },
      payload: { expectedVersion: 0, items: [] },
    });
    assert.equal(saved.statusCode, 200);
    assert.equal(saved.json().document.version, 1);
  } finally {
    await app.close();
  }
});

test("browser-supplied workspace selectors and identity headers are not needed", async () => {
  const app = makeApp();
  try {
    const response = await app.inject({
      method: "GET",
      url: "/api/v1/identity/context",
      headers: {
        authorization: "Bearer attacker-supplied",
        "x-organization-id": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
      },
    });
    assert.equal(response.statusCode, 200);
    assert.deepEqual(response.json(), FOUNDER_CONTEXT);
  } finally {
    await app.close();
  }
});
