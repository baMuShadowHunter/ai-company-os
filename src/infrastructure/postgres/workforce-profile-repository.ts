import type { Pool, PoolClient } from "pg";
import type { WorkforceProfileRepositoryPort } from "../../application/workforce/workforce-profile-service.ts";
import type { WorkforceProfile, WorkforceRoleCharter, WorkforceProfileKind, WorkforceProfileRoleLevel, WorkforceProfileStatus, WorkforcePrincipalKind } from "../../domain/workforce-profile.ts";
import { withTenantTransaction } from "./tenant-transaction.ts";
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
interface ProfileRow { id:string; organizationId:string; name:string; title:string; departmentId:string; kind:string; roleLevel:string; reportsToProfileId:string|null; principalId:string|null; principalKind:string|null; status:string; charter:unknown; charterVersion:number; version:number; createdAt:Date|string; updatedAt:Date|string; }
interface MembershipRow { principalId:string; }
interface HierarchyRow { id:string; roleLevel:string; status:string; reportsToProfileId:string|null; }
interface VersionRow { charterVersion:number; }
export class WorkforceProfileNotActiveMemberError extends Error { constructor(){super("The acting principal and assigned principal must be active members of the workforce organization.");this.name="WorkforceProfileNotActiveMemberError";} }
export class WorkforceProfileManagerNotAvailableError extends Error { constructor(){super("A reporting manager must be an active executive or manager in the same organization, with no reporting cycle.");this.name="WorkforceProfileManagerNotAvailableError";} }
export class WorkforceProfileConflictError extends Error { constructor(){super("A workforce profile or principal assignment conflicts with an existing record.");this.name="WorkforceProfileConflictError";} }
function timestamp(value:Date|string):string { const date=value instanceof Date?value:new Date(value); if(!Number.isFinite(date.getTime())) throw new Error("PostgreSQL returned an invalid workforce profile timestamp."); return date.toISOString(); }
function parseCharter(value:unknown):WorkforceRoleCharter {
 if(typeof value==="string"){try{value=JSON.parse(value);}catch{throw new Error("PostgreSQL returned invalid workforce charter JSON.");}}
 if(!value||typeof value!=="object"||Array.isArray(value)) throw new Error("PostgreSQL returned an invalid workforce charter.");
 const c=value as Partial<WorkforceRoleCharter>;
 if(typeof c.mission!=="string"||typeof c.expertise!=="string"||typeof c.competencyLimits!=="string"||typeof c.deliverables!=="string"||typeof c.qualityStandards!=="string"||typeof c.decisionRights!=="string"||typeof c.successMeasures!=="string"||!Array.isArray(c.capabilities)||!c.capabilities.every(x=>typeof x==="string")) throw new Error("PostgreSQL returned an invalid workforce charter structure.");
 return {...c,capabilities:[...c.capabilities]} as WorkforceRoleCharter;
}
function toProfile(r:ProfileRow):WorkforceProfile {
 const kinds:readonly WorkforceProfileKind[]=["human","ai"], levels:readonly WorkforceProfileRoleLevel[]=["executive","manager","specialist"], statuses:readonly WorkforceProfileStatus[]=["planned","active","suspended","retired"], principalKinds:readonly WorkforcePrincipalKind[]=["human","agent"];
 if(!kinds.includes(r.kind as WorkforceProfileKind)||!levels.includes(r.roleLevel as WorkforceProfileRoleLevel)||!statuses.includes(r.status as WorkforceProfileStatus)||(r.principalKind!==null&&!principalKinds.includes(r.principalKind as WorkforcePrincipalKind))||(r.principalId===null)!==(r.principalKind===null)) throw new Error("PostgreSQL returned an invalid workforce profile enum or principal assignment.");
 return {id:r.id,organizationId:r.organizationId,name:r.name,title:r.title,departmentId:r.departmentId,kind:r.kind as WorkforceProfileKind,roleLevel:r.roleLevel as WorkforceProfileRoleLevel,reportsToProfileId:r.reportsToProfileId,principalId:r.principalId,principalKind:r.principalKind as WorkforcePrincipalKind|null,status:r.status as WorkforceProfileStatus,charter:parseCharter(r.charter),charterVersion:Number(r.charterVersion),version:Number(r.version),createdAt:timestamp(r.createdAt),updatedAt:timestamp(r.updatedAt)};
}
const columns=`id,organization_id AS "organizationId",name,title,department_id AS "departmentId",kind,role_level AS "roleLevel",reports_to_profile_id AS "reportsToProfileId",principal_id AS "principalId",principal_kind AS "principalKind",status,charter,charter_version AS "charterVersion",version,created_at AS "createdAt",updated_at AS "updatedAt"`;
function uniqueViolation(e:unknown):boolean{return !!e&&typeof e==="object"&&"code" in e&&e.code==="23505";}
/** Tenant-scoped adapter. Pool must authenticate as company_os_runtime. */
export class PostgresWorkforceProfileRepository implements WorkforceProfileRepositoryPort {
 private readonly pool:Pick<Pool,"connect">;
 constructor(pool:Pick<Pool,"connect">){this.pool=pool;}
 async create(profile:WorkforceProfile,actorPrincipalId:string):Promise<WorkforceProfile>{
  this.assertIdentity(profile.organizationId,profile.id,actorPrincipalId);
  try{return await withTenantTransaction(this.pool,profile.organizationId,async client=>{
   await this.lockHierarchy(client,profile.organizationId);
   await this.assertActiveMemberships(client,profile.organizationId,[actorPrincipalId,...(profile.principalId?[profile.principalId]:[])]);
   await this.assertReportingManager(client,profile.organizationId,profile.id,profile.reportsToProfileId);
   const inserted=await client.query<ProfileRow>(`INSERT INTO public.workforce_profiles(id,organization_id,name,title,department_id,kind,role_level,reports_to_profile_id,principal_id,principal_kind,status,charter,charter_version,version,created_at,updated_at)
    VALUES($1::uuid,$2::uuid,$3,$4,$5,$6,$7,$8::uuid,$9::uuid,$10,$11,$12::jsonb,$13,$14,$15::timestamptz,$16::timestamptz) RETURNING ${columns}`,
    [profile.id,profile.organizationId,profile.name,profile.title,profile.departmentId,profile.kind,profile.roleLevel,profile.reportsToProfileId,profile.principalId,profile.principalKind,profile.status,JSON.stringify(profile.charter),profile.charterVersion,profile.version,profile.createdAt,profile.updatedAt]);
   const row=inserted.rows[0];if(!row)throw new Error("Workforce profile insert returned no row.");
   await client.query(`INSERT INTO public.workforce_profile_charter_versions(organization_id,profile_id,charter_version,charter,changed_by_principal_id,changed_at) VALUES($1::uuid,$2::uuid,$3,$4::jsonb,$5::uuid,$6::timestamptz)`,[profile.organizationId,profile.id,profile.charterVersion,JSON.stringify(profile.charter),actorPrincipalId,profile.createdAt]);
   return toProfile(row);
  });}catch(e){if(uniqueViolation(e))throw new WorkforceProfileConflictError();throw e;}
 }
 async findById(organizationId:string,profileId:string):Promise<WorkforceProfile|null>{
  if(!UUID.test(organizationId)||!UUID.test(profileId))return null;
  return withTenantTransaction(this.pool,organizationId,async client=>{const r=await client.query<ProfileRow>(`SELECT ${columns} FROM public.workforce_profiles WHERE organization_id=$1::uuid AND id=$2::uuid`,[organizationId,profileId]);return r.rows[0]?toProfile(r.rows[0]):null;});
 }
 async list(organizationId:string):Promise<readonly WorkforceProfile[]>{
  if(!UUID.test(organizationId))return [];
  return withTenantTransaction(this.pool,organizationId,async client=>{const r=await client.query<ProfileRow>(`SELECT ${columns} FROM public.workforce_profiles WHERE organization_id=$1::uuid ORDER BY department_id,role_level,name,id`,[organizationId]);return r.rows.map(toProfile);});
 }
 async update(profile:WorkforceProfile,expectedVersion:number,actorPrincipalId:string):Promise<WorkforceProfile|null>{
  this.assertIdentity(profile.organizationId,profile.id,actorPrincipalId);
  if(!Number.isInteger(expectedVersion)||expectedVersion<0)throw new TypeError("A non-negative expected workforce profile version is required.");
  try{return await withTenantTransaction(this.pool,profile.organizationId,async client=>{
   await this.lockHierarchy(client,profile.organizationId);
   await this.assertActiveMemberships(client,profile.organizationId,[actorPrincipalId,...(profile.principalId?[profile.principalId]:[])]);
   const current=await client.query<VersionRow>(`SELECT charter_version AS "charterVersion" FROM public.workforce_profiles WHERE organization_id=$1::uuid AND id=$2::uuid AND version=$3 FOR UPDATE`,[profile.organizationId,profile.id,expectedVersion]);
   if(!current.rows[0])return null;
   await this.assertReportingManager(client,profile.organizationId,profile.id,profile.reportsToProfileId);
   const updated=await client.query<ProfileRow>(`UPDATE public.workforce_profiles SET name=$4,title=$5,department_id=$6,kind=$7,role_level=$8,reports_to_profile_id=$9::uuid,principal_id=$10::uuid,principal_kind=$11,status=$12,charter=$13::jsonb,charter_version=$14,version=$15,updated_at=$16::timestamptz WHERE organization_id=$1::uuid AND id=$2::uuid AND version=$3 RETURNING ${columns}`,
    [profile.organizationId,profile.id,expectedVersion,profile.name,profile.title,profile.departmentId,profile.kind,profile.roleLevel,profile.reportsToProfileId,profile.principalId,profile.principalKind,profile.status,JSON.stringify(profile.charter),profile.charterVersion,profile.version,profile.updatedAt]);
   const row=updated.rows[0];if(!row)return null;
   const oldCharterVersion=Number(current.rows[0].charterVersion);
   if(oldCharterVersion!==profile.charterVersion){
    if(profile.charterVersion!==oldCharterVersion+1)throw new Error("A workforce charter version must advance exactly once per revision.");
    await client.query(`INSERT INTO public.workforce_profile_charter_versions(organization_id,profile_id,charter_version,charter,changed_by_principal_id,changed_at) VALUES($1::uuid,$2::uuid,$3,$4::jsonb,$5::uuid,$6::timestamptz)`,[profile.organizationId,profile.id,profile.charterVersion,JSON.stringify(profile.charter),actorPrincipalId,profile.updatedAt]);
   }
   return toProfile(row);
  });}catch(e){if(uniqueViolation(e))throw new WorkforceProfileConflictError();throw e;}
 }
 private assertIdentity(org:string,id:string,actor:string):void{if(!UUID.test(org)||!UUID.test(id)||!UUID.test(actor))throw new TypeError("Valid organization, workforce profile and acting principal UUIDs are required.");}
 private async lockHierarchy(client:Pick<PoolClient,"query">,org:string):Promise<void>{await client.query("SELECT pg_advisory_xact_lock(hashtextextended($1,0))",[org]);}
 private async assertActiveMemberships(client:Pick<PoolClient,"query">,org:string,ids:readonly string[]):Promise<void>{
  const required=[...new Set(ids)];if(!required.length)return;
  const r=await client.query<MembershipRow>(`SELECT principal_id AS "principalId" FROM public.principal_memberships WHERE organization_id=$1::uuid AND principal_id=ANY($2::uuid[]) AND status='active' AND valid_from<=CURRENT_TIMESTAMP AND (valid_until IS NULL OR valid_until>CURRENT_TIMESTAMP) FOR SHARE`,[org,required]);
  const active=new Set(r.rows.map(x=>x.principalId));if(required.some(id=>!active.has(id)))throw new WorkforceProfileNotActiveMemberError();
 }
 private async assertReportingManager(client:Pick<PoolClient,"query">,org:string,profileId:string,managerId:string|null):Promise<void>{
  if(managerId===null)return;
  const r=await client.query<HierarchyRow>(`SELECT id,role_level AS "roleLevel",status,reports_to_profile_id AS "reportsToProfileId" FROM public.workforce_profiles WHERE organization_id=$1::uuid FOR SHARE`,[org]);
  const directory=new Map(r.rows.map(x=>[x.id,x]));const manager=directory.get(managerId);
  if(!manager||manager.status!=="active"||(manager.roleLevel!=="executive"&&manager.roleLevel!=="manager"))throw new WorkforceProfileManagerNotAvailableError();
  const visited=new Set<string>();let cursor:HierarchyRow|undefined=manager;
  while(cursor){if(cursor.id===profileId||visited.has(cursor.id))throw new WorkforceProfileManagerNotAvailableError();visited.add(cursor.id);cursor=cursor.reportsToProfileId?directory.get(cursor.reportsToProfileId):undefined;}
 }
}
