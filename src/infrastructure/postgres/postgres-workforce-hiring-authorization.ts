import type { Pool } from "pg";
import type { WorkforceHiringAuthorizationPort, WorkforceHiringPermission } from "../../application/workforce/workforce-hiring-service.ts";
import { withTenantTransaction } from "./tenant-transaction.ts";
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const PERMISSION=/^[a-z][a-z0-9]*(?:[._-][a-z0-9]+)*$/;
interface DecisionRow{readonly allowed:boolean;}
/**
 * Resolves organization-wide workforce-hiring permissions from current database state.
 * This adapter intentionally has no cache: role or membership revocation takes effect on the next check.
 * Resource-specific grants are a separate policy path and are not inferred from a job title.
 */
export class PostgresWorkforceHiringAuthorization implements WorkforceHiringAuthorizationPort{
 private readonly pool:Pick<Pool,"connect">;
 constructor(pool:Pick<Pool,"connect">){this.pool=pool;}
 async isAllowed(input:{readonly actorPrincipalId:string;readonly organizationId:string;readonly permission:WorkforceHiringPermission;readonly resourceId?:string}):Promise<boolean>{
  if(!input||!UUID.test(input.actorPrincipalId)||!UUID.test(input.organizationId)||!PERMISSION.test(input.permission))return false;
  return withTenantTransaction(this.pool,input.organizationId,async client=>{
   const result=await client.query<DecisionRow>(
    "SELECT EXISTS (SELECT 1 FROM public.principal_role_assignments a JOIN public.organization_role_permissions rp ON rp.organization_id=a.organization_id AND rp.role_id=a.role_id JOIN public.permission_catalog pc ON pc.permission_key=rp.permission_key JOIN public.principal_memberships m ON m.organization_id=a.organization_id AND m.principal_id=a.principal_id JOIN public.principals p ON p.id=a.principal_id WHERE a.organization_id=$1::uuid AND a.principal_id=$2::uuid AND rp.permission_key=$3 AND a.status='active' AND a.revoked_at IS NULL AND a.valid_from<=CURRENT_TIMESTAMP AND (a.valid_until IS NULL OR a.valid_until>CURRENT_TIMESTAMP) AND m.status='active' AND m.valid_from<=CURRENT_TIMESTAMP AND (m.valid_until IS NULL OR m.valid_until>CURRENT_TIMESTAMP) AND p.status='active') AS allowed",
    [input.organizationId,input.actorPrincipalId,input.permission],
   );
   return result.rows[0]?.allowed===true;
  });
 }
}
