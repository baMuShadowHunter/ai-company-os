import test, { after } from "node:test";
import assert from "node:assert/strict";
import { randomBytes, createHash } from "node:crypto";
import pg from "pg";
import { PostgresOwnerSessionStore } from "../../src/infrastructure/postgres/postgres-owner-session-store.ts";

const { Pool } = pg;
const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) throw new Error("DATABASE_URL is required for owner session store integration tests.");
const pool = new Pool({ connectionString: databaseUrl, max: 2, connectionTimeoutMillis: 5000 });
const store = new PostgresOwnerSessionStore(pool);

after(async () => {
  await pool.end();
});

test("restricted backend role can create, validate, revoke and prune owner sessions", async () => {
  const tokenHash = createHash("sha256").update(randomBytes(32)).digest("hex");
  const now = new Date();
  const expiresAt = new Date(now.getTime() + 60 * 60 * 1000);
  await store.create({ tokenHash, createdAt: now.toISOString(), expiresAt: expiresAt.toISOString() });

  assert.equal(await store.isActive(tokenHash, now.toISOString()), true);
  assert.equal(await store.isActive(tokenHash, new Date(expiresAt.getTime() + 1).toISOString()), false);

  await store.revoke(tokenHash, new Date(now.getTime() + 1000).toISOString());
  assert.equal(await store.isActive(tokenHash, new Date(now.getTime() + 2000).toISOString()), false);

  await store.pruneExpired(new Date(now.getTime() + 31 * 24 * 60 * 60 * 1000).toISOString());
  const result = await pool.query("SELECT count(*)::int AS count FROM app_private.owner_sessions WHERE token_hash=$1", [tokenHash]);
  assert.equal(result.rows[0].count, 0);
});
