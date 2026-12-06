import type { Pool, PoolClient } from "pg";
import type { DepartmentRepositoryPort } from "../../application/departments/department-service.ts";
import { DepartmentConflictError, DepartmentHasActiveWorkError, DepartmentManagerNotAvailableError, DepartmentParentNotAvailableError } from "../../application/departments/department-service.ts";
import type { Department, DepartmentStatus } from "../../domain/department.ts";
import { withTenantTransaction } from "./tenant-transaction.ts";
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
interface DepartmentRow { id:string;organizationId:string;name:string;purpose:string;parentDepartmentId:string|null;managerProfileId:string|null;status:string;version:number;createdAt:Date|string;updatedAt:Date|string; }
interface HierarchyRow { id:string;parentDepartmentId:string|null;status:string; }
interface ManagerRow { id:string;departmentId:string;roleLevel:string;status:string;membershipStatus:string;membershipValidFrom:boolean;membershipValidUntil:boolean; }
function time(v:Date|string):string{const d=v instanceof Date?v:new Date(v);if(!Number.isFinite(d.getTime()))throw new Error("PostgreSQL returned an invalid department timestamp.");return d.toISOString();}
function toDepartment(r:DepartmentRow):Department{if(r.status!=="active"&&r.status!=="archived")throw new Error("PostgreSQL returned an unknown department status.");return{id:r.id,organizationId:r.organizationId,name:r.name,purpose:r.purpose,parentDepartmentId:r.parentDepartmentId,managerProfileId:r.managerProfileId,status:r.status as DepartmentStatus,version:Number(r.version),createdAt:time(r.createdAt),updatedAt:time(r.updatedAt)};}
const columns=`id,organization_id AS "organizationId",name,purpose,parent_department_id AS "parentDepartmentId",manager_profile_id AS "managerProfileId",status,version,created_at AS "createdAt",updated_at AS "updatedAt"`;
function unique(e:unknown):boolean{return !!e&&typeof e==="object"&&"code" in e&&e.code==="23505";}
export class PostgresDepartmentRepository implements DepartmentRepositoryPort{
 private readonly pool:Pick<Pool,"connect">;
 constructor(pool:Pick<Pool,"connect">){this.pool=pool;}
 async create(department:Department,actorPrincipalId:string):Promise<Department>{
  this.assertIdentity(department.organizationId,actorPrincipalId);
  try{return await withTenantTransaction(this.pool,department.organizationId,async client=>{
   await this.lock(client,department.organizationId);await this.assertActor(client,department.organizationId,actorPrincipalId);
   await this.assertParent(client,department.organizationId,department.id,department.parentDepartmentId);
   await this.assertManager(client,department.organizationId,department.id,department.managerProfileId);
   const inserted=await client.query<DepartmentRow>(`INSERT INTO public.departments(id,organization_id,name,purpose,parent_department_id,manager_profile_id,status,version,created_at,updated_at)
    VALUES($1,$2::uuid,$3,$4,$5,$6::uuid,$7,$8,$9::timestamptz,$10::timestamptz) RETURNING ${columns}`,
    [department.id,department.organizationId,department.name,department.purpose,department.parentDepartmentId,department.managerProfileId,department.status,department.version,department.createdAt,department.updatedAt]);
   const row=inserted.rows[0];if(!row)throw new Error("Department insert returned no row.");
   await this.appendHistory(client,department,actorPrincipalId,"department.created");
   return toDepartment(row);
  });}catch(e){if(unique(e))throw new DepartmentConflictError();throw e;}
 }
 async findById(org:string,id:string):Promise<Department|null>{
  if(!UUID.test(org)||typeof id!=="string"||!id.trim())return null;
  return withTenantTransaction(this.pool,org,async client=>{const r=await client.query<DepartmentRow>(`SELECT ${columns} FROM public.departments WHERE organization_id=$1::uuid AND id=$2`,[org,id]);return r.rows[0]?toDepartment(r.rows[0]):null;});
 }
 async list(org:string):Promise<readonly Department[]>{
  if(!UUID.test(org))return[];
  return withTenantTransaction(this.pool,org,async client=>{const r=await client.query<DepartmentRow>(`SELECT ${columns} FROM public.departments WHERE organization_id=$1::uuid ORDER BY name,id`,[org]);return r.rows.map(toDepartment);});
 }
 async update(department:Department,expectedVersion:number,actorPrincipalId:string):Promise<Department|null>{
  this.assertIdentity(department.organizationId,actorPrincipalId);
  if(!Number.isInteger(expectedVersion)||expectedVersion<0)throw new TypeError("A non-negative expected department version is required.");
  return withTenantTransaction(this.pool,department.organizationId,async client=>{
   await this.lock(client,department.organizationId);await this.assertActor(client,department.organizationId,actorPrincipalId);
   const current=await client.query<{version:number}>(`SELECT version FROM public.departments WHERE organization_id=$1::uuid AND id=$2 AND version=$3 FOR UPDATE`,[department.organizationId,department.id,expectedVersion]);
   if(!current.rows[0])return null;
   await this.assertParent(client,department.organizationId,department.id,department.parentDepartmentId);
   await this.assertManager(client,department.organizationId,department.id,department.managerProfileId);
   if(department.status==="archived"){
    const activeProfiles=await client.query(`SELECT 1 FROM public.workforce_profiles WHERE organization_id=$1::uuid AND department_id=$2 AND status='active' LIMIT 1`,[department.organizationId,department.id]);
    const activeChildren=await client.query(`SELECT 1 FROM public.departments WHERE organization_id=$1::uuid AND parent_department_id=$2 AND status='active' LIMIT 1`,[department.organizationId,department.id]);
    if(activeProfiles.rowCount||activeChildren.rowCount)throw new DepartmentHasActiveWorkError();
   }
   const updated=await client.query<DepartmentRow>(`UPDATE public.departments SET name=$4,purpose=$5,parent_department_id=$6,manager_profile_id=$7::uuid,status=$8,version=$9,updated_at=$10::timestamptz WHERE organization_id=$1::uuid AND id=$2 AND version=$3 RETURNING ${columns}`,
    [department.organizationId,department.id,expectedVersion,department.name,department.purpose,department.parentDepartmentId,department.managerProfileId,department.status,department.version,department.updatedAt]);
   const row=updated.rows[0];if(!row)return null;
   await this.appendHistory(client,department,actorPrincipalId,"department.updated");
   return toDepartment(row);
  });
 }
 private assertIdentity(org:string,actor:string):void{if(!UUID.test(org)||!UUID.test(actor))throw new TypeError("Valid organization and acting principal UUIDs are required.");}
 private async lock(client:Pick<PoolClient,"query">,org:string):Promise<void>{await client.query("SELECT pg_advisory_xact_lock(hashtextextended($1,1))",[org]);}
 private async assertActor(client:Pick<PoolClient,"query">,org:string,actor:string):Promise<void>{
  const r=await client.query<MembershipRow>(`SELECT principal_id AS "principalId" FROM public.principal_memberships WHERE organization_id=$1::uuid AND principal_id=$2::uuid AND status='active' AND valid_from<=CURRENT_TIMESTAMP AND (valid_until IS NULL OR valid_until>CURRENT_TIMESTAMP) FOR SHARE`,[org,actor]);
  if(!r.rows[0])throw new Error("The acting principal must be an active member of the department organization.");
 }
 private async assertParent(client:Pick<PoolClient,"query">,org:string,id:string,parentId:string|null):Promise<void>{
  if(parentId===null)return;
  const r=await client.query<HierarchyRow>(`SELECT id,parent_department_id AS "parentDepartmentId",status FROM public.departments WHERE organization_id=$1::uuid FOR SHARE`,[org]);
  const map=new Map(r.rows.map(x=>[x.id,x]));const parent=map.get(parentId);
  if(!parent||parent.status!=="active")throw new DepartmentParentNotAvailableError();
  const seen=new Set<string>();let cursor:HierarchyRow|undefined=parent;
  while(cursor){if(cursor.id===id||seen.has(cursor.id))throw new DepartmentParentNotAvailableError();seen.add(cursor.id);cursor=cursor.parentDepartmentId?map.get(cursor.parentDepartmentId):undefined;}
 }
 private async assertManager(client:Pick<PoolClient,"query">,org:string,departmentId:string,managerId:string|null):Promise<void>{
  if(managerId===null)return;
  const principal=await client.query<{principalId:string}>(`SELECT principal_id AS "principalId" FROM public.workforce_profiles WHERE organization_id=$1::uuid AND id=$2::uuid`,[org,managerId]);
  const principalId=principal.rows[0]?.principalId;
  if(!principalId)throw new DepartmentManagerNotAvailableError();
  const membership=await client.query<{principalIds:string[]}>(`SELECT public.company_os_lock_active_tenant_principals($1::uuid,$2::uuid[]) AS "principalIds"`,[org,[principalId]]);
  if(!membership.rows[0]?.principalIds?.includes(principalId))throw new DepartmentManagerNotAvailableError();
  const r=await client.query<ManagerRow>(`SELECT wp.id,wp.department_id AS "departmentId",wp.role_level AS "roleLevel",wp.status,pm.status AS "membershipStatus",(pm.valid_from<=CURRENT_TIMESTAMP) AS "membershipValidFrom",(pm.valid_until IS NULL OR pm.valid_until>CURRENT_TIMESTAMP) AS "membershipValidUntil" FROM public.workforce_profiles wp JOIN public.principal_memberships pm ON pm.organization_id=wp.organization_id AND pm.principal_id=wp.principal_id WHERE wp.organization_id=$1::uuid AND wp.id=$2::uuid AND wp.principal_id=$3::uuid FOR SHARE OF wp`,[org,managerId,principalId]);
  const m=r.rows[0];if(!m||m.departmentId!==departmentId||m.status!=="active"||m.membershipStatus!=="active"||!m.membershipValidFrom||!m.membershipValidUntil||(m.roleLevel!=="executive"&&m.roleLevel!=="manager"))throw new DepartmentManagerNotAvailableError();
 }
 private async appendHistory(client:Pick<PoolClient,"query">,d:Department,actor:string,eventType:string):Promise<void>{
  await client.query(`INSERT INTO public.department_history(organization_id,department_id,version,snapshot,event_type,changed_by_principal_id,changed_at)
   VALUES($1::uuid,$2,$3,$4::jsonb,$5,$6::uuid,$7::timestamptz)`,[d.organizationId,d.id,d.version,JSON.stringify(d),eventType,actor,d.updatedAt]);
 }
}
