import test from "node:test";
import assert from "node:assert/strict";
import { OwnerSessionService } from "../src/application/identity/owner-session-service.ts";

const TOKEN = "A".repeat(43);
function fixture(overrides = {}) {
  const records = new Map();
  const revoked = new Set();
  let time = new Date("2026-12-09T00:00:00.000Z");
  const store = {
    async create(record) { records.set(record.tokenHash, record); },
    async isActive(hash, now) { const row=records.get(hash); return !!row && !revoked.has(hash) && row.expiresAt > now; },
    async revoke(hash) { revoked.add(hash); },
    async pruneExpired() {},
  };
  const service = new OwnerSessionService({
    ownerEmail: "founder@example.com",
    passwordHash: "encoded-test-hash-value-long-enough-for-the-session-service-test",
    sessionStore: store,
    passwordVerifier: { async verify(value) { return value === "correct horse battery staple"; } },
    now: () => time,
    createToken: () => TOKEN,
    ...overrides,
  });
  return { service, records, revoked, setTime(value) { time = new Date(value); } };
}

test("only the configured owner email can create a session", async () => {
  const { service, records } = fixture();
  assert.equal(await service.signIn("other@example.com", "correct horse battery staple"), null);
  assert.equal(records.size, 0);
  assert.equal(await service.signIn("founder@example.com", "wrong password"), null);
  assert.equal(records.size, 0);
  const result = await service.signIn(" FOUNDER@example.com ", "correct horse battery staple");
  assert.equal(result.token, TOKEN);
  assert.equal(result.expiresAt, "2026-12-16T00:00:00.000Z");
  assert.equal(records.size, 1);
  assert.notEqual([...records.keys()][0], TOKEN);
  assert.match([...records.keys()][0], /^[0-9a-f]{64}$/);
});

test("sessions expire and can be revoked independently", async () => {
  const { service, revoked, setTime } = fixture();
  await service.signIn("founder@example.com", "correct horse battery staple");
  assert.equal(await service.isSessionActive(TOKEN), true);
  await service.signOut(TOKEN);
  assert.equal(revoked.size, 1);
  assert.equal(await service.isSessionActive(TOKEN), false);

  const second = fixture();
  await second.service.signIn("founder@example.com", "correct horse battery staple");
  second.setTime("2026-12-17T00:00:00.000Z");
  assert.equal(await second.service.isSessionActive(TOKEN), false);
});

test("invalid tokens are rejected without querying the session store", async () => {
  let lookups = 0;
  const { service } = fixture({
    sessionStore: {
      async create() {},
      async isActive() { lookups += 1; return true; },
      async revoke() {},
      async pruneExpired() {},
    },
  });
  assert.equal(await service.isSessionActive("not-a-session"), false);
  assert.equal(lookups, 0);
  await service.signOut("not-a-session");
  assert.equal(lookups, 0);
});

test("session TTL is bounded", () => {
  assert.throws(() => fixture({ sessionTtlSeconds: 30 }), /between one hour and thirty days/);
  assert.throws(() => fixture({ sessionTtlSeconds: 31 * 24 * 60 * 60 }), /between one hour and thirty days/);
});
