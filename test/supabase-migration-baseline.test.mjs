import test from "node:test";
import assert from "node:assert/strict";
import { access, readdir } from "node:fs/promises";

const deployable = new URL("../supabase/migrations/", import.meta.url);
const legacy = new URL("../db/legacy-migrations/", import.meta.url);

const expectedDeployable = [
  "20261204083629_company_private_storage.sql",
  "20261204090145_company_identity_foundation.sql",
  "20261204091518_company_workforce_hiring_foundation.sql",
  "20261204092046_workforce_table_privilege_hardening.sql",
  "20261204092259_secure_ai_employee_principal_provisioning.sql",
  "20261204092616_company_os_backend_login_role.sql",
  "20261204093133_organization_rbac_foundation.sql",
  "20261204100734_align_application_permissions.sql",
  "20261209000100_founder_workspace_foundation.sql",
  "20261209000200_founder_workspace_document.sql",
  "20261209000300_founder_actor_approval.sql",
  "20261209000400_permission_catalog_rls_hardening.sql",
];

const expectedLegacy = [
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
];

test("deployable Supabase migrations mirror live history and only queue the four Founder changes", async () => {
  const actual = (await readdir(deployable)).filter(name => name.endsWith(".sql")).sort();
  assert.deepEqual(actual, [...expectedDeployable].sort());
});

test("superseded and legacy tenant-scoped SQL is preserved outside the deployable migration directory", async () => {
  for (const name of expectedLegacy) {
    await access(new URL(name, legacy));
  }
});
