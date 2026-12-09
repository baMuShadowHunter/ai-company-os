import test from "node:test";
import assert from "node:assert/strict";
import { buildApiApp } from "../src/interfaces/http/app.ts";

const TOKEN = "a".repeat(43);
const CONTEXT = {
  principalId: "8b1db0ed-44fe-4a45-ad1e-284a43e1305c",
  principalKind: "human",
  organizationId: "e3219384-261a-4619-8e17-fb4ae7c7676b",
};

function makeSessions() {
  const active = new Set();
  return {
    active,
    async signIn(email, password) {
      if (email !== "founder@example.com" || password !== "correct-password") return null;
      active.add(TOKEN);
      return { token: TOKEN, expiresAt: "2026-12-16T00:00:00.000Z" };
    },
    async isSessionActive(token) { return active.has(token); },
    async signOut(token) { active.delete(token); },
  };
}

function makeApp({ secureCookies = false, sessions = makeSessions() } = {}) {
  const personalPlanner = {
    async read(context) {
      assert.equal(context.principalId, CONTEXT.principalId);
      assert.equal(context.organizationId, CONTEXT.organizationId);
      return { ok: true, document: { items: [], version: 0, updatedAt: null } };
    },
    async replace(context, expectedVersion, items) {
      assert.equal(context.principalId, CONTEXT.principalId);
      return { ok: true, document: { items, version: expectedVersion + 1, updatedAt: "2026-12-09T00:00:00.000Z" } };
    },
  };
  const app = buildApiApp({
    checkReadiness: async () => true,
    personalPlanner,
    ownerAuthentication: {
      sessions,
      context: CONTEXT,
      cookieName: secureCookies ? "__Host-company_os_session" : "company_os_session",
      secureCookies,
      sessionTtlSeconds: 7 * 24 * 60 * 60,
    },
  });
  return { app, sessions };
}

test("owner pages and APIs require the server-managed cookie session", async () => {
  const { app } = makeApp();
  try {
    const page = await app.inject({ method: "GET", url: "/app/" });
    assert.equal(page.statusCode, 302);
    assert.match(page.headers.location, /^\/login\?/);
    const api = await app.inject({ method: "GET", url: "/api/v1/personal-planner" });
    assert.equal(api.statusCode, 401);
    const session = await app.inject({ method: "GET", url: "/api/v1/auth/session" });
    assert.equal(session.statusCode, 401);
  } finally {
    await app.close();
  }
});

test("owner can sign in and use Planner APIs without bearer or organization headers", async () => {
  const { app } = makeApp();
  try {
    const login = await app.inject({
      method: "POST",
      url: "/api/v1/auth/login",
      headers: { origin: "http://localhost", host: "localhost", "content-type": "application/json" },
      payload: { email: "founder@example.com", password: "correct-password" },
    });
    assert.equal(login.statusCode, 200);
    assert.equal(login.json().authenticated, true);
    assert.match(login.headers["set-cookie"], /HttpOnly/);
    assert.match(login.headers["set-cookie"], /SameSite=Strict/);
    assert.doesNotMatch(login.headers["set-cookie"], /Domain=/);
    const cookie = login.headers["set-cookie"].split(";")[0];

    const session = await app.inject({ method: "GET", url: "/api/v1/auth/session", headers: { cookie } });
    assert.equal(session.statusCode, 200);
    assert.equal(session.json().actor.principalId, CONTEXT.principalId);

    const planner = await app.inject({ method: "GET", url: "/api/v1/personal-planner", headers: { cookie } });
    assert.equal(planner.statusCode, 200);
    assert.equal(planner.json().document.version, 0);

    const saved = await app.inject({
      method: "PUT",
      url: "/api/v1/personal-planner",
      headers: { cookie, origin: "http://localhost", host: "localhost", "content-type": "application/json" },
      payload: { expectedVersion: 0, items: [] },
    });
    assert.equal(saved.statusCode, 200);
    assert.equal(saved.json().document.version, 1);

    const legacyMembershipRoute = await app.inject({ method: "GET", url: "/api/v1/identity/organizations", headers: { cookie } });
    assert.equal(legacyMembershipRoute.statusCode, 404);
  } finally {
    await app.close();
  }
});

test("cookie-authenticated writes reject cross-origin requests and sign-out revokes sessions", async () => {
  const { app, sessions } = makeApp();
  try {
    sessions.active.add(TOKEN);
    const cookie = "company_os_session=" + TOKEN;
    const denied = await app.inject({
      method: "PUT",
      url: "/api/v1/personal-planner",
      headers: { cookie, origin: "https://attacker.example", host: "localhost", "content-type": "application/json" },
      payload: { expectedVersion: 0, items: [] },
    });
    assert.equal(denied.statusCode, 403);

    const logout = await app.inject({
      method: "POST",
      url: "/api/v1/auth/logout",
      headers: { cookie, origin: "http://localhost", host: "localhost" },
    });
    assert.equal(logout.statusCode, 200);
    assert.equal(sessions.active.has(TOKEN), false);
    assert.match(logout.headers["set-cookie"], /Max-Age=0/);

    const afterLogout = await app.inject({ method: "GET", url: "/api/v1/personal-planner", headers: { cookie } });
    assert.equal(afterLogout.statusCode, 401);
  } finally {
    await app.close();
  }
});

test("secure deployments set the __Host cookie with Secure", async () => {
  const { app } = makeApp({ secureCookies: true });
  try {
    const login = await app.inject({
      method: "POST",
      url: "/api/v1/auth/login",
      headers: { origin: "https://company.example", host: "company.example", "content-type": "application/json" },
      payload: { email: "founder@example.com", password: "correct-password" },
    });
    assert.equal(login.statusCode, 200);
    assert.match(login.headers["set-cookie"], /^__Host-company_os_session=/);
    assert.match(login.headers["set-cookie"], /Secure/);
    assert.match(login.headers["set-cookie"], /Path=\//);
  } finally {
    await app.close();
  }
});
