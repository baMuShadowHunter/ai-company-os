import type { Pool, PoolClient } from "pg";

export type TenantQueryClient = Pick<PoolClient, "query">;
export type TenantTransactionWork<T> = (client: TenantQueryClient) => Promise<T>;
export interface TenantTransactionOptions {
  readonly isolationLevel?: "read committed" | "repeatable read" | "serializable";
  readonly readOnly?: boolean;
  /** Set only from a verified server-side principal context for owner-scoped RLS. */
  readonly principalId?: string;
}

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export class InvalidOrganizationIdError extends Error {
  constructor() {
    super("A valid organization UUID is required for a tenant transaction.");
    this.name = "InvalidOrganizationIdError";
  }
}

export class InvalidPrincipalIdError extends Error {
  constructor() {
    super("A valid principal UUID is required for an owner-scoped tenant transaction.");
    this.name = "InvalidPrincipalIdError";
  }
}

export class TransactionRollbackError extends Error {
  readonly originalError: unknown;
  readonly rollbackError: unknown;

  constructor(originalError: unknown, rollbackError: unknown) {
    super("The transaction failed and PostgreSQL rollback also failed.");
    this.name = "TransactionRollbackError";
    this.originalError = originalError;
    this.rollbackError = rollbackError;
  }
}

export class CommitOutcomeUnknownError extends Error {
  readonly originalError: unknown;

  constructor(originalError: unknown) {
    super("COMMIT did not return successfully; reconcile by command/idempotency ID before retrying.");
    this.name = "CommitOutcomeUnknownError";
    this.originalError = originalError;
  }
}

function toError(value: unknown): Error {
  return value instanceof Error ? value : new Error(String(value));
}

/**
 * Runs tenant-scoped work on one checked-out PostgreSQL client.
 *
 * organizationId must come from authenticated, server-side authorization
 * context. This function sets a transaction-local RLS context; it does not
 * authenticate the caller or authorize access to the requested organization.
 *
 * The callback must use only the supplied client and must not issue BEGIN,
 * COMMIT, ROLLBACK, release the client, or perform external network side effects.
 */
export async function withTenantTransaction<T>(
  pool: Pick<Pool, "connect">,
  organizationId: string,
  work: TenantTransactionWork<T>,
  options: TenantTransactionOptions = {},
): Promise<T> {
  if (typeof organizationId !== "string" || !UUID_PATTERN.test(organizationId)) {
    throw new InvalidOrganizationIdError();
  }
  if (typeof work !== "function") {
    throw new TypeError("Tenant transaction work callback is required.");
  }
  if (options.principalId !== undefined && (typeof options.principalId !== "string" || !UUID_PATTERN.test(options.principalId))) {
    throw new InvalidPrincipalIdError();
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
      await client.query("SET TRANSACTION ISOLATION LEVEL " + isolationLevel.toUpperCase() + (options.readOnly ? " READ ONLY" : ""));
    }

    await client.query("SET LOCAL ROLE company_os_runtime");

    await client.query(
      "SELECT set_config('app.organization_id', $1, true)",
      [organizationId],
    );
    if (options.principalId !== undefined) {
      await client.query(
        "SELECT set_config('app.principal_id', $1, true)",
        [options.principalId],
      );
    }

    phase = "work";
    const result = await work(client);

    phase = "commit";
    await client.query("COMMIT");
    transactionOpen = false;

    return result;
  } catch (originalError) {
    if (phase === "commit") {
      // A failed COMMIT response can be ambiguous. Do not try to replay work
      // or return this connection to the pool as if the outcome were known.
      releaseError = toError(originalError);
      throw new CommitOutcomeUnknownError(originalError);
    }

    if (transactionOpen) {
      try {
        await client.query("ROLLBACK");
        transactionOpen = false;
      } catch (rollbackError) {
        releaseError = toError(rollbackError);
        throw new TransactionRollbackError(originalError, rollbackError);
      }
    }

    throw originalError;
  } finally {
    client.release(releaseError);
  }
}
