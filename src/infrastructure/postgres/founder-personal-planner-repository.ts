import type { Pool, PoolClient } from "pg";
import type {
  FounderPersonalPlannerRepositoryPort,
} from "../../application/personal-planner/founder-personal-planner-service.ts";
import {
  normalizePersonalPlannerItems,
  type PersonalPlannerDocument,
  type PersonalPlannerItem,
} from "../../domain/personal-planner.ts";
import type { FounderWorkspaceContext } from "./founder-workspace-transaction.ts";
import { withFounderWorkspaceTransaction } from "./founder-workspace-transaction.ts";

interface PlannerRow {
  readonly items: unknown;
  readonly version: number | string;
  readonly updated_at: Date | string;
}

function toTimestamp(value: Date | string): string {
  const date = value instanceof Date ? value : new Date(value);
  if (!Number.isFinite(date.getTime())) {
    throw new Error("PostgreSQL returned an invalid Founder Planner timestamp.");
  }
  return date.toISOString();
}

function assertFounderContext(context: FounderWorkspaceContext): void {
  if (!context || context.actorKind !== "founder") {
    throw new Error("Only the Founder can access the personal Planner.");
  }
}

function toItems(value: unknown): readonly PersonalPlannerItem[] {
  let parsed = value;
  if (typeof parsed === "string") {
    try {
      parsed = JSON.parse(parsed);
    } catch {
      throw new Error("PostgreSQL returned invalid Founder Planner JSON.");
    }
  }
  const items = normalizePersonalPlannerItems(parsed);
  if (!items) throw new Error("PostgreSQL returned an invalid Founder Planner item collection.");
  return items;
}

/**
 * Versioned Founder Planner document repository. Every query runs with a
 * transaction-local workspace/actor context and uses no organization,
 * principal, or membership columns.
 */
export class PostgresFounderPersonalPlannerRepository implements FounderPersonalPlannerRepositoryPort {
  private readonly pool: Pick<Pool, "connect">;

  constructor(pool: Pick<Pool, "connect">) {
    this.pool = pool;
  }

  async get(context: FounderWorkspaceContext): Promise<PersonalPlannerDocument> {
    assertFounderContext(context);
    return withFounderWorkspaceTransaction(this.pool, context, async (client: Pick<PoolClient, "query">) => {
      const result = await client.query<PlannerRow>(
        "SELECT items, version, updated_at " +
        "FROM company_os.personal_planner_documents " +
        "WHERE workspace_id = $1::uuid",
        [context.workspaceId],
      );
      const row = result.rows[0];
      if (!row) return { items: [], version: 0, updatedAt: null };
      return {
        items: toItems(row.items),
        version: Number(row.version),
        updatedAt: toTimestamp(row.updated_at),
      };
    }, { readOnly: true });
  }

  async replace(
    context: FounderWorkspaceContext,
    expectedVersion: number,
    items: readonly PersonalPlannerItem[],
  ): Promise<PersonalPlannerDocument | null> {
    assertFounderContext(context);
    return withFounderWorkspaceTransaction(this.pool, context, async (client: Pick<PoolClient, "query">) => {
      const serialized = JSON.stringify(items);
      const result = expectedVersion === 0
        ? await client.query<PlannerRow>(
            "INSERT INTO company_os.personal_planner_documents " +
            "(workspace_id, items, version, created_by_actor_id, updated_by_actor_id) " +
            "VALUES ($1::uuid, $2::jsonb, 1, $3::uuid, $3::uuid) " +
            "ON CONFLICT (workspace_id) DO NOTHING " +
            "RETURNING items, version, updated_at",
            [context.workspaceId, serialized, context.actorId],
          )
        : await client.query<PlannerRow>(
            "UPDATE company_os.personal_planner_documents " +
            "SET items = $2::jsonb, version = version + 1, " +
            "updated_by_actor_id = $3::uuid, updated_at = clock_timestamp() " +
            "WHERE workspace_id = $1::uuid AND version = $4 " +
            "RETURNING items, version, updated_at",
            [context.workspaceId, serialized, context.actorId, expectedVersion],
          );

      const row = result.rows[0];
      if (!row) return null;
      return {
        items: toItems(row.items),
        version: Number(row.version),
        updatedAt: toTimestamp(row.updated_at),
      };
    });
  }
}
