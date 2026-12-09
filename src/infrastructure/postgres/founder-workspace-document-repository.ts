import type { Pool, PoolClient } from "pg";
import type { FounderWorkspaceContext } from "../../domain/founder-workspace.ts";
import type {
  FounderWorkspaceDocument,
  FounderWorkspaceState,
} from "../../domain/founder-workspace-document.ts";
import type {
  FounderWorkspaceDocumentRepositoryPort,
} from "../../application/workspace/founder-workspace-document-service.ts";
import { withFounderWorkspaceTransaction } from "./founder-workspace-transaction.ts";

interface WorkspaceDocumentRow {
  readonly state: unknown;
  readonly version: number | string;
  readonly updated_at: Date | string;
}

function timestamp(value: Date | string): string {
  const parsed = value instanceof Date ? value : new Date(value);
  if (!Number.isFinite(parsed.getTime())) {
    throw new Error("PostgreSQL returned an invalid Founder workspace timestamp.");
  }
  return parsed.toISOString();
}

function parseState(value: unknown): FounderWorkspaceState {
  let parsed = value;
  if (typeof parsed === "string") {
    try {
      parsed = JSON.parse(parsed);
    } catch {
      throw new Error("PostgreSQL returned invalid Founder workspace JSON.");
    }
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error("PostgreSQL returned an invalid Founder workspace document.");
  }
  return parsed as FounderWorkspaceState;
}

/**
 * One versioned JSONB document per database singleton workspace. It preserves
 * the complete browser record payload (including unknown fields) and does not
 * introduce product-specific tables or organization/membership dependencies.
 */
export class PostgresFounderWorkspaceDocumentRepository implements FounderWorkspaceDocumentRepositoryPort {
  private readonly pool: Pick<Pool, "connect">;

  constructor(pool: Pick<Pool, "connect">) {
    this.pool = pool;
  }

  async get(context: FounderWorkspaceContext): Promise<FounderWorkspaceDocument | null> {
    this.assertFounder(context);
    return withFounderWorkspaceTransaction(this.pool, context, async (client: Pick<PoolClient, "query">) => {
      const result = await client.query<WorkspaceDocumentRow>(
        "SELECT state, version, updated_at " +
        "FROM company_os.workspace_documents " +
        "WHERE workspace_id = $1::uuid",
        [context.workspaceId],
      );
      const row = result.rows[0];
      if (!row) return null;
      return {
        state: parseState(row.state),
        version: Number(row.version),
        updatedAt: timestamp(row.updated_at),
      };
    }, { readOnly: true });
  }

  async replace(
    context: FounderWorkspaceContext,
    expectedVersion: number,
    state: FounderWorkspaceState,
  ): Promise<FounderWorkspaceDocument | null> {
    this.assertFounder(context);
    const serialized = JSON.stringify(state);
    return withFounderWorkspaceTransaction(this.pool, context, async (client: Pick<PoolClient, "query">) => {
      const result = expectedVersion === 0
        ? await client.query<WorkspaceDocumentRow>(
            "INSERT INTO company_os.workspace_documents " +
            "(workspace_id, state, version, created_by_actor_id, updated_by_actor_id) " +
            "VALUES ($1::uuid, $2::jsonb, 1, $3::uuid, $3::uuid) " +
            "ON CONFLICT (workspace_id) DO NOTHING " +
            "RETURNING state, version, updated_at",
            [context.workspaceId, serialized, context.actorId],
          )
        : await client.query<WorkspaceDocumentRow>(
            "UPDATE company_os.workspace_documents " +
            "SET state = $2::jsonb, version = version + 1, " +
            "updated_by_actor_id = $3::uuid, updated_at = clock_timestamp() " +
            "WHERE workspace_id = $1::uuid AND version = $4 " +
            "RETURNING state, version, updated_at",
            [context.workspaceId, serialized, context.actorId, expectedVersion],
          );
      const row = result.rows[0];
      if (!row) return null;
      return {
        state: parseState(row.state),
        version: Number(row.version),
        updatedAt: timestamp(row.updated_at),
      };
    });
  }

  private assertFounder(context: FounderWorkspaceContext): void {
    if (!context || context.actorKind !== "founder") {
      throw new Error("Only the Founder can access the workspace document.");
    }
  }
}
