import type { Pool } from "pg";
import type { FounderWorkspaceContextProviderPort } from "../../application/identity/founder-workspace-context-provider.ts";
import type { FounderWorkspaceContext } from "../../domain/founder-workspace.ts";

interface FounderContextRow {
  readonly workspace_id: unknown;
  readonly founder_actor_id: unknown;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Resolves the singleton Founder workspace from the private database bootstrap
 * function. The SQL login can execute this function but cannot read the private
 * workspace or actor tables directly.
 */
export class PostgresFounderWorkspaceContextProvider implements FounderWorkspaceContextProviderPort {
  private readonly pool: Pick<Pool, "query">;

  constructor(pool: Pick<Pool, "query">) {
    this.pool = pool;
  }

  async load(): Promise<FounderWorkspaceContext> {
    const result = await this.pool.query<FounderContextRow>(
      "SELECT workspace_id, founder_actor_id FROM company_os.bootstrap_founder_context()",
    );
    if (result.rows.length !== 1) {
      throw new Error("The Founder workspace bootstrap must return exactly one active Founder context.");
    }

    const row = result.rows[0];
    if (
      typeof row.workspace_id !== "string" ||
      !UUID.test(row.workspace_id) ||
      typeof row.founder_actor_id !== "string" ||
      !UUID.test(row.founder_actor_id)
    ) {
      throw new Error("The Founder workspace bootstrap returned invalid identifiers.");
    }

    return {
      workspaceId: row.workspace_id,
      actorId: row.founder_actor_id,
      actorKind: "founder",
    };
  }
}
