import test,{after} from "node:test";
import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import pg from "pg";
import {PostgresCompanyWorkPlanRepository,CompanyWorkPlanManagerUnavailableError,CompanyWorkPlanProjectUnavailableError,CompanyWorkPlanInvalidDraftError,CompanyWorkPlanAccountableManagerUnavailableError} from "../../src/infrastructure/postgres/company-work-plan-repository.ts";
import {PostgresTaskRepository,TaskReadinessApprovalConflictError} from "../../src/infrastructure/postgres/task-repository.ts";
import {TaskReadinessApprovalPendingError} from "../../src/application/tasks/task-service.ts";
import {PostgresApprovalRepository,ApprovalTaskReadinessForbiddenError} from "../../src/infrastructure/postgres/postgres-approval-repository.ts";
import {createDraftApproval} from "../../src/domain/approval.ts";
import {createTaskReadinessApprovalBinding,TaskReadinessApprovalSnapshotConflictError} from "../../src/domain/task-readiness-approval.ts";
import {transitionTask} from "../../src/domain/task.ts";
import {CompanyWorkPlanDecisionForbiddenError,CompanyWorkPlanInvalidTransitionError,CompanyWorkPlanVersionConflictError,CompanyWorkPlanTaskCreationForbiddenError} from "../../src/domain/company-work-plan-decision.ts";
import {CompanyWorkPlanConflictError} from "../../src/infrastructure/postgres/company-work-plan-repository.ts";
import {withTenantTransaction} from "../../src/infrastructure/postgres/tenant-transaction.ts";
const{Pool}=pg;const reviewer="88000000-0000-4000-8000-000000000008";const databaseUrl=process.env.DATABASE_URL;if(!databaseUrl)throw new Error("DATABASE_URL is required for company work plan integration tests.");
const pool=new Pool({connectionString:databaseUrl,max:2,connectionTimeoutMillis:5000});const adminPool=process.env.POSTGRES_ADMIN_URL?new Pool({connectionString:process.env.POSTGRES_ADMIN_URL,max:1,connectionTimeoutMillis:5000}):null;const repo=new PostgresCompanyWorkPlanRepository(pool);const taskRepo=new PostgresTaskRepository(pool);const extraTaskIds=[];
const org1="10000000-0000-4000-8000-000000000001",org2="20000000-0000-4000-8000-000000000002",project="81000000-0000-4000-8000-000000000001",actor="11000000-0000-4000-8000-000000000001",ceo="91000000-0000-4000-8000-000000000011",ids=[];
after(async()=>{if(adminPool){/* Approval snapshots/events are append-only; keep these unique test records in the disposable CI database. */if(ids.length){const linked=await adminPool.query("SELECT task_id FROM public.company_work_plan_task_links WHERE organization_id=$1::uuid AND plan_id=ANY($2::uuid[])",[org1,ids]);await adminPool.query("DELETE FROM public.company_work_plan_task_dependencies WHERE organization_id=$1::uuid AND plan_id=ANY($2::uuid[])",[org1,ids]);await adminPool.query("DELETE FROM public.company_work_plan_task_links WHERE organization_id=$1::uuid AND plan_id=ANY($2::uuid[])",[org1,ids]);const taskIds=[...linked.rows.map(x=>x.task_id),...extraTaskIds];if(taskIds.length)await adminPool.query("DELETE FROM public.tasks WHERE organization_id=$1::uuid AND id=ANY($2::uuid[])",[org1,taskIds]);await adminPool.query("DELETE FROM public.company_work_plans WHERE organization_id=$1::uuid AND id=ANY($2::uuid[])",[org1,ids]);}}await pool.end();if(adminPool)await adminPool.end();});
function draft(overrides={}){const id=randomUUID();return{id,organizationId:org1,projectId:project,proposedByPrincipalId:actor,managerProfileId:ceo,state:"awaiting_ceo_review",version:0,decision:null,highRiskApprovalRequired:false,draftTasksCreatedAt:null,draftTasksCreatedByPrincipalId:null,draftTasksCreatedCount:null,plan:{id,goal:"Deliver the requested product milestone",proposingManagerProfileId:ceo,workItems:[{id:"work-1",title:"Build a verified deliverable",departmentId:"engineering",accountableManagerProfileId:ceo,assignedSpecialistProfileId:"91000000-0000-4000-8000-000000000012",requiredCapability:"typescript",deliverable:"Reviewed implementation",acceptanceCriteria:["Automated tests pass"],evidenceRequirement:"Test report and reviewed diff",dependencies:[],riskLevel:"medium",requiresCeoApproval:false}]},createdAt:"2026-12-04T10:00:00.000Z",...overrides};}
async function tracked(d){const saved=await repo.createDraft(d);ids.push(saved.id);return saved;}
test("persists a manager proposal for CEO review with actor-attributed history",async()=>{const d=await tracked(draft());assert.equal(d.state,"awaiting_ceo_review");assert.equal((await repo.findById(org1,d.id))?.id,d.id);assert.ok((await repo.listForProject(org1,project)).some(x=>x.id===d.id));const h=await withTenantTransaction(pool,org1,c=>c.query('SELECT event_type AS "eventType",changed_by_principal_id AS "actor" FROM public.company_work_plan_history WHERE organization_id=$1::uuid AND plan_id=$2::uuid',[org1,d.id]));assert.deepEqual(h.rows,[{eventType:"plan.proposed",actor}]);});
test("plan proposals are invisible to other organizations",async()=>{const d=await tracked(draft());assert.equal(await repo.findById(org2,d.id),null);assert.ok(!(await repo.listForProject(org2,project)).some(x=>x.id===d.id));});
test("requires the active canonical manager principal to match the proposing actor",async()=>{const d=draft();const missing="91000000-0000-4000-8000-000000000099";d.managerProfileId=missing;d.plan.proposingManagerProfileId=missing;await assert.rejects(repo.createDraft(d),CompanyWorkPlanManagerUnavailableError);});
test("requires an active project in the same organization",async()=>{await assert.rejects(repo.createDraft(draft({projectId:"82000000-0000-4000-8000-000000000002"})),CompanyWorkPlanProjectUnavailableError);});
test("rejects a high-risk plan without the explicit CEO gate",async()=>{const d=draft();d.plan.workItems[0].riskLevel="high";await assert.rejects(repo.createDraft(d),CompanyWorkPlanInvalidDraftError);});
test("rejects a mismatch between plan ID and trusted envelope",async()=>{const d=draft();d.plan.id=randomUUID();await assert.rejects(repo.createDraft(d),CompanyWorkPlanInvalidDraftError);});
test("duplicate plan identity is rejected",async()=>{const d=await tracked(draft());await assert.rejects(repo.createDraft(d),CompanyWorkPlanConflictError);});


