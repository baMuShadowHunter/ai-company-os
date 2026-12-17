import test from "node:test";
import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import { join, relative } from "node:path";

const roots = ["scripts", "test", ".github/workflows", "db/proof"];
const referencePattern = new RegExp(["supabase", "migrations", "2026120[45]\\d{4}"].join("\\/") + "[^\\s\"'\x60]*\\.sql", "g");
const archivedNames = new Set([
  "20261204000100_company_private_storage.sql",
  "20261204000200_company_identity_foundation.sql",
  "20261204000300_company_workforce_hiring_foundation.sql",
  "20261204000400_restrict_client_table_privileges.sql",
  "20261204000500_secure_ai_employee_principal_provisioning.sql",
  "20261204000600_company_os_backend_login.sql",
  "20261204000700_organization_rbac_foundation.sql",
  "20261204000800_align_application_permissions.sql",
  "20261205000100_company_work_management_foundation.sql",
  "20261205000200_company_approval_foundation.sql",
  "20261205000300_workspace_import_ledger.sql",
  "20261205000400_manager_approval_request_permission.sql",
]);

async function collect(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) files.push(...await collect(path));
    else files.push(path);
  }
  return files;
}

test("scripts, tests and proofs do not point at archived SQL as deployable migrations", async () => {
  const repoRoot = new URL("../", import.meta.url).pathname;
  const offenders = [];
  for (const root of roots) {
    for (const file of await collect(join(repoRoot, root))) {
      const source = await readFile(file, "utf8");
      for (const match of source.matchAll(referencePattern)) {
        const name = match[0].split("/").at(-1);
        if (archivedNames.has(name)) offenders.push({ file: relative(repoRoot, file), reference: match[0] });
      }
    }
  }
  assert.deepEqual(offenders, []);
});
