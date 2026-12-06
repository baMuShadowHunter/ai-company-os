import type {Pool,PoolClient} from "pg";
import type {CompanyWorkPlanDraft,CompanyWorkPlanRepository,CompanyWorkPlanDraftTaskConversion,CompanyWorkPlanDraftTaskSummary} from "../../application/planning/manager-planning-service.ts";
import type {ProposedCompanyWorkPlan,ProposedCompanyWorkItem} from "../../domain/company-work-plan.ts";
import {
 decideCompanyWorkPlan,
 CompanyWorkPlanDecisionForbiddenError,
 CompanyWorkPlanInvalidTransitionError,
 CompanyWorkPlanNotFoundError,
 CompanyWorkPlanProposerCannotDecideError,
 CompanyWorkPlanTaskCreationForbiddenError,
 CompanyWorkPlanInvalidTaskPlanError,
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
 draftTasksCreatedAt:Date|string|null;draftTasksCreatedByPrincipalId:string|null;draftTasksCreatedCount:number|null;
}
interface ProjectRow{id:string;}
interface ManagerRow{id:string;principalId:string|null;roleLevel:string;status:string;principalKind:string|null;membershipStatus?:string;membershipValidFrom?:boolean;membershipValidUntil?:boolean;}
interface DepartmentRow{id:string;}
interface TaskSummaryRow {
 workItemId:string;id:string;title:string;state:string;accountableOwnerPrincipalId:string|null;assigneePrincipalId:string|null;
}
interface CriterionRow {taskId:string;id:string;description:string;}
export class CompanyWorkPlanConflictError extends Error{constructor(){super("A company work plan with this ID already exists in the organization.");this.name="CompanyWorkPlanConflictError";}}
export class CompanyWorkPlanProjectUnavailableError extends Error{constructor(){super("The plan project must be active in the same organization.");this.name="CompanyWorkPlanProjectUnavailableError";}}
export class CompanyWorkPlanManagerUnavailableError extends Error{constructor(){super("The proposing principal must be the active canonical principal assigned to an active executive or manager profile.");this.name="CompanyWorkPlanManagerUnavailableError";}}
export class CompanyWorkPlanAccountableManagerUnavailableError extends Error{constructor(){super("Every accountable manager must resolve to an active manager profile and active tenant principal.");this.name="CompanyWorkPlanAccountableManagerUnavailableError";}}
export class CompanyWorkPlanInvalidDraftError extends Error{constructor(){super("The proposed company work plan does not match its trusted draft envelope or approval requirements.");this.name="CompanyWorkPlanInvalidDraftError";}}
function time(v:Date|string):string{const d=v instanceof Date?v:new Date(v);if(!Number.isFinite(d.getTime()))throw new Error("PostgreSQL returned an invalid company work plan timestamp.");return d.toISOString();}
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
const columns=`id,organization_id AS "organizationId",project_id AS "projectId",proposed_by_principal_id AS "proposedByPrincipalId",manager_profile_id AS "managerProfileId",state,version,high_risk_approval_required AS "highRiskApprovalRequired",plan,created_at AS "createdAt",decision_outcome AS "decisionOutcome",decided_by_principal_id AS "decidedByPrincipalId",decided_at AS "decidedAt",decision_reason AS "decisionReason",decision_findings AS "decisionFindings",draft_tasks_created_at AS "draftTasksCreatedAt",draft_tasks_created_by_principal_id AS "draftTasksCreatedByPrincipalId",draft_tasks_created_count AS "draftTasksCreatedCount"`;
function unique(e:unknown):boolean{return !!e&&typeof e==="object"&&"code" in e&&e.code==="23505";}
function toDraft(r:PlanRow):CompanyWorkPlanDraft{
 if(!["awaiting_ceo_review","approved","rejected","changes_requested"].includes(r.state))throw new Error("PostgreSQL returned an unsupported company work plan state.");
 let decision:CompanyWorkPlanDecision|null=null;
 if(r.decisionOutcome!==null){
  if(!r.decidedByPrincipalId||!r.decidedAt||!r.decisionReason)throw new Error("PostgreSQL returned an incomplete company work plan decision.");
  decision={outcome:r.decisionOutcome as CompanyWorkPlanDecision["outcome"],decidedByPrincipalId:r.decidedByPrincipalId,decidedAt:time(r.decidedAt),reason:r.decisionReason,findings:parseFindings(r.decisionFindings)};
 }
 return{id:r.id,organizationId:r.organizationId,projectId:r.projectId,proposedByPrincipalId:r.proposedByPrincipalId,managerProfileId:r.managerProfileId,state:r.state as CompanyWorkPlanDraft["state"],version:r.version,decision,highRiskApprovalRequired:r.highRiskApprovalRequired,draftTasksCreatedAt:r.draftTasksCreatedAt?time(r.draftTasksCreatedAt):null,draftTasksCreatedByPrincipalId:r.draftTasksCreatedByPrincipalId,draftTasksCreatedCount:r.draftTasksCreatedCount===null?null:Number(r.draftTasksCreatedCount),plan:parsePlan(r.plan),createdAt:time(r.createdAt)};
}
function validateWorkItems(plan:ProposedCompanyWorkPlan):readonly ProposedCompanyWorkItem[]{
 if(!plan||typeof plan.goal!=="string"||!plan.goal.trim()||!Array.isArray(plan.workItems)||plan.workItems.length===0)throw new CompanyWorkPlanInvalidTaskPlanError();
 const ids=new Set<string>();
 for(const item of plan.workItems){
  if(!item||typeof item!=="object"||typeof item.id!=="string"||!item.id.trim()||item.id.length>120||ids.has(item.id)||typeof item.title!=="string"||!item.title.trim()||item.title.length>200||typeof item.departmentId!=="string"||!item.departmentId.trim()||!UUID.test(item.accountableManagerProfileId)||!UUID.test(item.assignedSpecialistProfileId)||typeof item.requiredCapability!=="string"||!item.requiredCapability.trim()||item.requiredCapability.length>200||typeof item.deliverable!=="string"||!item.deliverable.trim()||item.deliverable.length>4000||!Array.isArray(item.acceptanceCriteria)||item.acceptanceCriteria.length===0||item.acceptanceCriteria.some((x:unknown)=>typeof x!=="string"||!x.trim()||x.length>2000)||typeof item.evidenceRequirement!=="string"||!item.evidenceRequirement.trim()||item.evidenceRequirement.length>4000||!Array.isArray(item.dependencies)||item.dependencies.some((x:unknown)=>typeof x!=="string"||!x.trim())||!["low","medium","high"].includes(item.riskLevel)||typeof item.requiresCeoApproval!=="boolean"||(item.riskLevel==="high"&&!item.requiresCeoApproval))throw new CompanyWorkPlanInvalidTaskPlanError("The approved proposal contains a malformed work item or incomplete task contract.");
  ids.add(item.id);
 }
 for(const item of plan.workItems){
  if(new Set(item.dependencies).size!==item.dependencies.length||item.dependencies.includes(item.id)||item.dependencies.some((id:string)=>!ids.has(id)))throw new CompanyWorkPlanInvalidTaskPlanError("The approved proposal contains missing, duplicate or self-referential task dependencies.");
 }
 const visiting=new Set<string>(),visited=new Set<string>(),byId=new Map<string,ProposedCompanyWorkItem>(plan.workItems.map(item=>[item.id,item] as const));
 const visit=(id:string):boolean=>{
  if(visiting.has(id))return false;if(visited.has(id))return true;
  visiting.add(id);const item=byId.get(id);if(!item)return false;
  for(const dep of item.dependencies)if(!visit(dep))return false;
  visiting.delete(id);visited.add(id);return true;
 };
 for(const id of ids)if(!visit(id))throw new CompanyWorkPlanInvalidTaskPlanError("The approved proposal contains a dependency cycle.");
 return plan.workItems;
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
   const authorization=await client.query<{authorized:boolean}>(`SELECT public.company_os_authorize_company_work_plan_decision($1::uuid,$2::uuid) AS authorized`,[input.organizationId,input.actorPrincipalId]);
   if(authorization.rows[0]?.authorized!==true)throw new CompanyWorkPlanDecisionForbiddenError();
   const locked=await client.query<PlanRow>(`SELECT ${columns} FROM public.company_work_plans WHERE organization_id=$1::uuid AND id=$2::uuid FOR UPDATE`,[input.organizationId,input.planId]);
   const row=locked.rows[0];if(!row)throw new CompanyWorkPlanNotFoundError();
   const current=toDraft(row);
   if(current.version!==input.expectedVersion)throw new CompanyWorkPlanVersionConflictError();
   if(current.state!=="awaiting_ceo_review"||current.decision!==null)throw new CompanyWorkPlanInvalidTransitionError();
   const transition=decideCompanyWorkPlan(current,{expectedVersion:input.expectedVersion,outcome:input.outcome,reason:input.reason,findings:input.findings},{actorPrincipalId:input.actorPrincipalId,occurredAt:input.decidedAt});
   if(!transition.ok){
    if(transition.code==="version_conflict")throw new CompanyWorkPlanVersionConflictError();
    if(transition.code==="invalid_transition")throw new CompanyWorkPlanInvalidTransitionError();
    if(transition.code==="proposer_cannot_decide")throw new CompanyWorkPlanProposerCannotDecideError();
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
 async createDraftTasks(input:{organizationId:string;planId:string;expectedVersion:number;actorPrincipalId:string;taskIds:readonly string[];createdAt:string;}):Promise<CompanyWorkPlanDraftTaskConversion>{
  if(!input||!UUID.test(input.organizationId)||!UUID.test(input.planId)||!UUID.test(input.actorPrincipalId)||!Number.isInteger(input.expectedVersion)||input.expectedVersion<0||!Array.isArray(input.taskIds)||input.taskIds.some(id=>!UUID.test(id))||new Set(input.taskIds).size!==input.taskIds.length||!Number.isFinite(Date.parse(input.createdAt)))throw new TypeError("A valid tenant-scoped draft-task conversion command is required.");
  return withTenantTransaction(this.pool,input.organizationId,async client=>{
   const authorization=await client.query<{authorized:boolean}>(`SELECT public.company_os_authorize_company_work_plan_task_creation($1::uuid,$2::uuid) AS authorized`,[input.organizationId,input.actorPrincipalId]);
   if(authorization.rows[0]?.authorized!==true)throw new CompanyWorkPlanTaskCreationForbiddenError();
   const locked=await client.query<PlanRow>(`SELECT ${columns} FROM public.company_work_plans WHERE organization_id=$1::uuid AND id=$2::uuid FOR UPDATE`,[input.organizationId,input.planId]);
   const row=locked.rows[0];if(!row)throw new CompanyWorkPlanNotFoundError();
   const current=toDraft(row);
   if(current.state!=="approved"||!current.decision)throw new CompanyWorkPlanInvalidTransitionError();
   if(current.draftTasksCreatedAt!==null){
    const existing=await this.loadDraftTaskSummaries(client,input.organizationId,input.planId,current.plan.workItems);
    if(existing.length!==current.draftTasksCreatedCount)throw new CompanyWorkPlanInvalidTaskPlanError("The task conversion marker and immutable task provenance links do not match.");
    return{plan:current,tasks:existing,alreadyCreated:true};
   }
   if(current.version!==input.expectedVersion)throw new CompanyWorkPlanVersionConflictError();
   const workItems=validateWorkItems(current.plan);
   if(input.taskIds.length!==workItems.length)throw new CompanyWorkPlanInvalidTaskPlanError("A unique task ID is required for every work item.");
   const project=await client.query<ProjectRow>(`SELECT id FROM public.projects WHERE organization_id=$1::uuid AND id=$2::uuid AND status='active' FOR SHARE`,[input.organizationId,current.projectId]);
   if(!project.rows[0])throw new CompanyWorkPlanProjectUnavailableError();

   const managerIds=[...new Set(workItems.map(item=>item.accountableManagerProfileId))].sort();
   const managers=await client.query<ManagerRow>(`SELECT id,principal_id AS "principalId",role_level AS "roleLevel",status,principal_kind AS "principalKind"
    FROM public.workforce_profiles WHERE organization_id=$1::uuid AND id=ANY($2::uuid[]) ORDER BY id FOR SHARE`,[input.organizationId,managerIds]);
   const managerByProfile=new Map<string,ManagerRow>(managers.rows.map(manager=>[manager.id,manager] as const));
   const ownerPrincipalIds:string[]=[];
   for(const profileId of managerIds){
    const manager=managerByProfile.get(profileId);
    if(!manager||!manager.principalId||manager.status!=="active"||(manager.roleLevel!=="executive"&&manager.roleLevel!=="manager"))throw new CompanyWorkPlanAccountableManagerUnavailableError();
    ownerPrincipalIds.push(manager.principalId);
   }
   const principals=[...new Set([input.actorPrincipalId,...ownerPrincipalIds])].sort();
   const memberships=await client.query<{authorized:boolean}>(`SELECT public.company_os_lock_active_tenant_principals($1::uuid,$2::uuid[]) AS authorized`,[input.organizationId,principals]);
   if(memberships.rows[0]?.authorized!==true)throw new CompanyWorkPlanAccountableManagerUnavailableError();

   const departmentIds=[...new Set(workItems.map(item=>item.departmentId))].sort();
   const departments=await client.query<DepartmentRow>(`SELECT id FROM public.departments WHERE organization_id=$1::uuid AND id=ANY($2::text[]) AND status='active' ORDER BY id FOR SHARE`,[input.organizationId,departmentIds]);
   if(departments.rows.length!==departmentIds.length)throw new CompanyWorkPlanInvalidTaskPlanError("A work item references a department that is no longer active.");

   const taskIdByWorkItem=new Map<string,string>();
   for(let index=0;index<workItems.length;index++){
    const item=workItems[index];const taskId=input.taskIds[index];const manager=managerByProfile.get(item.accountableManagerProfileId);
    if(!taskId||!manager?.principalId)throw new CompanyWorkPlanInvalidTaskPlanError();
    const criteria=item.acceptanceCriteria.map((description,i)=>({id:"ac-"+(i+1),description}));
    const description=[
     "Plan goal: "+current.plan.goal,
     "Deliverable: "+item.deliverable,
     "Evidence required: "+item.evidenceRequirement,
     "Required capability: "+item.requiredCapability,
     "Suggested specialist profile (not assigned): "+item.assignedSpecialistProfileId,
     "Department: "+item.departmentId,
     "Risk level: "+item.riskLevel,
     "CEO approval required before readiness: "+(item.requiresCeoApproval?"Yes":"No"),
     "Dependencies: "+(item.dependencies.length?item.dependencies.join(", "):"None"),
    ].join("\n\n");
    if(description.length>20000)throw new CompanyWorkPlanInvalidTaskPlanError("A generated task description exceeds the task limit.");
    await client.query(`INSERT INTO public.tasks(id,organization_id,project_id,title,description,created_by_principal_id,accountable_owner_principal_id,assignee_principal_id,state,version,work_cycle,active_execution_run_id,blockers,evidence,submitted_by_principal_id,review,failure_reason,cancellation_reason,scope_resource_type,scope_resource_id,created_at,updated_at)
     VALUES($1::uuid,$2::uuid,$3::uuid,$4,$5,$6::uuid,$7::uuid,NULL,'draft',0,1,NULL,'[]'::jsonb,'[]'::jsonb,NULL,NULL,NULL,NULL,'company_work_plan',$8,$9::timestamptz,$9::timestamptz)`,
     [taskId,input.organizationId,current.projectId,item.title.trim(),description,input.actorPrincipalId,manager.principalId,input.planId,input.createdAt]);
    for(let position=0;position<criteria.length;position++){
     const criterion=criteria[position];
     await client.query(`INSERT INTO public.task_acceptance_criteria(organization_id,task_id,criterion_id,position,description) VALUES($1::uuid,$2::uuid,$3,$4,$5)`,[input.organizationId,taskId,criterion.id,position,criterion.description.trim()]);
    }
    await client.query(`INSERT INTO public.company_work_plan_task_links(organization_id,plan_id,work_item_id,task_id,source_plan_version,accountable_manager_profile_id,suggested_specialist_profile_id,department_id,required_capability,deliverable,evidence_requirement,risk_level,requires_ceo_approval,created_at)
     VALUES($1::uuid,$2::uuid,$3,$4::uuid,$5,$6::uuid,$7::uuid,$8,$9,$10,$11,$12,$13,$14::timestamptz)`,
     [input.organizationId,input.planId,item.id,taskId,current.version,item.accountableManagerProfileId,item.assignedSpecialistProfileId,item.departmentId,item.requiredCapability,item.deliverable,item.evidenceRequirement,item.riskLevel,item.requiresCeoApproval,input.createdAt]);
    taskIdByWorkItem.set(item.id,taskId);
   }
   for(const item of workItems){
    const taskId=taskIdByWorkItem.get(item.id);if(!taskId)throw new CompanyWorkPlanInvalidTaskPlanError();
    for(let position=0;position<item.dependencies.length;position++){
     const dependencyTaskId=taskIdByWorkItem.get(item.dependencies[position]??"");
     if(!dependencyTaskId)throw new CompanyWorkPlanInvalidTaskPlanError("A work item dependency could not be mapped to a created task.");
     await client.query(`INSERT INTO public.company_work_plan_task_dependencies(organization_id,plan_id,task_id,depends_on_task_id,position) VALUES($1::uuid,$2::uuid,$3::uuid,$4::uuid,$5)`,[input.organizationId,input.planId,taskId,dependencyTaskId,position]);
    }
   }
   const updated=await client.query<PlanRow>(`UPDATE public.company_work_plans SET version=$3,draft_tasks_created_at=$4::timestamptz,draft_tasks_created_by_principal_id=$5::uuid,draft_tasks_created_count=$6
    WHERE organization_id=$1::uuid AND id=$2::uuid AND version=$7 AND state='approved' AND draft_tasks_created_at IS NULL RETURNING ${columns}`,
    [input.organizationId,input.planId,current.version+1,input.createdAt,input.actorPrincipalId,workItems.length,current.version]);
   const updatedRow=updated.rows[0];if(!updatedRow)throw new CompanyWorkPlanVersionConflictError();
   const saved=toDraft(updatedRow);
   await client.query(`INSERT INTO public.company_work_plan_history(organization_id,plan_id,version,snapshot,event_type,changed_by_principal_id,changed_at) VALUES($1::uuid,$2::uuid,$3,$4::jsonb,'plan.draft_tasks_created',$5::uuid,$6::timestamptz)`,[input.organizationId,input.planId,saved.version,JSON.stringify(saved),input.actorPrincipalId,input.createdAt]);
   const tasks=workItems.map((item,index)=>({id:input.taskIds[index] as string,title:item.title,state:"draft",accountableOwnerPrincipalId:managerByProfile.get(item.accountableManagerProfileId)?.principalId??null,assigneePrincipalId:null,acceptanceCriteria:item.acceptanceCriteria.map((description,i)=>({id:"ac-"+(i+1),description}))}));
   return{plan:saved,tasks,alreadyCreated:false};
  });
 }
 private async loadDraftTaskSummaries(client:Pick<PoolClient,"query">,org:string,planId:string,workItems:readonly ProposedCompanyWorkItem[]):Promise<readonly CompanyWorkPlanDraftTaskSummary[]>{
  const rows=await client.query<TaskSummaryRow>(`SELECT l.work_item_id AS "workItemId",t.id,t.title,t.state,t.accountable_owner_principal_id AS "accountableOwnerPrincipalId",t.assignee_principal_id AS "assigneePrincipalId"
   FROM public.company_work_plan_task_links l JOIN public.tasks t ON t.organization_id=l.organization_id AND t.id=l.task_id
   WHERE l.organization_id=$1::uuid AND l.plan_id=$2::uuid`,[org,planId]);
  const taskIds=rows.rows.map(row=>row.id);
  const criteria=taskIds.length?await client.query<CriterionRow>(`SELECT task_id AS "taskId",criterion_id AS id,description FROM public.task_acceptance_criteria WHERE organization_id=$1::uuid AND task_id=ANY($2::uuid[]) ORDER BY task_id,position`,[org,taskIds]):{rows:[] as CriterionRow[]};
  const byTask=new Map<string,{id:string;description:string}[]>();
  for(const item of criteria.rows){const values=byTask.get(item.taskId)??[];values.push({id:item.id,description:item.description});byTask.set(item.taskId,values);}
  const byWorkItem=new Map<string,CompanyWorkPlanDraftTaskSummary>(rows.rows.map(row=>[row.workItemId,{id:row.id,title:row.title,state:row.state,accountableOwnerPrincipalId:row.accountableOwnerPrincipalId,assigneePrincipalId:row.assigneePrincipalId,acceptanceCriteria:byTask.get(row.id)??[]}] as const));
  const ordered=workItems.map(item=>byWorkItem.get(item.id)).filter((item):item is CompanyWorkPlanDraftTaskSummary=>!!item);
  return ordered;
 }
 private assertEnvelope(d:CompanyWorkPlanDraft):void{
  if(!d||!UUID.test(d.id)||!UUID.test(d.organizationId)||!UUID.test(d.projectId)||!UUID.test(d.proposedByPrincipalId)||!UUID.test(d.managerProfileId)||d.state!=="awaiting_ceo_review"||d.version!==0||d.decision!==null||d.draftTasksCreatedAt!==null||d.draftTasksCreatedByPrincipalId!==null||d.draftTasksCreatedCount!==null||!Number.isFinite(Date.parse(d.createdAt)))throw new TypeError("A valid tenant-scoped CEO-review plan draft is required.");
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