test("CEO decision is atomic, versioned, actor-attributed and appended to immutable history",async()=>{
 const d=await tracked(draft());
 const decided=await repo.decide({organizationId:org1,planId:d.id,expectedVersion:0,actorPrincipalId:reviewer,outcome:"approved",reason:"The proposal is complete and evidence-backed.",findings:[],decidedAt:"2026-12-06T11:00:00.000Z"});
 assert.equal(decided.state,"approved");assert.equal(decided.version,1);
 assert.deepEqual(decided.decision,{outcome:"approved",decidedByPrincipalId:reviewer,decidedAt:"2026-12-06T11:00:00.000Z",reason:"The proposal is complete and evidence-backed.",findings:[]});
 const h=await withTenantTransaction(pool,org1,c=>c.query('SELECT version,event_type AS "eventType",changed_by_principal_id AS "actor" FROM public.company_work_plan_history WHERE organization_id=$1::uuid AND plan_id=$2::uuid ORDER BY version',[org1,d.id]));
 assert.deepEqual(h.rows,[{version:0,eventType:"plan.proposed",actor},{version:1,eventType:"plan.approved",actor:reviewer}]);
 await assert.rejects(repo.decide({organizationId:org1,planId:d.id,expectedVersion:1,actorPrincipalId:reviewer,outcome:"rejected",reason:"Second decision",findings:[],decidedAt:"2026-12-06T11:01:00.000Z"}),CompanyWorkPlanInvalidTransitionError);
 await assert.rejects(repo.decide({organizationId:org1,planId:d.id,expectedVersion:0,actorPrincipalId:reviewer,outcome:"rejected",reason:"Stale decision",findings:[],decidedAt:"2026-12-06T11:02:00.000Z"}),CompanyWorkPlanVersionConflictError);
});

test("CEO decision rejects principals without the explicit executive permission",async()=>{
 const d=await tracked(draft());
 await assert.rejects(repo.decide({organizationId:org1,planId:d.id,expectedVersion:0,actorPrincipalId:actor,outcome:"approved",reason:"No CEO permission",findings:[],decidedAt:"2026-12-06T11:00:00.000Z"}),CompanyWorkPlanDecisionForbiddenError);
 const agent="33000000-0000-4000-8000-000000000003";
 await assert.rejects(repo.decide({organizationId:org1,planId:d.id,expectedVersion:0,actorPrincipalId:agent,outcome:"approved",reason:"Agent cannot decide",findings:[],decidedAt:"2026-12-06T11:00:00.000Z"}),CompanyWorkPlanDecisionForbiddenError);
});

