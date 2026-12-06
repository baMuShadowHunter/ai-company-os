import type { Pool } from "pg";
import { withTenantTransaction } from "./tenant-transaction.ts";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const PERMISSION = /^[a-z][a-z0-9]*(?:[._-][a-z0-9]+)*$/;
interface DecisionRow { readonly allowed: boolean; }

/**
 * Shared deny-by-default RBAC adapter for application services.
 * Role permissions are organization-scoped; resource grants are checked only
 * when the caller supplies a concrete resource ID. A job title is never used.
 */
export class PostgresOrganizationAuthorization {
  private readonly pool: Pick<Pool, "connect">;
  constructor(pool: Pick<Pool, "connect">) { this.pool = pool; }

  async isAllowed(input: {
    readonly actorPrincipalId: string;
    readonly organizationId: string;
    readonly permission: string;
    readonly resourceId?: string;
  }): Promise<boolean> {
    if (!input || !UUID.test(input.actorPrincipalId) || !UUID.test(input.organizationId) ||
        !PERMISSION.test(input.permission) ||
        (input.resourceId !== undefined && !UUID.test(input.resourceId))) return false;

    const resourceType = input.permission.startsWith("approval.") ? "approval_request"
      : input.permission.startsWith("project.") || input.permission === "workflow.plan" ? "project"
      : input.permission.startsWith("task.") || input.permission.startsWith("execution.") ? "task"
      : input.permission.startsWith("workforce.hiring.") ? "workforce_requisition"
      : input.permission.startsWith("workforce.profiles.") ? "workforce_profile"
      : null;

    return withTenantTransaction(this.pool, input.organizationId, async (client) => {
      const result = await client.query<DecisionRow>(
        `SELECT (
          EXISTS (
            SELECT 1
            FROM public.principal_role_assignments a
            JOIN public.organization_role_permissions rp
              ON rp.organization_id=a.organization_id AND rp.role_id=a.role_id
            JOIN public.principal_memberships m
              ON m.organization_id=a.organization_id AND m.principal_id=a.principal_id
            JOIN public.principals p ON p.id=a.principal_id
            WHERE a.organization_id=$1::uuid AND a.principal_id=$2::uuid
              AND rp.permission_key=$3 AND a.status='active' AND a.revoked_at IS NULL
              AND a.valid_from<=CURRENT_TIMESTAMP AND (a.valid_until IS NULL OR a.valid_until>CURRENT_TIMESTAMP)
              AND m.status='active' AND m.valid_from<=CURRENT_TIMESTAMP
              AND (m.valid_until IS NULL OR m.valid_until>CURRENT_TIMESTAMP) AND p.status='active'
          )
          OR (
            $4::uuid IS NOT NULL AND $5::text IS NOT NULL
            AND EXISTS (
              SELECT 1 FROM public.resource_grants g
              JOIN public.principal_memberships m
                ON m.organization_id=g.organization_id AND m.principal_id=g.principal_id
              JOIN public.principals p ON p.id=g.principal_id
              WHERE g.organization_id=$1::uuid AND g.principal_id=$2::uuid
                AND g.permission_key=$3 AND g.resource_type=$5 AND g.resource_id=$4::uuid
                AND g.status='active' AND g.revoked_at IS NULL
                AND g.valid_from<=CURRENT_TIMESTAMP AND (g.valid_until IS NULL OR g.valid_until>CURRENT_TIMESTAMP)
                AND m.status='active' AND m.valid_from<=CURRENT_TIMESTAMP
                AND (m.valid_until IS NULL OR m.valid_until>CURRENT_TIMESTAMP) AND p.status='active'
            )
          )
        ) AS allowed`,
        [input.organizationId, input.actorPrincipalId, input.permission, input.resourceId ?? null, resourceType],
      );
      return result.rows[0]?.allowed === true;
    });
  }
}
