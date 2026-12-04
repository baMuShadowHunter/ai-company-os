import test, { after } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import pg from "pg";
import { createProject } from "../../src/domain/project.ts";
import {
  PostgresProjectRepository,
} from "../../src/infrastructure/postgres/project-repository.ts";
import {
  ProjectConflictError,
  ProjectPrincipalNotActiveMemberError,
} from "../../src/application/projects/project-service.ts";
import { withTenantTransaction } from "../../src/infrastructure/postgres/tenant-transaction.ts";

const { Pool } = pg;
const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) throw new Error("DATABASE_URL is required for project repository integration tests.");
const pool = new Pool({ connectionString: databaseUrl, max: 2, connectionTimeoutMillis: 5000 });
const repository = new PostgresProjectRepository(pool);
const createdProjectIds = [];
after(async () => {
  if (createdProjectIds.length > 0) {
    await withTenantTransaction(pool, orgOne, async (client) => {
      await client.query(
        "DELETE FROM public.projects WHERE organization_id = $1::uuid AND id = ANY($2::uuid[])",
        [orgOne, createdProjectIds],
      );
    });
  }
  await pool.end();
});

const orgOne = "10000000-0000-4000-8000-000000000001";
const orgTwo = "20000000-0000-4000-8000-000000000002";
const principalOne = "11000000-0000-4000-8000-000000000001";
const principalTwo = "22000000-0000-4000-8000-000000000002";
const timestamp = "2026-12-03T10:00:00.000Z";

async function createTrackedProject(input) {
  const created = await repository.create(input);
  createdProjectIds.push(created.id);
  return created;
}

function newProject({ organizationId = orgOne, owner = principalOne, creator = principalOne, key } = {}) {
  return createProject({
    id: randomUUID(),
    organizationId,
    key: key ?? `integration-${randomUUID().slice(0, 8)}`,
    name: "Project repository integration",
    ownerPrincipalId: owner,
    createdByPrincipalId: creator,
    createdAt: timestamp,
  });
}

test("creates and reads a project under the selected organization", async () => {
  const input = newProject();
  const created = await createTrackedProject(input);
  assert.equal(created.id, input.id);
  assert.equal(created.key, input.key);
  assert.equal(created.version, 0);
  assert.equal(created.status, "active");

  const found = await repository.findById(orgOne, input.id);
  assert.deepEqual(found, created);\n  const page = await repository.list(orgOne, { limit: 10, offset: 0 });\n  assert.equal(page.total >= 1, true);\n  assert.equal(page.items.some((item) => item.id === created.id), true);\n  assert.equal(page.limit, 10);
});

test("cross-organization reads do not reveal the project", async () => {
  const input = newProject();
  await createTrackedProject(input);
  assert.equal(await repository.findById(orgTwo, input.id), null);\n  const foreignPage = await repository.list(orgTwo, { limit: 100, offset: 0 });\n  assert.equal(foreignPage.items.some((item) => item.id === input.id), false);
});

test("owner must be an active member of the project organization", async () => {
  const input = newProject({ owner: principalTwo });
  await assert.rejects(
    repository.create(input),
    ProjectPrincipalNotActiveMemberError,
  );
});

test("creator must be an active member of the project organization", async () => {
  const input = newProject({ creator: principalTwo });
  await assert.rejects(
    repository.create(input),
    ProjectPrincipalNotActiveMemberError,
  );
});

test("project key uniqueness is scoped to the organization", async () => {
  await assert.rejects(
    repository.create(newProject({ key: "ai-company-os" })),
    ProjectConflictError,
  );
});
