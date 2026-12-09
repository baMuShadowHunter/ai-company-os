import type { Pool } from "pg";
import type { OwnerSessionRecord, OwnerSessionStore } from "../../application/identity/owner-session-service.ts";

interface SessionLookupRow { readonly active: boolean; }

/**
 * Stores only SHA-256 digests of random 256-bit session tokens. The raw token
 * is returned once to the HTTP adapter and is never persisted in PostgreSQL.
 * The table lives in a non-exposed schema and is accessible only to the
 * restricted server login.
 */
export class PostgresOwnerSessionStore implements OwnerSessionStore {
  private readonly pool: Pick<Pool, "query">;

  constructor(pool: Pick<Pool, "query">) {
    if (!pool || typeof pool.query !== "function") throw new TypeError("A PostgreSQL query pool is required.");
    this.pool = pool;
  }

  async create(record: OwnerSessionRecord): Promise<void> {
    await this.pool.query(
      `INSERT INTO app_private.owner_sessions (token_hash, created_at, expires_at)
       VALUES ($1, $2::timestamptz, $3::timestamptz)`,
      [record.tokenHash, record.createdAt, record.expiresAt],
    );
  }

  async isActive(tokenHash: string, now: string): Promise<boolean> {
    const result = await this.pool.query<SessionLookupRow>(
      `SELECT true AS active
       FROM app_private.owner_sessions
       WHERE token_hash = $1
         AND revoked_at IS NULL
         AND expires_at > $2::timestamptz
       LIMIT 1`,
      [tokenHash, now],
    );
    return result.rows.length === 1 && result.rows[0].active === true;
  }

  async revoke(tokenHash: string, now: string): Promise<void> {
    await this.pool.query(
      `UPDATE app_private.owner_sessions
       SET revoked_at = $2::timestamptz
       WHERE token_hash = $1 AND revoked_at IS NULL`,
      [tokenHash, now],
    );
  }

  async pruneExpired(now: string): Promise<void> {
    await this.pool.query(
      `DELETE FROM app_private.owner_sessions
       WHERE expires_at <= $1::timestamptz
          OR revoked_at <= $1::timestamptz - interval '30 days'`,
      [now],
    );
  }
}