test("concurrent CEO decisions with the same version allow exactly one transition",async()=>{
 const d=await tracked(draft());
 const command={organizationId:org1,planId:d.id,expectedVersion:0,actorPrincipalId:reviewer,reason:"Reviewed against the same immutable proposal.",findings:[],decidedAt:"2026-12-06T12:00:00.000Z"};
 const results=await Promise.allSettled([
  repo.decide({...command,outcome:"approved"}),
  repo.decide({...command,outcome:"rejected"}),
 ]);
 assert.equal(results.filter(x=>x.status==="fulfilled").length,1);
 assert.equal(results.filter(x=>x.status==="rejected").length,1);
 const stored=await repo.findById(org1,d.id);
 assert.equal(stored.version,1);
 assert.ok(["approved","rejected"].includes(stored.state));
 const history=await withTenantTransaction(pool,org1,c=>c.query("SELECT count(*)::integer AS count FROM public.company_work_plan_history WHERE organization_id=$1::uuid AND plan_id=$2::uuid",[org1,d.id]));
 assert.equal(history.rows[0].count,2);
 await assert.rejects(withTenantTransaction(pool,org1,c=>c.query("UPDATE public.company_work_plan_history SET event_type='tampered' WHERE organization_id=$1::uuid AND plan_id=$2::uuid",[org1,d.id])));
});

test("approved plan converts atomically into unassigned draft tasks with complete provenance",async()=>{
 const d=await tracked(draft());
 await repo.decide({organizationId:org1,planId:d.id,expectedVersion:0,actorPrincipalId:reviewer,outcome:"approved",reason:"Approved for task drafting.",findings:[],decidedAt:"2026-12-06T12:00:00.000Z"});
 const taskId=randomUUID();
 const result=await repo.createDraftTasks({organizationId:org1,planId:d.id,expectedVersion:1,actorPrincipalId:reviewer,taskIds:[taskId],createdAt:"2026-12-06T12:01:00.000Z"});
 assert.equal(result.alreadyCreated,false);assert.equal(result.plan.version,2);assert.equal(result.plan.draftTasksCreatedCount,1);
 assert.equal(result.tasks[0].id,taskId);assert.equal(result.tasks[0].state,"draft");assert.equal(result.tasks[0].accountableOwnerPrincipalId,actor);assert.equal(result.tasks[0].assigneePrincipalId,null);
 assert.deepEqual(result.tasks[0].acceptanceCriteria,[{id:"ac-1",description:"Automated tests pass"}]);
 const stored=await withTenantTransaction(pool,org1,c=>c.query('SELECT state,assignee_principal_id AS "assignee",accountable_owner_principal_id AS "owner",scope_resource_type AS "scopeType",scope_resource_id AS "scopeId",description FROM public.tasks WHERE organization_id=$1::uuid AND id=$2::uuid',[org1,taskId]));
 assert.equal(stored.rows[0].state,"draft");assert.equal(stored.rows[0].assignee,null);assert.equal(stored.rows[0].owner,actor);assert.equal(stored.rows[0].scopeType,"company_work_plan");assert.equal(stored.rows[0].scopeId,d.id);
 assert.match(stored.rows[0].description,/Evidence required: Test report and reviewed diff/);
 const link=await withTenantTransaction(pool,org1,c=>c.query('SELECT work_item_id AS "workItemId",accountable_manager_profile_id AS "managerProfile",suggested_specialist_profile_id AS "suggestedSpecialist",required_capability AS "capability",risk_level AS "risk",requires_ceo_approval AS "requiresApproval" FROM public.company_work_plan_task_links WHERE organization_id=$1::uuid AND task_id=$2::uuid',[org1,taskId]));
 assert.deepEqual(link.rows[0],{workItemId:"work-1",managerProfile:ceo,suggestedSpecialist:"91000000-0000-4000-8000-000000000012",capability:"typescript",risk:"medium",requiresApproval:false});
 assert.equal(await taskRepo.requiresPlanTaskApproval(org1,taskId),false);
 const replay=await repo.createDraftTasks({organizationId:org1,planId:d.id,expectedVersion:1,actorPrincipalId:reviewer,taskIds:[randomUUID()],createdAt:"2026-12-06T12:02:00.000Z"});
 assert.equal(replay.alreadyCreated,true);assert.equal(replay.tasks[0].id,taskId);
 const history=await withTenantTransaction(pool,org1,c=>c.query('SELECT version,event_type AS "eventType" FROM public.company_work_plan_history WHERE organization_id=$1::uuid AND plan_id=$2::uuid ORDER BY version',[org1,d.id]));
 assert.deepEqual(history.rows,[{version:0,eventType:"plan.proposed"},{version:1,eventType:"plan.approved"},{version:2,eventType:"plan.draft_tasks_created"}]);
 await assert.rejects(withTenantTransaction(pool,org1,c=>c.query("UPDATE public.company_work_plans SET draft_tasks_created_count=2 WHERE organization_id=$1::uuid AND id=$2::uuid",[org1,d.id])));
});

