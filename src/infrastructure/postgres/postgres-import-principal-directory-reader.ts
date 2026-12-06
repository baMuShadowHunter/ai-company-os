import type { Pool } from "pg";
import type { ImportPrincipalDirectoryReader } from "../../application/imports/import-principal-directory.ts";
import type { ActiveOrganizationPrincipal } from "../../domain/import-principal-mapping.ts";
import { withTenantTransaction } from "./tenant-transaction.ts";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
interface PrincipalDirectoryRow { readonly principalId: string; readonly status: string; }

/**
 * Tenant-scoped, read-only principal directory adapter.
 * The pool must authenticate as the restricted company_os_runtime backend login.
 * Organization scope must come from verified server-side context, never request JSON.
 */
export class PostgresImportPrincipalDirectoryReader implements ImportPrincipalDirectoryReader {
  private readonly pool: Pick<Pool, "connect">;
  constructor(pool: Pick<Pool, "connect">) { this.pool = pool; }

  async listActive(organizationId: string): Promise<readonly ActiveOrganizationPrincipal[]> {
    if (typeof organizationId !== "string" || !UUID.test(organizationId)) {
      throw new TypeError("A verified organization UUID is required for the principal directory.");
    }
    return withTenantTransaction(this.pool, organizationId, async client => {
      const result = await client.query<PrincipalDirectoryRow>(
        `SELECT membership.principal_id AS "principalId", 'active'::text AS status
         FROM public.principal_memberships AS membership
         WHERE membership.organization_id = $1::uuid
           AND membership.status = 'active'
           AND membership.valid_from <= CURRENT_TIMESTAMP
           AND (membership.valid_until IS NULL OR membership.valid_until > CURRENT_TIMESTAMP)
           AND public.company_os_is_active_tenant_principal(membership.organization_id, membership.principal_id)
         ORDER BY membership.principal_id ASC`,
        [organizationId],
      );
      const seen = new Set<string>();
      return result.rows.map(row => {
        if (typeof row.principalId !== "string" || !UUID.test(row.principalId) ||
            row.status !== "active" || seen.has(row.principalId)) {
          throw new Error("The organization principal directory returned invalid, inactive or duplicate identity evidence.");
        }
        seen.add(row.principalId);
        return Object.freeze({ id: row.principalId, status: "active" as const });
      });
    }, { isolationLevel: "repeatable read", readOnly: true });
  }
}
