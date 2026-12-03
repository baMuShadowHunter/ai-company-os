import test from "node:test";
import assert from "node:assert/strict";
import { buildApiApp } from "../src/interfaces/http/app.ts";

test("liveness is independent of downstream readiness", async () => {
  const app = buildApiApp({
    async checkReadiness() {
      throw new Error("database credentials must never be exposed");
    },
  });

  try {
    const response = await app.inject({ method: "GET", url: "/health/live" });
    assert.equal(response.statusCode, 200);
    assert.deepEqual(response.json(), { status: "ok" });
  } finally {
    await app.close();
  }
});

test("readiness returns ready when required dependencies are available", async () => {
  const app = buildApiApp({ async checkReadiness() { return true; } });

  try {
    const response = await app.inject({ method: "GET", url: "/health/ready" });
    assert.equal(response.statusCode, 200);
    assert.deepEqual(response.json(), { status: "ready" });
  } finally {
    await app.close();
  }
});

test("readiness returns a sanitized 503 when a dependency is unavailable", async () => {
  const app = buildApiApp({ async checkReadiness() { return false; } });

  try {
    const response = await app.inject({ method: "GET", url: "/health/ready" });
    assert.equal(response.statusCode, 503);
    assert.deepEqual(response.json(), { status: "not_ready" });
  } finally {
    await app.close();
  }
});

test("readiness hides dependency exceptions", async () => {
  const app = buildApiApp({
    async checkReadiness() {
      throw new Error("postgres://private-user:secret@database/private");
    },
  });

  try {
    const response = await app.inject({ method: "GET", url: "/health/ready" });
    assert.equal(response.statusCode, 503);
    assert.equal(response.body.includes("private-user"), false);
    assert.equal(response.body.includes("secret"), false);
  } finally {
    await app.close();
  }
});

test("Fastify validates request schemas and maps validation errors safely", async () => {
  const app = buildApiApp({ async checkReadiness() { return true; } });
  app.post(
    "/_test/validated-echo",
    {
      schema: {
        body: {
          type: "object",
          additionalProperties: false,
          required: ["message"],
          properties: { message: { type: "string", minLength: 1 } },
        },
      },
    },
    async (request) => request.body,
  );

  try {
    const valid = await app.inject({
      method: "POST",
      url: "/_test/validated-echo",
      payload: { message: "hello" },
    });
    assert.equal(valid.statusCode, 200);
    assert.deepEqual(valid.json(), { message: "hello" });

    const invalid = await app.inject({
      method: "POST",
      url: "/_test/validated-echo",
      payload: { unexpected: "field" },
    });
    assert.equal(invalid.statusCode, 400);
    const body = invalid.json();
    assert.equal(body.error.code, "VALIDATION_ERROR");
    assert.equal(body.error.message, "Request validation failed.");
    assert.equal(typeof body.error.requestId, "string");
    assert.equal(invalid.body.includes("unexpected"), false);
  } finally {
    await app.close();
  }
});

test("unknown routes use a stable sanitized error envelope", async () => {
  const app = buildApiApp({ async checkReadiness() { return true; } });

  try {
    const response = await app.inject({ method: "GET", url: "/not-a-route" });
    assert.equal(response.statusCode, 404);
    const body = response.json();
    assert.equal(body.error.code, "NOT_FOUND");
    assert.equal(typeof body.error.requestId, "string");
  } finally {
    await app.close();
  }
});

test("app factory requires an explicit readiness dependency", () => {
  assert.throws(() => buildApiApp(undefined), TypeError);
});