test("plan dependencies are mapped to the created task IDs and high-risk readiness remains gated",async()=>{
 const d0=draft();const second={...d0.plan.workItems[0],id:"work-2",title:"Verify the deliverable",dependencies:["work-1"],riskLevel:"high",requiresCeoApproval:true};
 const d=await tracked({...d0,highRiskApprovalRequired:true,plan:{...d0.plan,workItems:[d0.plan.workItems[0],second]}});
 await repo.decide({organizationId:org1,planId:d.id,expectedVersion:0,actorPrincipalId:reviewer,outcome:"approved",reason:"Approved with a separate high-risk gate.",findings:[],decidedAt:"2026-12-06T12:00:00.000Z"});
 const firstTask=randomUUID(),secondTask=randomUUID();
 const result=await repo.createDraftTasks({organizationId:org1,planId:d.id,expectedVersion:1,actorPrincipalId:reviewer,taskIds:[firstTask,secondTask],createdAt:"2026-12-06T12:01:00.000Z"});
 assert.equal(result.tasks.length,2);assert.equal(result.tasks[0].state,"draft");assert.equal(result.tasks[1].state,"draft");
 const edges=await withTenantTransaction(pool,org1,c=>c.query('SELECT task_id AS "taskId",depends_on_task_id AS "dependsOnTaskId" FROM public.company_work_plan_task_dependencies WHERE organization_id=$1::uuid AND plan_id=$2::uuid',[org1,d.id]));
 assert.deepEqual(edges.rows,[{taskId:secondTask,dependsOnTaskId:firstTask}]);
 assert.equal(await taskRepo.requiresPlanTaskApproval(org1,firstTask),false);
 assert.equal(await taskRepo.requiresPlanTaskApproval(org1,secondTask),true);
});

test("concurrent conversion retries create one task batch and return the same task IDs",async()=>{
 const d=await tracked(draft());
 await repo.decide({organizationId:org1,planId:d.id,expectedVersion:0,actorPrincipalId:reviewer,outcome:"approved",reason:"Approved for draft task creation.",findings:[],decidedAt:"2026-12-06T12:00:00.000Z"});
 const commands=[
  repo.createDraftTasks({organizationId:org1,planId:d.id,expectedVersion:1,actorPrincipalId:reviewer,taskIds:[randomUUID()],createdAt:"2026-12-06T12:01:00.000Z"}),
  repo.createDraftTasks({organizationId:org1,planId:d.id,expectedVersion:1,actorPrincipalId:reviewer,taskIds:[randomUUID()],createdAt:"2026-12-06T12:01:01.000Z"}),
 ];
 const results=await Promise.all(commands);
 assert.equal(results.filter(x=>x.alreadyCreated===false).length,1);
 assert.equal(results.filter(x=>x.alreadyCreated===true).length,1);
 assert.equal(results[0].tasks[0].id,results[1].tasks[0].id);
 const count=await withTenantTransaction(pool,org1,c=>c.query('SELECT count(*)::integer AS count FROM public.company_work_plan_task_links WHERE organization_id=$1::uuid AND plan_id=$2::uuid',[org1,d.id]));
 assert.equal(count.rows[0].count,1);
});

