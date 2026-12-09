import type { Pool, PoolClient } from "pg";

export type FounderActorKind = "founder" | "ai_employee" | "system";

export interface FounderWorkspaceContext {
  readonly workspaceId: string;
  readonly actorId: string;
  readonly actorKind: FounderActorKind;
}

export type FounderWorkspaceQueryClient = Pick<PoolClient, "query">;
export type FounderWorkspaceTransactionWork<T> = (client: FounderWorkspaceQueryClient) => Promise<T>;

export interface FounderWorkspaceTransactionOptions {
  readonly isolationLevel?: "read committed" | "repeatable read" | "serializable";
  readonly readOnly?: boolean;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ACTOR_KINDS = new Set<FounderActorKind>(["founder", "ai_employee", "system"]);

export class InvalidFounderWorkspaceContextError extends Error {
  constructor(message = "A valid server-derived Founder workspace and actor context is required.") {
    super(message);
    this.name = "InvalidFounderWorkspaceContextError";
  }
}

export class FounderWorkspaceTransactionRollbackError extends Error {
  readonly originalError: unknown;
  readonly rollbackError: unknown;

  constructor(originalError: unknown, rollbackError: unknown) {
    super("The Founder workspace transaction failed and PostgreSQL rollback also failed.");
    this.name = "FounderWorkspaceTransactionRollbackError";
    this.originalError = originalError;
    this.rollbackError = rollbackError;
  }
}

export class FounderWorkspaceCommitOutcomeUnknownError extends Error {
  readonly originalError: unknown;

  constructor(originalError: unknown) {
    super("COMMIT did not return successfully; reconcile by command/idempotency ID before retrying.");
    this.name = "FounderWorkspaceCommitOutcomeUnknownError";
    this.originalError = originalError;
  }
}

function toError(value: unknown): Error {
  return value instanceof Error ? value : new Error(String(value));
}

/**
 * Runs a single-workspace operation with transaction-local workspace and actor
 * context. The context must be resolved by the server through the private
 * bootstrap function; never populate it from request headers or request bodies.
 *
 * The callback must use only the supplied client and must not issue transaction
 * control statements, release the client, or perform external side effects.
 */
export async function withFounderWorkspaceTransaction<T>(
  pool: Pick<Pool, "connect">,
  context: FounderWorkspaceContext,
  work: FounderWorkspaceTransactionWork<T>,
  options: FounderWorkspaceTransactionOptions = {},
): Promise<T> {
  if (
    !context ||
    typeof context !== "object" ||
    !UUID.test(context.workspaceId) ||
    !UUID.test(context.actorId) ||
    !ACTOR_KINDS.has(context.actorKind)
  ) {
    throw new InvalidFounderWorkspaceContextError();
  }
  if (typeof work !== "function") {
    throw new TypeError("Founder workspace transaction work callback is required.");
  }

  const isolationLevel = options.isolationLevel ?? "read committed";
  if (!["read committed", "repeatable read", "serializable"].includes(isolationLevel)) {
    throw new TypeError("A supported PostgreSQL transaction isolation level is required.");
  }

  const client = await pool.connect();
  let transactionOpen = false;
  let phase: "begin" | "work" | "commit" = "begin";
  let releaseError: Error | undefined;

  try {
    await client.query("BEGIN");
    transactionOpen = true;

    if (options.isolationLevel || options.readOnly) {
      await client.query(
        "SET TRANSACTION ISOLATION LEVEL " +
          isolationLevel.toUpperCase() +
          (options.readOnly ? " READ ONLY" : ""),
      );
    }

    await client.query("SET LOCAL ROLE company_os_runtime");
    await client.query(
      "SELECT set_config('app.workspace_id', $1, true)",
      [context.workspaceId],
    );
    await client.query(
      "SELECT set_config('app.actor_id', $1, true)",
      [context.actorId],
    );
    await client.query(
      "SELECT set_config('app.actor_kind', $1, true)",
      [context.actorKind],
    );

    phase = "work";
    const result = await work(client);

    phase = "commit";
    await client.query("COMMIT");
    transactionOpen = false;
    return result;
  } catch (originalError) {
    if (phase === "commit") {
      releaseError = toError(originalError);
      throw new FounderWorkspaceCommitOutcomeUnknownError(originalError);
    }

    if (transactionOpen) {
      try {
        await client.query("ROLLBACK");
        transactionOpen = false;
      } catch (rollbackError) {
        releaseError = toError(rollbackError);
        throw new FounderWorkspaceTransactionRollbackError(originalError, rollbackError);
      }
    }

    throw originalError;
  } finally {
    client.release(releaseError);
  }
}
