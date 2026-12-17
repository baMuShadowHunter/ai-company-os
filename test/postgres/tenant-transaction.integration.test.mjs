import test, { after } from "node:test";
import assert from "node:assert/strict";
import pg from "pg";
import { InvalidPrincipalIdError, withTenantTransaction } from "../../src/infrastructure/postgres/tenant-transaction.ts";

const { Pool } = pg;
const databaseUrl = process.env.DATABASE_URL;

if (!databaseUrl) {
  throw new Error("DATABASE_URL is required for PostgreSQL integration tests.");
}

const pool = new Pool({
  connectionString: databaseUrl,
  max: 1,
  connectionTimeoutMillis: 5_000,
});

after(async () => {
  await pool.end();
});

const orgOne = "10000000-0000-4000-8000-000000000001";
const orgTwo = "20000000-0000-4000-8000-000000000002";

test("application login is not superuser or BYPASSRLS", async () => {
  const result = await pool.query(
    "SELECT current_user, rolsuper, rolbypassrls FROM pg_roles WHERE rolname = current_user",
  );
  assert.equal(result.rows[0].current_user, "company_os_app_login");
  assert.equal(result.rows[0].rolsuper, false);
  assert.equal(result.rows[0].rolbypassrls, false);
});

test("tenant transaction sees only the selected organization's rows", async () => {
  const result = await withTenantTransaction(pool, orgOne, async (client) => {
    const query = await client.query(
      "SELECT current_setting('app.organization_id', true) AS tenant, count(*)::int AS count FROM public.projects",
    );
    return query.rows[0];
  });

  assert.equal(result.tenant, orgOne);
  assert.equal(result.count, 1);
});

test("a second tenant receives only its own project", async () => {
  const result = await withTenantTransaction(pool, orgTwo, async (client) => {
    const query = await client.query("SELECT count(*)::int AS count FROM public.projects");
    return query.rows[0].count;
  });
  assert.equal(result, 1);
});

test("transaction-local tenant context does not leak when the pooled connection is reused", async () => {
  const tenantPid = await withTenantTransaction(pool, orgOne, async (client) => {
    const result = await client.query("SELECT pg_backend_pid() AS pid");
    return result.rows[0].pid;
  });

  const outsideTransaction = await pool.query(
    "SELECT pg_backend_pid() AS pid, count(*)::int AS count FROM public.projects",
  );

  assert.equal(outsideTransaction.rows[0].pid, tenantPid);
  assert.equal(outsideTransaction.rows[0].count, 0);
});

test("rollback resets tenant context on the same pooled connection", async () => {
  const sentinel = new Error("force rollback");

  await assert.rejects(
    withTenantTransaction(pool, orgOne, async (client) => {
      await client.query("SELECT count(*) FROM public.projects");
      throw sentinel;
    }),
    (error) => error === sentinel,
  );

  const outsideTransaction = await pool.query(
    "SELECT count(*)::int AS count FROM public.projects",
  );
  assert.equal(outsideTransaction.rows[0].count, 0);
});

test("RLS rejects a cross-tenant write through the application login", async () => {
  await assert.rejects(
    withTenantTransaction(pool, orgOne, async (client) => {
      await client.query(
        `INSERT INTO public.projects
           (id, organization_id, key, name, owner_principal_id,
            created_by_principal_id, status, version, created_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, 'active', 0, $7, $7)`,
        [
          "85000000-0000-4000-8000-000000000005",
          orgTwo,
          "cross-tenant-rls",
          "Must be rejected by RLS",
          "22000000-0000-4000-8000-000000000002",
          "22000000-0000-4000-8000-000000000002",
          "2026-12-03T10:00:00Z",
        ],
      );
    }),
    (error) => error.code === "42501",
  );

  const outsideTransaction = await pool.query(
    "SELECT count(*)::int AS count FROM public.projects",
  );
  assert.equal(outsideTransaction.rows[0].count, 0);
});


test("owner-scoped tenant transaction sets and clears principal context on a reused connection", async () => {
  const principal = "11000000-0000-4000-8000-000000000001";
  const scoped = await withTenantTransaction(pool, orgOne, async (client) => {
    const result = await client.query("SELECT current_setting('app.organization_id', true) AS org, current_setting('app.principal_id', true) AS principal");
    return result.rows[0];
  }, { principalId: principal });

  assert.equal(scoped.org, orgOne);
  assert.equal(scoped.principal, principal);

  const outside = await pool.query("SELECT current_setting('app.principal_id', true) AS principal");
  assert.ok(outside.rows[0].principal === "" || outside.rows[0].principal === null);
});

test("owner-scoped tenant transaction rejects an invalid principal before acquiring a connection", async () => {
  await assert.rejects(
    withTenantTransaction(pool, orgOne, async () => null, { principalId: "not-a-uuid" }),
    InvalidPrincipalIdError,
  );
});