test("task batch failure rolls back every inserted task and conversion marker",async()=>{
 const base=draft();
 const second={...base.plan.workItems[0],id:"work-2",title:"Second deliverable",dependencies:["work-1"]};
 const secondPlan=await tracked({...base,plan:{...base.plan,workItems:[base.plan.workItems[0],second]}});
 await repo.decide({organizationId:org1,planId:secondPlan.id,expectedVersion:0,actorPrincipalId:reviewer,outcome:"approved",reason:"Approved for atomicity test.",findings:[],decidedAt:"2026-12-06T12:00:00.000Z"});
 const existingTask=randomUUID();extraTaskIds.push(existingTask);
 await withTenantTransaction(pool,org1,c=>c.query(`INSERT INTO public.tasks(id,organization_id,project_id,title,description,created_by_principal_id,accountable_owner_principal_id,state,version,work_cycle,blockers,evidence,scope_resource_type,scope_resource_id,created_at,updated_at)
  VALUES($1::uuid,$2::uuid,$3::uuid,'Collision task','Collision fixture',$4::uuid,$4::uuid,'draft',0,1,'[]'::jsonb,'[]'::jsonb,'project',$3::text,CURRENT_TIMESTAMP,CURRENT_TIMESTAMP)`,[existingTask,org1,project,actor]));
 const firstTask=randomUUID();
 await assert.rejects(repo.createDraftTasks({organizationId:org1,planId:secondPlan.id,expectedVersion:1,actorPrincipalId:reviewer,taskIds:[firstTask,existingTask],createdAt:"2026-12-06T12:01:00.000Z"}));
 const state=await repo.findById(org1,secondPlan.id);
 assert.equal(state.version,1);assert.equal(state.draftTasksCreatedAt,null);assert.equal(state.draftTasksCreatedCount,null);
 const partial=await withTenantTransaction(pool,org1,c=>c.query('SELECT count(*)::integer AS count FROM public.tasks WHERE organization_id=$1::uuid AND id=$2::uuid',[org1,firstTask]));
 assert.equal(partial.rows[0].count,0);
});

test("only a separately authorized human executive can convert an approved plan",async()=>{
 const d=await tracked(draft());
 await repo.decide({organizationId:org1,planId:d.id,expectedVersion:0,actorPrincipalId:reviewer,outcome:"approved",reason:"Approved.",findings:[],decidedAt:"2026-12-06T12:00:00.000Z"});
 await assert.rejects(repo.createDraftTasks({organizationId:org1,planId:d.id,expectedVersion:1,actorPrincipalId:actor,taskIds:[randomUUID()],createdAt:"2026-12-06T12:01:00.000Z"}),CompanyWorkPlanTaskCreationForbiddenError);
 await assert.rejects(repo.createDraftTasks({organizationId:org1,planId:d.id,expectedVersion:1,actorPrincipalId:"33000000-0000-4000-8000-000000000003",taskIds:[randomUUID()],createdAt:"2026-12-06T12:01:00.000Z"}),CompanyWorkPlanTaskCreationForbiddenError);
 const stored=await repo.findById(org1,d.id);assert.equal(stored.version,1);assert.equal(stored.draftTasksCreatedAt,null);
});

test("task conversion revalidates accountable manager profile status",async()=>{
 const d=await tracked(draft());
 await repo.decide({organizationId:org1,planId:d.id,expectedVersion:0,actorPrincipalId:reviewer,outcome:"approved",reason:"Approved.",findings:[],decidedAt:"2026-12-06T12:00:00.000Z"});
 await withTenantTransaction(pool,org1,c=>c.query("UPDATE public.workforce_profiles SET status='suspended' WHERE organization_id=$1::uuid AND id=$2::uuid",[org1,ceo]));
 try{
  await assert.rejects(repo.createDraftTasks({organizationId:org1,planId:d.id,expectedVersion:1,actorPrincipalId:reviewer,taskIds:[randomUUID()],createdAt:"2026-12-06T12:01:00.000Z"}),CompanyWorkPlanAccountableManagerUnavailableError);
 }finally{
  await withTenantTransaction(pool,org1,c=>c.query("UPDATE public.workforce_profiles SET status='active' WHERE organization_id=$1::uuid AND id=$2::uuid",[org1,ceo]));
 }
 const stored=await repo.findById(org1,d.id);assert.equal(stored.draftTasksCreatedAt,null);
});

