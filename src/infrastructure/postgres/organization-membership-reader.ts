import type { Pool, PoolClient } from "pg";
import type { VerifiedMembership } from "../../application/identity/organization-context.ts";
import type { OrganizationMembershipReader } from "../../application/identity/organization-context-service.ts";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

interface MembershipRow { readonly principalId: string; readonly organizationId: string; readonly status: string; }
interface OrganizationMembershipRow { readonly organizationId: string; readonly slug: string; readonly displayName: string; readonly status: string; }

export class InvalidIdentityLookupScopeError extends Error {
  constructor() {
    super("A valid principal UUID and organization UUID are required.");
    this.name = "InvalidIdentityLookupScopeError";
  }
}

export class IdentityLookupRollbackError extends Error {
  readonly originalError: unknown;
  readonly rollbackError: unknown;

  constructor(originalError: unknown, rollbackError: unknown) {
    super("The identity lookup failed and its PostgreSQL rollback also failed.");
    this.name = "IdentityLookupRollbackError";
    this.originalError = originalError;
    this.rollbackError = rollbackError;
  }
}

export class IdentityLookupCommitOutcomeUnknownError extends Error {
  readonly originalError: unknown;

  constructor(originalError: unknown) {
    super("The read-only identity lookup transaction did not confirm COMMIT.");
    this.name = "IdentityLookupCommitOutcomeUnknownError";
    this.originalError = originalError;
  }
}

function toError(value: unknown): Error {
  return value instanceof Error ? value : new Error(String(value));
}

function isMembershipStatus(value: string): value is VerifiedMembership["status"] {
  return value === "active" || value === "suspended" || value === "revoked";
}

/**
 * PostgreSQL adapter for the identity-only membership lookup pool.
 *
 * The supplied pool must authenticate as the restricted backend login, which is a
 * member of the identity reader role. This adapter switches to that role and can read only
 * principal_memberships rows selected by its transaction-local verified
 * principal context.
 */
export class PostgresOrganizationMembershipReader
  implements OrganizationMembershipReader
{
  private readonly pool: Pick<Pool, "connect">;

  constructor(pool: Pick<Pool, "connect">) {
    this.pool = pool;
  }

  async findForPrincipalInOrganization(
    principalId: string,
    organizationId: string,
  ): Promise<readonly VerifiedMembership[]> {
    if (
      typeof principalId !== "string" ||
      !UUID_PATTERN.test(principalId) ||
      typeof organizationId !== "string" ||
      !UUID_PATTERN.test(organizationId)
    ) {
      throw new InvalidIdentityLookupScopeError();
    }

    const client: PoolClient = await this.pool.connect();
    let transactionOpen = false;
    let phase: "begin" | "lookup" | "commit" = "begin";
    let releaseError: Error | undefined;

    try {
      await client.query("BEGIN READ ONLY");
      transactionOpen = true;
      await client.query("SET LOCAL ROLE company_identity_reader");

      await client.query(
        "SELECT set_config('app.authenticated_principal_id', $1, true)",
        [principalId],
      );

      phase = "lookup";
      const result = await client.query<MembershipRow>(
        `SELECT
           principal_id AS "principalId",
           organization_id AS "organizationId",
           status
         FROM public.principal_memberships
         WHERE principal_id = $1::uuid
           AND organization_id = $2::uuid
           AND (
             status <> 'active'
             OR (
               valid_from <= CURRENT_TIMESTAMP
               AND (valid_until IS NULL OR valid_until > CURRENT_TIMESTAMP)
             )
           )`,
        [principalId, organizationId],
      );

      const memberships = result.rows.map((row): VerifiedMembership => {
        if (!isMembershipStatus(row.status)) {
          throw new Error("The membership store returned an unknown status.");
        }
        return {
          principalId: row.principalId,
          organizationId: row.organizationId,
          status: row.status,
        };
      });

      phase = "commit";
      await client.query("COMMIT");
      transactionOpen = false;
      return memberships;
    } catch (originalError) {
      if (phase === "commit") {
        releaseError = toError(originalError);
        throw new IdentityLookupCommitOutcomeUnknownError(originalError);
      }

      if (transactionOpen) {
        try {
          await client.query("ROLLBACK");
          transactionOpen = false;
        } catch (rollbackError) {
          releaseError = toError(rollbackError);
          throw new IdentityLookupRollbackError(originalError, rollbackError);
        }
      }

      throw originalError;
    } finally {
      client.release(releaseError);
    }
  }
  async listForPrincipal(principalId: string): Promise<readonly import("../../application/identity/organization-context-service.ts").OrganizationMembershipSummary[]> {
    if(typeof principalId!=="string"||!UUID_PATTERN.test(principalId))throw new InvalidIdentityLookupScopeError();
    const client:PoolClient=await this.pool.connect();let transactionOpen=false;let phase:"begin"|"lookup"|"commit"="begin";let releaseError:Error|undefined;
    try{
      await client.query("BEGIN READ ONLY");transactionOpen=true;await client.query("SET LOCAL ROLE company_identity_reader");
      await client.query("SELECT set_config('app.authenticated_principal_id',$1,true)",[principalId]);phase="lookup";
      const result=await client.query<OrganizationMembershipRow>(`SELECT membership.organization_id AS "organizationId",organization.slug,organization.display_name AS "displayName",membership.status
        FROM public.principal_memberships AS membership JOIN public.organizations AS organization ON organization.id=membership.organization_id
        WHERE membership.principal_id=$1::uuid AND membership.status='active' AND membership.valid_from<=CURRENT_TIMESTAMP
        AND (membership.valid_until IS NULL OR membership.valid_until>CURRENT_TIMESTAMP)
        ORDER BY organization.display_name ASC,organization.slug ASC`,[principalId]);
      const organizations=result.rows.map(row=>{
        if(row.status!=="active"||!UUID_PATTERN.test(row.organizationId)||!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(row.slug)||typeof row.displayName!=="string"||!row.displayName.trim())throw new Error("The organization membership store returned an invalid active organization.");
        return{organizationId:row.organizationId,slug:row.slug,displayName:row.displayName,status:"active" as const};
      });
      phase="commit";await client.query("COMMIT");transactionOpen=false;return organizations;
    }catch(originalError){
      if(phase==="commit"){releaseError=toError(originalError);throw new IdentityLookupCommitOutcomeUnknownError(originalError);}
      if(transactionOpen){try{await client.query("ROLLBACK");transactionOpen=false;}catch(rollbackError){releaseError=toError(rollbackError);throw new IdentityLookupRollbackError(originalError,rollbackError);}}
      throw originalError;
    }finally{client.release(releaseError);}
  }

}
