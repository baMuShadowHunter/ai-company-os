import test, { after } from "node:test";
import assert from "node:assert/strict";
import pg from "pg";
import {
  InvalidIdentityLookupScopeError,
  PostgresOrganizationMembershipReader,
} from "../../src/infrastructure/postgres/organization-membership-reader.ts";

const { Pool } = pg;
const identityDatabaseUrl = process.env.IDENTITY_DATABASE_URL;

if (!identityDatabaseUrl) {
  throw new Error("IDENTITY_DATABASE_URL is required for identity membership integration tests.");
}

const pool = new Pool({
  connectionString: identityDatabaseUrl,
  max: 1,
  connectionTimeoutMillis: 5_000,
});
const reader = new PostgresOrganizationMembershipReader(pool);

after(async () => {
  await pool.end();
});

const principalOne = "11000000-0000-4000-8000-000000000001";
const principalTwo = "22000000-0000-4000-8000-000000000002";
const organizationOne = "10000000-0000-4000-8000-000000000001";
const organizationTwo = "20000000-0000-4000-8000-000000000002";

test("dedicated identity login is not privileged and cannot read unrelated tables", async () => {
  const result = await pool.query(
    `SELECT
       current_user,
       rolsuper,
       rolbypassrls,
       has_table_privilege(current_user, 'public.principals', 'SELECT') AS can_read_principals,
       has_table_privilege(current_user, 'public.organizations', 'SELECT') AS can_read_organizations,
       has_table_privilege(current_user, 'public.projects', 'SELECT') AS can_read_projects,
       has_table_privilege(current_user, 'public.principal_memberships', 'INSERT') AS can_insert_memberships
     FROM pg_roles
     WHERE rolname = current_user`,
  );

  assert.equal(result.rows[0].current_user, "company_os_identity_login");
  assert.equal(result.rows[0].rolsuper, false);
  assert.equal(result.rows[0].rolbypassrls, false);
  assert.equal(result.rows[0].can_read_principals, false);
  assert.equal(result.rows[0].can_read_organizations, false);
  assert.equal(result.rows[0].can_read_projects, false);
  assert.equal(result.rows[0].can_insert_memberships, false);
});

test("reads only the active membership for the verified principal and selected organization", async () => {
  assert.deepEqual(
    await reader.findForPrincipalInOrganization(principalOne, organizationOne),
    [
      {
        principalId: principalOne,
        organizationId: organizationOne,
        status: "active",
      },
    ],
  );
});

test("an organization selector without membership returns no membership", async () => {
  assert.deepEqual(
    await reader.findForPrincipalInOrganization(principalOne, organizationTwo),
    [],
  );
});

test("transaction-local principal context does not leak across a reused connection", async () => {
  const first = await reader.findForPrincipalInOrganization(
    principalOne,
    organizationOne,
  );
  const second = await reader.findForPrincipalInOrganization(
    principalTwo,
    organizationTwo,
  );

  assert.equal(first.length, 1);
  assert.equal(first[0].principalId, principalOne);
  assert.equal(second.length, 1);
  assert.equal(second[0].principalId, principalTwo);
});

test("rejects malformed lookup scope before checking out a connection", async () => {
  let checkouts = 0;
  const isolatedReader = new PostgresOrganizationMembershipReader({
    async connect() {
      checkouts += 1;
      throw new Error("should not connect");
    },
  });

  await assert.rejects(
    isolatedReader.findForPrincipalInOrganization("not-a-uuid", organizationOne),
    InvalidIdentityLookupScopeError,
  );
  assert.equal(checkouts, 0);
});