test("CEO approval atomically moves the exact high-risk task snapshot to Ready",async()=>{
 const base=draft();const highRiskItem={...base.plan.workItems[0],riskLevel:"high",requiresCeoApproval:true};
 const plan=await tracked({...base,highRiskApprovalRequired:true,plan:{...base.plan,workItems:[highRiskItem]}});
 await repo.decide({organizationId:org1,planId:plan.id,expectedVersion:0,actorPrincipalId:reviewer,outcome:"approved",reason:"Approve the plan for task drafting.",findings:[],decidedAt:"2026-12-06T13:00:00.000Z"});
 const taskId=randomUUID();await repo.createDraftTasks({organizationId:org1,planId:plan.id,expectedVersion:1,actorPrincipalId:reviewer,taskIds:[taskId],createdAt:"2026-12-06T13:01:00.000Z"});
 const task=await taskRepo.findById(org1,taskId);assert.equal(task.state,"draft");assert.equal(task.requiresCeoApproval,true);assert.equal(task.assigneePrincipalId,null);
 const provenance=await taskRepo.findPlanTaskApprovalContext(org1,taskId);assert.ok(provenance);
 const binding=createTaskReadinessApprovalBinding(task,provenance);
 const approvalId=randomUUID();const requestedAt="2026-12-06T13:02:00.000Z";
 const approvalRepo=new PostgresApprovalRepository(pool,taskRepo);
 const request=await approvalRepo.createRequested({
  draft:createDraftApproval({id:approvalId,organizationId:org1,requesterPrincipalId:actor,createdAt:requestedAt}),
  command:{type:"request",actionType:binding.actionType,target:binding.target,payloadHash:binding.payloadHash,policyVersion:"task-readiness-policy-v1",expiresAt:"2026-12-07T13:02:00.000Z"},
  context:{organizationId:org1,actorPrincipalId:actor,expectedVersion:0,occurredAt:requestedAt},actorKind:"human",
  snapshot:{actionType:binding.actionType,target:binding.target,payloadHash:binding.payloadHash,previewHash:null,payloadSnapshot:binding.payloadSnapshot},
 });
 assert.equal(request.ok,true);assert.equal(request.approval.state,"requested");
 const decision=await approvalRepo.transition({organizationId:org1,approvalRequestId:approvalId,expectedVersion:1,actorKind:"human",context:{organizationId:org1,actorPrincipalId:reviewer,expectedVersion:1,occurredAt:"2026-12-06T13:03:00.000Z"},command:{type:"decide",outcome:"approved",reason:"The task contract and evidence requirements are complete.",findings:[]}});
 assert.equal(decision.ok,true);assert.equal(decision.approval.state,"approved");
 const ready=await taskRepo.findById(org1,taskId);assert.equal(ready.state,"ready");assert.equal(ready.version,1);assert.equal(ready.assigneePrincipalId,null);assert.equal(ready.readinessApprovalState,"approved");
 const events=await approvalRepo.events(org1,approvalId);assert.equal(events.length,2);
 assert.deepEqual(events[1].eventPayload.appliedTaskReadiness,{taskId,planId:plan.id,workItemId:"work-1",previousVersion:0,newVersion:1});
});

test("task readiness approval rejects non-executives and rolls back when the reviewed task version is stale",async()=>{
 const base=draft();const highRiskItem={...base.plan.workItems[0],riskLevel:"high",requiresCeoApproval:true};
 const plan=await tracked({...base,highRiskApprovalRequired:true,plan:{...base.plan,workItems:[highRiskItem]}});
 await repo.decide({organizationId:org1,planId:plan.id,expectedVersion:0,actorPrincipalId:reviewer,outcome:"approved",reason:"Approve for drafting.",findings:[],decidedAt:"2026-12-06T14:00:00.000Z"});
 const taskId=randomUUID();await repo.createDraftTasks({organizationId:org1,planId:plan.id,expectedVersion:1,actorPrincipalId:reviewer,taskIds:[taskId],createdAt:"2026-12-06T14:01:00.000Z"});
 const task=await taskRepo.findById(org1,taskId);const provenance=await taskRepo.findPlanTaskApprovalContext(org1,taskId);const binding=createTaskReadinessApprovalBinding(task,provenance);
 const approvalId=randomUUID();const requestedAt="2026-12-06T14:02:00.000Z";const approvalRepo=new PostgresApprovalRepository(pool,taskRepo);
 await approvalRepo.createRequested({draft:createDraftApproval({id:approvalId,organizationId:org1,requesterPrincipalId:actor,createdAt:requestedAt}),command:{type:"request",actionType:binding.actionType,target:binding.target,payloadHash:binding.payloadHash,policyVersion:"task-readiness-policy-v1",expiresAt:"2026-12-07T14:02:00.000Z"},context:{organizationId:org1,actorPrincipalId:actor,expectedVersion:0,occurredAt:requestedAt},actorKind:"human",snapshot:{actionType:binding.actionType,target:binding.target,payloadHash:binding.payloadHash,previewHash:null,payloadSnapshot:binding.payloadSnapshot}});
 await assert.rejects(approvalRepo.transition({organizationId:org1,approvalRequestId:approvalId,expectedVersion:1,actorKind:"human",context:{organizationId:org1,actorPrincipalId:"22000000-0000-4000-8000-000000000002",expectedVersion:1,occurredAt:"2026-12-06T14:03:00.000Z"},command:{type:"decide",outcome:"approved",reason:"Non-executive attempt.",findings:[]}}),ApprovalTaskReadinessForbiddenError);
 await withTenantTransaction(pool,org1,c=>c.query("UPDATE public.tasks SET title='Changed after request',version=version+1 WHERE organization_id=$1::uuid AND id=$2::uuid",[org1,taskId]));
 await assert.rejects(approvalRepo.transition({organizationId:org1,approvalRequestId:approvalId,expectedVersion:1,actorKind:"human",context:{organizationId:org1,actorPrincipalId:reviewer,expectedVersion:1,occurredAt:"2026-12-06T14:04:00.000Z"},command:{type:"decide",outcome:"approved",reason:"Stale task snapshot.",findings:[]}}),TaskReadinessApprovalConflictError);
 const events=await approvalRepo.events(org1,approvalId);assert.equal(events.length,1);
 const stored=await approvalRepo.list(org1,{state:"requested",limit:10,offset:0});assert.ok(stored.items.some(x=>x.approval.id===approvalId));
 const staleTask=await taskRepo.findById(org1,taskId);assert.equal(staleTask.state,"draft");assert.equal(staleTask.version,1);
});


