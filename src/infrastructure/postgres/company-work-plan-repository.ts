import type {Pool,PoolClient} from "pg";
import type {CompanyWorkPlanDraft,CompanyWorkPlanRepository} from "../../application/planning/manager-planning-service.ts";
import type {ProposedCompanyWorkPlan} from "../../domain/company-work-plan.ts";
import {withTenantTransaction} from "./tenant-transaction.ts";
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
interface PlanRow{id:string;organizationId:string;projectId:string;proposedByPrincipalId:string;managerProfileId:string;state:string;highRiskApprovalRequired:boolean;plan:unknown;createdAt:Date|string;}
interface MembershipRow{principalId:string;}
interface ProjectRow{id:string;}
interface ManagerRow{id:string;principalId:string;roleLevel:string;status:string;membershipStatus:string;membershipValidFrom:boolean;membershipValidUntil:boolean;}
export class CompanyWorkPlanConflictError extends Error{constructor(){super("A company work plan with this ID already exists in the organization.");this.name="CompanyWorkPlanConflictError";}}
export class CompanyWorkPlanProjectUnavailableError extends Error{constructor(){super("The plan project must be active in the same organization.");this.name="CompanyWorkPlanProjectUnavailableError";}}
export class CompanyWorkPlanManagerUnavailableError extends Error{constructor(){super("The proposing principal must be the active canonical principal assigned to an active executive or manager profile.");this.name="CompanyWorkPlanManagerUnavailableError";}}
export class CompanyWorkPlanInvalidDraftError extends Error{constructor(){super("The proposed company work plan does not match its trusted draft envelope or approval requirements.");this.name="CompanyWorkPlanInvalidDraftError";}}
function time(v:Date|string):string{const d=v instanceof Date?v:new Date(v);if(!Number.isFinite(d.getTime()))throw new Error("PostgreSQL returned an invalid company work plan timestamp.");return d.toISOString();}
function parsePlan(v:unknown):ProposedCompanyWorkPlan{
 if(typeof v==="string"){try{v=JSON.parse(v);}catch{throw new Error("PostgreSQL returned invalid company work plan JSON.");}}
 if(!v||typeof v!=="object"||Array.isArray(v))throw new Error("PostgreSQL returned an invalid company work plan.");
 const p=v as ProposedCompanyWorkPlan;
 if(typeof p.id!=="string"||typeof p.goal!=="string"||typeof p.proposingManagerProfileId!=="string"||!Array.isArray(p.workItems))throw new Error("PostgreSQL returned an invalid company work plan structure.");
 return p;
}
const columns=`id,organization_id AS "organizationId",project_id AS "projectId",proposed_by_principal_id AS "proposedByPrincipalId",manager_profile_id AS "managerProfileId",state,high_risk_approval_required AS "highRiskApprovalRequired",plan,created_at AS "createdAt"`;
function unique(e:unknown):boolean{return !!e&&typeof e==="object"&&"code" in e&&e.code==="23505";}
function toDraft(r:PlanRow):CompanyWorkPlanDraft{
 if(r.state!=="awaiting_ceo_review")throw new Error("PostgreSQL returned an unsupported company work plan state.");
 return{id:r.id,organizationId:r.organizationId,projectId:r.projectId,proposedByPrincipalId:r.proposedByPrincipalId,managerProfileId:r.managerProfileId,state:"awaiting_ceo_review",highRiskApprovalRequired:r.highRiskApprovalRequired,plan:parsePlan(r.plan),createdAt:time(r.createdAt)};
}
export class PostgresCompanyWorkPlanRepository implements CompanyWorkPlanRepository{
 private readonly pool:Pick<Pool,"connect">;
 constructor(pool:Pick<Pool,"connect">){this.pool=pool;}
 async createDraft(draft:CompanyWorkPlanDraft):Promise<CompanyWorkPlanDraft>{
  this.assertEnvelope(draft);
  try{return await withTenantTransaction(this.pool,draft.organizationId,async client=>{
   await this.assertActiveActor(client,draft.organizationId,draft.proposedByPrincipalId);
   await this.assertActiveProject(client,draft.organizationId,draft.projectId);
   await this.assertManager(client,draft.organizationId,draft.managerProfileId,draft.proposedByPrincipalId);
   const inserted=await client.query<PlanRow>(`INSERT INTO public.company_work_plans(id,organization_id,project_id,proposed_by_principal_id,manager_profile_id,state,high_risk_approval_required,plan,version,created_at)
    VALUES($1::uuid,$2::uuid,$3::uuid,$4::uuid,$5::uuid,'awaiting_ceo_review',$6,$7::jsonb,0,$8::timestamptz) RETURNING ${columns}`,
    [draft.id,draft.organizationId,draft.projectId,draft.proposedByPrincipalId,draft.managerProfileId,draft.highRiskApprovalRequired,JSON.stringify(draft.plan),draft.createdAt]);
   const row=inserted.rows[0];if(!row)throw new Error("Company work plan insert returned no row.");
   await client.query(`INSERT INTO public.company_work_plan_history(organization_id,plan_id,version,snapshot,event_type,changed_by_principal_id,changed_at)
    VALUES($1::uuid,$2::uuid,0,$3::jsonb,'plan.proposed',$4::uuid,$5::timestamptz)`,
    [draft.organizationId,draft.id,JSON.stringify(draft),draft.proposedByPrincipalId,draft.createdAt]);
   return toDraft(row);
  });}catch(e){if(unique(e))throw new CompanyWorkPlanConflictError();throw e;}
 }
 async findById(org:string,id:string):Promise<CompanyWorkPlanDraft|null>{
  if(!UUID.test(org)||!UUID.test(id))return null;
  return withTenantTransaction(this.pool,org,async client=>{const r=await client.query<PlanRow>(`SELECT ${columns} FROM public.company_work_plans WHERE organization_id=$1::uuid AND id=$2::uuid`,[org,id]);return r.rows[0]?toDraft(r.rows[0]):null;});
 }
 async listForProject(org:string,projectId:string):Promise<readonly CompanyWorkPlanDraft[]>{
  if(!UUID.test(org)||!UUID.test(projectId))return[];
  return withTenantTransaction(this.pool,org,async client=>{const r=await client.query<PlanRow>(`SELECT ${columns} FROM public.company_work_plans WHERE organization_id=$1::uuid AND project_id=$2::uuid ORDER BY created_at DESC,id DESC`,[org,projectId]);return r.rows.map(toDraft);});
 }
 private assertEnvelope(d:CompanyWorkPlanDraft):void{
  if(!d||!UUID.test(d.id)||!UUID.test(d.organizationId)||!UUID.test(d.projectId)||!UUID.test(d.proposedByPrincipalId)||!UUID.test(d.managerProfileId)||d.state!=="awaiting_ceo_review"||!Number.isFinite(Date.parse(d.createdAt)))throw new TypeError("A valid tenant-scoped CEO-review plan draft is required.");
  const p=d.plan;
  if(!p||p.id!==d.id||p.proposingManagerProfileId!==d.managerProfileId||typeof p.goal!=="string"||!p.goal.trim()||!Array.isArray(p.workItems)||p.workItems.length===0)throw new CompanyWorkPlanInvalidDraftError();
  const highRisk=p.workItems.some(item=>item.riskLevel==="high");
  const approval=p.workItems.some(item=>item.requiresCeoApproval===true);
  if(highRisk&&p.workItems.some(item=>item.riskLevel==="high"&&!item.requiresCeoApproval))throw new CompanyWorkPlanInvalidDraftError();
  if(d.highRiskApprovalRequired!==approval)throw new CompanyWorkPlanInvalidDraftError();
 }
 private async assertActiveActor(client:Pick<PoolClient,"query">,org:string,actor:string):Promise<void>{
  const r=await client.query<MembershipRow>(`SELECT principal_id AS "principalId" FROM public.principal_memberships WHERE organization_id=$1::uuid AND principal_id=$2::uuid AND status='active' AND valid_from<=CURRENT_TIMESTAMP AND (valid_until IS NULL OR valid_until>CURRENT_TIMESTAMP) FOR SHARE`,[org,actor]);
  if(!r.rows[0])throw new CompanyWorkPlanManagerUnavailableError();
 }
 private async assertActiveProject(client:Pick<PoolClient,"query">,org:string,project:string):Promise<void>{
  const r=await client.query<ProjectRow>(`SELECT id FROM public.projects WHERE organization_id=$1::uuid AND id=$2::uuid AND status='active' FOR SHARE`,[org,project]);
  if(!r.rows[0])throw new CompanyWorkPlanProjectUnavailableError();
 }
 private async assertManager(client:Pick<PoolClient,"query">,org:string,managerId:string,actor:string):Promise<void>{
  const r=await client.query<ManagerRow>(`SELECT wp.id,wp.principal_id AS "principalId",wp.role_level AS "roleLevel",wp.status,pm.status AS "membershipStatus",(pm.valid_from<=CURRENT_TIMESTAMP) AS "membershipValidFrom",(pm.valid_until IS NULL OR pm.valid_until>CURRENT_TIMESTAMP) AS "membershipValidUntil"
   FROM public.workforce_profiles wp JOIN public.principal_memberships pm ON pm.organization_id=wp.organization_id AND pm.principal_id=wp.principal_id
   WHERE wp.organization_id=$1::uuid AND wp.id=$2::uuid FOR SHARE OF wp,pm`,[org,managerId]);
  const m=r.rows[0];if(!m||m.principalId!==actor||m.status!=="active"||m.membershipStatus!=="active"||!m.membershipValidFrom||!m.membershipValidUntil||(m.roleLevel!=="executive"&&m.roleLevel!=="manager"))throw new CompanyWorkPlanManagerUnavailableError();
 }
}
