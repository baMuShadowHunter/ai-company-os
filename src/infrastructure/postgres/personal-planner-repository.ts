import type { Pool, PoolClient } from "pg";
import type {
  PersonalPlannerDocument,
  PersonalPlannerItem,
  PersonalPlannerRepositoryPort,
} from "../../application/personal-planner/personal-planner-service.ts";
import { withTenantTransaction } from "./tenant-transaction.ts";

interface PlannerRow {
  readonly items: unknown;
  readonly version: number | string;
  readonly updatedAt: Date | string;
}

function toTimestamp(value: Date | string): string {
  const date = value instanceof Date ? value : new Date(value);
  if (!Number.isFinite(date.getTime())) throw new Error("PostgreSQL returned an invalid Planner timestamp.");
  return date.toISOString();
}

function toItems(value: unknown): readonly PersonalPlannerItem[] {
  let parsed = value;
  if (typeof parsed === "string") {
    try { parsed = JSON.parse(parsed); }
    catch { throw new Error("PostgreSQL returned invalid Planner JSON."); }
  }
  if (!Array.isArray(parsed)) throw new Error("PostgreSQL returned an invalid Planner item collection.");
  return parsed as PersonalPlannerItem[];
}

/**
 * Stores one versioned Planner document for each authenticated principal in an
 * organization. The tenant transaction also sets app.principal_id so database
 * RLS independently enforces owner isolation.
 */
export class PostgresPersonalPlannerRepository implements PersonalPlannerRepositoryPort {
  private readonly pool: Pick<Pool, "connect">;

  constructor(pool: Pick<Pool, "connect">) {
    this.pool = pool;
  }

  async get(organizationId: string, principalId: string): Promise<PersonalPlannerDocument> {
    return withTenantTransaction(this.pool, organizationId, async (client: Pick<PoolClient, "query">) => {
      const result = await client.query<PlannerRow>(
        "SELECT items, version, updated_at AS \\"updatedAt\\" " +
        "FROM public.personal_planner_documents " +
        "WHERE organization_id = $1::uuid AND principal_id = $2::uuid",
        [organizationId, principalId],
      );
      const row = result.rows[0];
      if (!row) return { items: [], version: 0, updatedAt: null };
      return {
        items: toItems(row.items),
        version: Number(row.version),
        updatedAt: toTimestamp(row.updatedAt),
      };
    }, { principalId });
  }

  async replace(
    organizationId: string,
    principalId: string,
    expectedVersion: number,
    items: readonly PersonalPlannerItem[],
  ): Promise<PersonalPlannerDocument | null> {
    return withTenantTransaction(this.pool, organizationId, async (client: Pick<PoolClient, "query">) => {
      const serialized = JSON.stringify(items);
      const result = expectedVersion === 0
        ? await client.query<PlannerRow>(
            "INSERT INTO public.personal_planner_documents " +
            "(organization_id, principal_id, items, version, created_at, updated_at) " +
            "VALUES ($1::uuid, $2::uuid, $3::jsonb, 1, clock_timestamp(), clock_timestamp()) " +
            "ON CONFLICT (organization_id, principal_id) DO NOTHING " +
            "RETURNING items, version, updated_at AS \\"updatedAt\\"",
            [organizationId, principalId, serialized],
          )
        : await client.query<PlannerRow>(
            "UPDATE public.personal_planner_documents " +
            "SET items = $3::jsonb, version = version + 1, updated_at = clock_timestamp() " +
            "WHERE organization_id = $1::uuid AND principal_id = $2::uuid AND version = $4 " +
            "RETURNING items, version, updated_at AS \\"updatedAt\\"",
            [organizationId, principalId, serialized, expectedVersion],
          );

      const row = result.rows[0];
      if (!row) return null;
      return {
        items: toItems(row.items),
        version: Number(row.version),
        updatedAt: toTimestamp(row.updatedAt),
      };
    }, { principalId });
  }
}