test("task edits and readiness requests serialize so no stale CEO snapshot can remain pending",async()=>{
 const base=draft();
 const highRiskItem={...base.plan.workItems[0],riskLevel:"high",requiresCeoApproval:true};
 const plan=await tracked({...base,highRiskApprovalRequired:true,plan:{...base.plan,workItems:[highRiskItem]}});
 await repo.decide({organizationId:org1,planId:plan.id,expectedVersion:0,actorPrincipalId:reviewer,outcome:"approved",reason:"Approved for readiness-race proof.",findings:[],decidedAt:"2026-12-06T15:00:00.000Z"});
 const taskId=randomUUID();
 await repo.createDraftTasks({organizationId:org1,planId:plan.id,expectedVersion:1,actorPrincipalId:reviewer,taskIds:[taskId],createdAt:"2026-12-06T15:01:00.000Z"});
 const task=await taskRepo.findById(org1,taskId);
 const provenance=await taskRepo.findPlanTaskApprovalContext(org1,taskId);
 const binding=createTaskReadinessApprovalBinding(task,provenance);
 const revised=transitionTask(task,{type:"revise_draft",title:"Revised after CEO preparation",description:task.description,accountableOwnerPrincipalId:actor,scope:task.scope,acceptanceCriteria:task.acceptanceCriteria},{actorPrincipalId:actor,expectedVersion:task.version,occurredAt:"2026-12-06T15:02:00.000Z"});
 assert.equal(revised.ok,true);
 if(!revised.ok)return;
 const approvalId=randomUUID();
 const requestedAt=new Date().toISOString();
 const expiresAt=new Date(Date.now()+60*60*1000).toISOString();
 const approvalRepo=new PostgresApprovalRepository(pool,taskRepo);
 const requestCommand={
  draft:createDraftApproval({id:approvalId,organizationId:org1,requesterPrincipalId:actor,createdAt:requestedAt}),
  command:{type:"request",actionType:binding.actionType,target:binding.target,payloadHash:binding.payloadHash,policyVersion:"task-readiness-policy-v1",expiresAt},
  context:{organizationId:org1,actorPrincipalId:actor,expectedVersion:0,occurredAt:requestedAt},
  actorKind:"human",
  snapshot:{actionType:binding.actionType,target:binding.target,payloadHash:binding.payloadHash,previewHash:null,payloadSnapshot:binding.payloadSnapshot},
 };
 const outcomes=await Promise.allSettled([
  taskRepo.update(revised.task,task.version),
  approvalRepo.createRequested(requestCommand),
 ]);
 const editSucceeded=outcomes[0].status==="fulfilled"&&outcomes[0].value!==null;
 const requestSucceeded=outcomes[1].status==="fulfilled"&&outcomes[1].value.ok===true;
 assert.notEqual(editSucceeded,requestSucceeded,"exactly one concurrent operation must win the shared task lock");
 const stored=await taskRepo.findById(org1,taskId);
 const pending=await approvalRepo.list(org1,{state:"requested",limit:100,offset:0});
 const taskRequests=pending.items.filter(item=>item.approval.target?.resourceType==="task"&&item.approval.target.resourceId===taskId);
 if(requestSucceeded){
  assert.equal(outcomes[0].status,"rejected");
  assert.equal(outcomes[0].reason instanceof TaskReadinessApprovalPendingError,true);
  assert.equal(stored.version,0);
  assert.equal(stored.title,task.title);
  assert.equal(taskRequests.length,1);
  assert.equal(taskRequests[0].approval.payloadHash,binding.payloadHash);
 }else{
  assert.equal(outcomes[0].status,"fulfilled");
  assert.equal(stored.version,1);
  assert.equal(stored.title,revised.task.title);
  assert.equal(taskRequests.length,0);
  assert.equal(outcomes[1].status,"rejected");
  assert.equal(outcomes[1].reason instanceof TaskReadinessApprovalSnapshotConflictError,true);
 }
});

