import type {Pool,PoolClient} from "pg";
import type {CompanyWorkPlanDraft,CompanyWorkPlanRepository} from "../../application/planning/manager-planning-service.ts";
import type {ProposedCompanyWorkPlan} from "../../domain/company-work-plan.ts";
import {
 decideCompanyWorkPlan,
 CompanyWorkPlanDecisionForbiddenError,
 CompanyWorkPlanInvalidTransitionError,
 CompanyWorkPlanNotFoundError,
 CompanyWorkPlanVersionConflictError,
 type CompanyWorkPlanDecision,
} from "../../domain/company-work-plan-decision.ts";
import {withTenantTransaction} from "./tenant-transaction.ts";
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
interface PlanRow {
 id:string;organizationId:string;projectId:string;proposedByPrincipalId:string;managerProfileId:string;
 state:string;version:number;highRiskApprovalRequired:boolean;plan:unknown;createdAt:Date|string;
 decisionOutcome:string|null;decidedByPrincipalId:string|null;decidedAt:Date|string|null;
 decisionReason:string|null;decisionFindings:unknown;
}
interface ProjectRow{id:string;}
interface ManagerRow{id:string;principalId:string;roleLevel:string;status:string;membershipStatus:string;membershipValidFrom:boolean;membershipValidUntil:boolean;}
export class CompanyWorkPlanConflictError extends Error{constructor(){super("A company work plan with this ID already exists in the organization.");this.name="CompanyWorkPlanConflictError";}}
export class CompanyWorkPlanProjectUnavailableError extends Error{constructor(){super("The plan project must be active in the same organization.");this.name="CompanyWorkPlanProjectUnavailableError";}}
export class CompanyWorkPlanManagerUnavailableError extends Error{constructor(){super("The proposing principal must be the active canonical principal assigned to an active executive or manager profile.");this.name="CompanyWorkPlanManagerUnavailableError";}}
export class CompanyWorkPlanInvalidDraftError extends Error{constructor(){super("The proposed company work plan does not match its trusted draft envelope or approval requirements.");this.name="CompanyWorkPlanInvalidDraftError";}}
function time(v:Date|string):string{const d=v instanceof Date?v:new Date(v);if(!Number.isFinite(d.getTime()))throw new Error("PostgreSQL returned an invalid company work plan timestamp.");return d.toISOString();}
function optionalTime(v:Date|string|null):string|null{return v===null?null:time(v);}
function parsePlan(v:unknown):ProposedCompanyWorkPlan{
 if(typeof v==="string"){try{v=JSON.parse(v);}catch{throw new Error("PostgreSQL returned invalid company work plan JSON.");}}
 if(!v||typeof v!=="object"||Array.isArray(v))throw new Error("PostgreSQL returned an invalid company work plan.");
 const p=v as ProposedCompanyWorkPlan;
 if(typeof p.id!=="string"||typeof p.goal!=="string"||typeof p.proposingManagerProfileId!=="string"||!Array.isArray(p.workItems))throw new Error("PostgreSQL returned an invalid company work plan structure.");
 return p;
}
function parseFindings(v:unknown):readonly string[]{
 if(typeof v==="string"){try{v=JSON.parse(v);}catch{throw new Error("PostgreSQL returned invalid decision findings JSON.");}}
 if(!Array.isArray(v)||v.some(x=>typeof x!=="string"))throw new Error("PostgreSQL returned invalid decision findings.");
 return [...v];
}
const columns=`id,organization_id AS "organizationId",project_id AS "projectId",proposed_by_principal_id AS "proposedByPrincipalId",manager_profile_id AS "managerProfileId",state,version,high_risk_approval_required AS "highRiskApprovalRequired",plan,created_at AS "createdAt",decision_outcome AS "decisionOutcome",decided_by_principal_id AS "decidedByPrincipalId",decided_at AS "decidedAt",decision_reason AS "decisionReason",decision_findings AS "decisionFindings"`;
function unique(e:unknown):boolean{return !!e&&typeof e==="object"&&"code" in e&&e.code==="23505";}
function toDraft(r:PlanRow):CompanyWorkPlanDraft{
 if(!["awaiting_ceo_review","approved","rejected","changes_requested"].includes(r.state))throw new Error("PostgreSQL returned an unsupported company work plan state.");
 let decision:CompanyWorkPlanDecision|null=null;
 if(r.decisionOutcome!==null){
  if(!r.decidedByPrincipalId||!r.decidedAt||!r.decisionReason)throw new Error("PostgreSQL returned an incomplete company work plan decision.");
  decision={outcome:r.decisionOutcome as CompanyWorkPlanDecision["outcome"],decidedByPrincipalId:r.decidedByPrincipalId,decidedAt:time(r.decidedAt),reason:r.decisionReason,findings:parseFindings(r.decisionFindings)};
 }
 return{id:r.id,organizationId:r.organizationId,projectId:r.projectId,proposedByPrincipalId:r.proposedByPrincipalId,managerProfileId:r.managerProfileId,state:r.state as CompanyWorkPlanDraft["state"],version:r.version,decision,highRiskApprovalRequired:r.highRiskApprovalRequired,plan:parsePlan(r.plan),createdAt:time(r.createdAt)};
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
   const saved=toDraft(row);
   await client.query(`INSERT INTO public.company_work_plan_history(organization_id,plan_id,version,snapshot,event_type,changed_by_principal_id,changed_at)
    VALUES($1::uuid,$2::uuid,0,$3::jsonb,'plan.proposed',$4::uuid,$5::timestamptz)`,
    [draft.organizationId,draft.id,JSON.stringify(saved),draft.proposedByPrincipalId,draft.createdAt]);
   return saved;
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
 async decide(input:{organizationId:string;planId:string;expectedVersion:number;actorPrincipalId:string;outcome:CompanyWorkPlanDecision["outcome"];reason:string;findings:readonly string[];decidedAt:string;}):Promise<CompanyWorkPlanDraft>{
  if(!input||!UUID.test(input.organizationId)||!UUID.test(input.planId)||!UUID.test(input.actorPrincipalId)||!Number.isInteger(input.expectedVersion)||input.expectedVersion<0||!["approved","rejected","changes_requested"].includes(input.outcome)||typeof input.reason!=="string"||!input.reason.trim()||input.reason.length>4000||!Array.isArray(input.findings)||input.findings.length>30||input.findings.some(x=>typeof x!=="string"||!x.trim()||x.length>1000)||!Number.isFinite(Date.parse(input.decidedAt)))throw new TypeError("A valid tenant-scoped manager plan decision is required.");
  return withTenantTransaction(this.pool,input.organizationId,async client=>{
   const locked=await client.query<PlanRow>(`SELECT ${columns} FROM public.company_work_plans WHERE organization_id=$1::uuid AND id=$2::uuid FOR UPDATE`,[input.organizationId,input.planId]);
   const row=locked.rows[0];if(!row)throw new CompanyWorkPlanNotFoundError();
   const current=toDraft(row);
   if(current.version!==input.expectedVersion)throw new CompanyWorkPlanVersionConflictError();
   if(current.state!=="awaiting_ceo_review"||current.decision!==null)throw new CompanyWorkPlanInvalidTransitionError();

   const authorization=await client.query<{authorized:boolean}>(`SELECT public.company_os_authorize_company_work_plan_decision($1::uuid,$2::uuid) AS authorized`,[input.organizationId,input.actorPrincipalId]);
   if(authorization.rows[0]?.authorized!==true)throw new CompanyWorkPlanDecisionForbiddenError();

   const transition=decideCompanyWorkPlan(current,{expectedVersion:input.expectedVersion,outcome:input.outcome,reason:input.reason,findings:input.findings},{actorPrincipalId:input.actorPrincipalId,occurredAt:input.decidedAt});
   if(!transition.ok){
    if(transition.code==="version_conflict")throw new CompanyWorkPlanVersionConflictError();
    if(transition.code==="invalid_transition")throw new CompanyWorkPlanInvalidTransitionError();
    if(transition.code==="proposer_cannot_decide")throw new CompanyWorkPlanDecisionForbiddenError();
    throw new TypeError(transition.message);
   }
   const updated=await client.query<PlanRow>(`UPDATE public.company_work_plans
    SET state=$4,version=$5,decision_outcome=$4,decided_by_principal_id=$6::uuid,decided_at=$7::timestamptz,decision_reason=$8,decision_findings=$9::jsonb
    WHERE organization_id=$1::uuid AND id=$2::uuid AND version=$3 AND state='awaiting_ceo_review'
    RETURNING ${columns}`,
    [input.organizationId,input.planId,input.expectedVersion,transition.decision.outcome,transition.plan.version,input.actorPrincipalId,transition.decision.decidedAt,transition.decision.reason,JSON.stringify(transition.decision.findings)]);
   const savedRow=updated.rows[0];if(!savedRow)throw new CompanyWorkPlanVersionConflictError();
   const saved=toDraft(savedRow);
   await client.query(`INSERT INTO public.company_work_plan_history(organization_id,plan_id,version,snapshot,event_type,changed_by_principal_id,changed_at)
    VALUES($1::uuid,$2::uuid,$3,$4::jsonb,$5,$6::uuid,$7::timestamptz)`,
    [input.organizationId,input.planId,saved.version,JSON.stringify(saved),"plan."+saved.state,input.actorPrincipalId,saved.decision?.decidedAt]);
   return saved;
  });
 }
 private assertEnvelope(d:CompanyWorkPlanDraft):void{
  if(!d||!UUID.test(d.id)||!UUID.test(d.organizationId)||!UUID.test(d.projectId)||!UUID.test(d.proposedByPrincipalId)||!UUID.test(d.managerProfileId)||d.state!=="awaiting_ceo_review"||d.version!==0||d.decision!==null||!Number.isFinite(Date.parse(d.createdAt)))throw new TypeError("A valid tenant-scoped CEO-review plan draft is required.");
  const p=d.plan;
  if(!p||p.id!==d.id||p.proposingManagerProfileId!==d.managerProfileId||typeof p.goal!=="string"||!p.goal.trim()||!Array.isArray(p.workItems)||p.workItems.length===0)throw new CompanyWorkPlanInvalidDraftError();
  const highRisk=p.workItems.some(item=>item.riskLevel==="high");
  const approval=p.workItems.some(item=>item.requiresCeoApproval===true);
  if(highRisk&&p.workItems.some(item=>item.riskLevel==="high"&&!item.requiresCeoApproval))throw new CompanyWorkPlanInvalidDraftError();
  if(d.highRiskApprovalRequired!==approval)throw new CompanyWorkPlanInvalidDraftError();
 }
 private async assertActiveActor(client:Pick<PoolClient,"query">,org:string,actor:string):Promise<void>{
  const r=await client.query<{authorized:boolean}>(`SELECT public.company_os_lock_active_tenant_principals($1::uuid,$2::uuid[]) AS authorized`,[org,[actor]]);
  if(r.rows[0]?.authorized!==true)throw new CompanyWorkPlanManagerUnavailableError();
 }
 private async assertActiveProject(client:Pick<PoolClient,"query">,org:string,project:string):Promise<void>{
  const r=await client.query<ProjectRow>(`SELECT id FROM public.projects WHERE organization_id=$1::uuid AND id=$2::uuid AND status='active' FOR SHARE`,[org,project]);
  if(!r.rows[0])throw new CompanyWorkPlanProjectUnavailableError();
 }
 private async assertManager(client:Pick<PoolClient,"query">,org:string,managerId:string,actor:string):Promise<void>{
  const r=await client.query<ManagerRow>(`SELECT wp.id,wp.principal_id AS "principalId",wp.role_level AS "roleLevel",wp.status,pm.status AS "membershipStatus",(pm.valid_from<=CURRENT_TIMESTAMP) AS "membershipValidFrom",(pm.valid_until IS NULL OR pm.valid_until>CURRENT_TIMESTAMP) AS "membershipValidUntil"
   FROM public.workforce_profiles wp JOIN public.principal_memberships pm ON pm.organization_id=wp.organization_id AND pm.principal_id=wp.principal_id
   WHERE wp.organization_id=$1::uuid AND wp.id=$2::uuid FOR SHARE OF wp`,[org,managerId]);
  const m=r.rows[0];if(!m||m.principalId!==actor||m.status!=="active"||m.membershipStatus!=="active"||!m.membershipValidFrom||!m.membershipValidUntil||(m.roleLevel!=="executive"&&m.roleLevel!=="manager"))throw new CompanyWorkPlanManagerUnavailableError();
 }
}
