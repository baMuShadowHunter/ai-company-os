import type { Pool, PoolClient } from "pg";
import {
  ProjectConflictError,
  ProjectPrincipalNotActiveMemberError,
  type ProjectRepositoryPort,
} from "../../application/projects/project-service.ts";
import type { Project, ProjectStatus } from "../../domain/project.ts";
import { withTenantTransaction } from "./tenant-transaction.ts";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

interface ProjectRow {
  readonly id: string;
  readonly organizationId: string;
  readonly key: string;
  readonly name: string;
  readonly ownerPrincipalId: string;
  readonly createdByPrincipalId: string;
  readonly status: string;
  readonly version: number;
  readonly createdAt: Date | string;
  readonly updatedAt: Date | string;
}

interface MembershipRow {
  readonly principalId: string;
}

function toTimestamp(value: Date | string): string {
  const date = value instanceof Date ? value : new Date(value);
  if (!Number.isFinite(date.getTime())) {
    throw new Error("PostgreSQL returned an invalid project timestamp.");
  }
  return date.toISOString();
}

function toProject(row: ProjectRow): Project {
  if (row.status !== "active" && row.status !== "archived") {
    throw new Error("PostgreSQL returned an unknown project status.");
  }
  return {
    id: row.id,
    organizationId: row.organizationId,
    key: row.key,
    name: row.name,
    ownerPrincipalId: row.ownerPrincipalId,
    createdByPrincipalId: row.createdByPrincipalId,
    status: row.status as ProjectStatus,
    version: row.version,
    createdAt: toTimestamp(row.createdAt),
    updatedAt: toTimestamp(row.updatedAt),
  };
}

function isUniqueViolation(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === "23505"
  );
}

/**
 * PostgreSQL project adapter. The supplied pool must use the tenant runtime
 * login, not the schema owner or identity lookup login.
 */
export class PostgresProjectRepository implements ProjectRepositoryPort {
  private readonly pool: Pick<Pool, "connect">;

  constructor(pool: Pick<Pool, "connect">) {
    this.pool = pool;
  }

  async create(project: Project): Promise<Project> {
    try {
      return await withTenantTransaction(
        this.pool,
        project.organizationId,
        async (client: Pick<PoolClient, "query">) => {
          const requiredPrincipals = [
            ...new Set([
              project.ownerPrincipalId,
              project.createdByPrincipalId,
            ]),
          ];
          const membershipResult = await client.query<MembershipRow>(
            `SELECT principal_id AS "principalId"
               FROM public.principal_memberships
              WHERE organization_id = $1::uuid
                AND principal_id = ANY($2::uuid[])
                AND status = 'active'
                AND valid_from <= CURRENT_TIMESTAMP
                AND (valid_until IS NULL OR valid_until > CURRENT_TIMESTAMP)
              FOR SHARE`,
            [project.organizationId, requiredPrincipals],
          );
          const activePrincipals = new Set(
            membershipResult.rows.map((row) => row.principalId),
          );
          if (requiredPrincipals.some((id) => !activePrincipals.has(id))) {
            throw new ProjectPrincipalNotActiveMemberError();
          }

          const inserted = await client.query<ProjectRow>(
            `INSERT INTO public.projects
              (id, organization_id, key, name, owner_principal_id,
               created_by_principal_id, status, version, created_at, updated_at)
             VALUES ($1::uuid, $2::uuid, $3, $4, $5::uuid, $6::uuid,
                     $7::public.project_status, $8, $9::timestamptz, $10::timestamptz)
             RETURNING
               id,
               organization_id AS "organizationId",
               key,
               name,
               owner_principal_id AS "ownerPrincipalId",
               created_by_principal_id AS "createdByPrincipalId",
               status,
               version,
               created_at AS "createdAt",
               updated_at AS "updatedAt"`,
            [
              project.id,
              project.organizationId,
              project.key,
              project.name,
              project.ownerPrincipalId,
              project.createdByPrincipalId,
              project.status,
              project.version,
              project.createdAt,
              project.updatedAt,
            ],
          );
          const row = inserted.rows[0];
          if (!row) throw new Error("Project insert returned no row.");
          return toProject(row);
        },
      );
    } catch (error) {
      if (isUniqueViolation(error)) throw new ProjectConflictError();
      throw error;
    }
  }

  async list(organizationId: string, page: { readonly limit: number; readonly offset: number }): Promise<{ readonly items: readonly Project[]; readonly total: number; readonly limit: number; readonly offset: number }> {
    if (!UUID_PATTERN.test(organizationId)) return { items: [], total: 0, limit: page.limit, offset: page.offset };
    return withTenantTransaction(this.pool, organizationId, async (client: Pick<PoolClient, "query">) => {
      const count = await client.query<{ total: string }>("SELECT COUNT(*)::text AS total FROM public.projects WHERE organization_id = $1::uuid", [organizationId]);
      const rows = await client.query<ProjectRow>(`SELECT id, organization_id AS "organizationId", key, name,
        owner_principal_id AS "ownerPrincipalId", created_by_principal_id AS "createdByPrincipalId",
        status, version, created_at AS "createdAt", updated_at AS "updatedAt"
        FROM public.projects WHERE organization_id = $1::uuid ORDER BY created_at DESC, id DESC LIMIT $2 OFFSET $3`,
        [organizationId, page.limit, page.offset]);
      return { items: rows.rows.map(toProject), total: Number(count.rows[0]?.total ?? 0), limit: page.limit, offset: page.offset };
    });
  }

  async findById(
    organizationId: string,
    projectId: string,
  ): Promise<Project | null> {
    if (!UUID_PATTERN.test(organizationId) || !UUID_PATTERN.test(projectId)) {
      return null;
    }
    return withTenantTransaction(
      this.pool,
      organizationId,
      async (client: Pick<PoolClient, "query">) => {
        const result = await client.query<ProjectRow>(
          `SELECT
             id,
             organization_id AS "organizationId",
             key,
             name,
             owner_principal_id AS "ownerPrincipalId",
             created_by_principal_id AS "createdByPrincipalId",
             status,
             version,
             created_at AS "createdAt",
             updated_at AS "updatedAt"
           FROM public.projects
           WHERE organization_id = $1::uuid
             AND id = $2::uuid`,
          [organizationId, projectId],
        );
        const row = result.rows[0];
        return row ? toProject(row) : null;
      },
    );
  }
}