test("CEO readiness decision locks owner membership before the task row so a concurrent edit does not deadlock",async()=>{
 const base=draft();const highRiskItem={...base.plan.workItems[0],riskLevel:"high",requiresCeoApproval:true};
 const plan=await tracked({...base,highRiskApprovalRequired:true,plan:{...base.plan,workItems:[highRiskItem]}});
 await repo.decide({organizationId:org1,planId:plan.id,expectedVersion:0,actorPrincipalId:reviewer,outcome:"approved",reason:"Approved for the lock-order regression.",findings:[],decidedAt:"2026-12-08T10:00:00.000Z"});
 const taskId=randomUUID();
 await repo.createDraftTasks({organizationId:org1,planId:plan.id,expectedVersion:1,actorPrincipalId:reviewer,taskIds:[taskId],createdAt:"2026-12-08T10:01:00.000Z"});
 const task=await taskRepo.findById(org1,taskId);
 const provenance=await taskRepo.findPlanTaskApprovalContext(org1,taskId);
 const binding=createTaskReadinessApprovalBinding(task,provenance);
 const editor=await pool.connect();const decider=await pool.connect();
 let editorOpen=false;let deciderOpen=false;
 let notifyMembershipAttempt;const membershipAttempted=new Promise(resolve=>{notifyMembershipAttempt=resolve;});
 let decisionPromise;
 try{
  await editor.query("BEGIN");editorOpen=true;
  await editor.query("SELECT set_config('app.organization_id',$1,true)",[org1]);
  await editor.query("SELECT pg_advisory_xact_lock(hashtextextended($1,0))",[org1+":task.ready:"+taskId]);
  const ownerLock=await editor.query("SELECT public.company_os_lock_active_tenant_principals($1::uuid,$2::uuid[]) AS authorized",[org1,[actor]]);
  assert.equal(ownerLock.rows[0]?.authorized,true);

  await decider.query("BEGIN");deciderOpen=true;
  await decider.query("SELECT set_config('app.organization_id',$1,true)",[org1]);
  const decisionClient={
   query:async(sql,values)=>{
    const pending=decider.query(sql,values);
    if(typeof sql==="string"&&sql.includes("company_os_lock_active_tenant_principals"))notifyMembershipAttempt();
    return pending;
   },
  };
  decisionPromise=taskRepo.applyApprovedReadinessInTransaction(decisionClient,{
   organizationId:org1,taskId,actorPrincipalId:reviewer,expectedTaskVersion:task.version,
   payloadHash:binding.payloadHash,payloadSnapshot:binding.payloadSnapshot,occurredAt:"2026-12-08T10:02:00.000Z",
  }).then(value=>({value}),error=>({error}));

  let timeout;
  try{
   await Promise.race([membershipAttempted,new Promise((_,reject)=>{timeout=setTimeout(()=>reject(new Error("CEO decision never attempted the owner-membership lock.")),5000);})]);
  }finally{if(timeout)clearTimeout(timeout);}

  // The edit already owns the same owner-membership lock. With a
  // membership-before-task order, the decision waits here without holding
  // the task row, so the edit can take the row, commit and release membership.
  const locked=await editor.query("SELECT id FROM public.tasks WHERE organization_id=$1::uuid AND id=$2::uuid FOR UPDATE",[org1,taskId]);
  assert.equal(locked.rowCount,1);
  await editor.query("UPDATE public.tasks SET title='Concurrent edit before CEO decision',version=version+1,updated_at=CURRENT_TIMESTAMP WHERE organization_id=$1::uuid AND id=$2::uuid",[org1,taskId]);
  await editor.query("COMMIT");editorOpen=false;

  const outcome=await decisionPromise;
  assert.ok(outcome.error instanceof TaskReadinessApprovalConflictError);
  assert.match(outcome.error.message,/version changed/i);
  const stored=await taskRepo.findById(org1,taskId);
  assert.equal(stored.version,1);
  assert.equal(stored.state,"draft");
  assert.equal(stored.title,"Concurrent edit before CEO decision");
 }finally{
  if(editorOpen){await editor.query("ROLLBACK").catch(()=>{});}
  if(deciderOpen){await decider.query("ROLLBACK").catch(()=>{});}
  editor.release();decider.release();
 }
});

test("pending plans cannot be converted even by an authorized CEO",async()=>{
 const d=await tracked(draft());
 await assert.rejects(repo.createDraftTasks({organizationId:org1,planId:d.id,expectedVersion:0,actorPrincipalId:reviewer,taskIds:[randomUUID()],createdAt:"2026-12-06T12:01:00.000Z"}),CompanyWorkPlanInvalidTransitionError);
});
