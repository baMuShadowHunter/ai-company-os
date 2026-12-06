import test from "node:test";
import assert from "node:assert/strict";
import { createDraftTask } from "../src/domain/task.ts";
import { createTaskReadinessApprovalBinding, TaskReadinessApprovalAlreadyRequestedError, TaskReadinessApprovalSnapshotConflictError } from "../src/domain/task-readiness-approval.ts";
import { ApprovalForbiddenError } from "../src/application/approvals/approval-service.ts";
import { TaskReadinessApprovalService } from "../src/application/approvals/task-readiness-approval-service.ts";

const organizationId="10000000-0000-4000-8000-000000000001";
const owner="11000000-0000-4000-8000-000000000001";
const other="11000000-0000-4000-8000-000000000002";
const taskId="41000000-0000-4000-8000-000000000001";
const provenance={
 planId:"31000000-0000-4000-8000-000000000001",workItemId:"work-item-1",sourcePlanVersion:1,
 departmentId:"engineering",accountableManagerProfileId:"91000000-0000-4000-8000-000000000011",accountableManagerTitle:"Founder & CEO",suggestedSpecialistTitle:"Software Engineer",requiredCapability:"typescript",deliverable:"A tested implementation",
 evidenceRequirement:"Passing tests and review evidence",riskLevel:"high",requiresCeoApproval:true,
 suggestedSpecialistProfileId:"91000000-0000-4000-8000-000000000001",
};
const baseTask=createDraftTask({
 id:taskId,organizationId,projectId:"21000000-0000-4000-8000-000000000001",
 title:"Implement critical change",description:"A reviewed task contract.",
 createdByPrincipalId:owner,accountableOwnerPrincipalId:owner,
 scope:{resourceType:"company_work_plan",resourceId:provenance.planId},
 acceptanceCriteria:[{id:"criterion-1",description:"All tests pass."}],
 createdAt:"2026-12-06T12:00:00.000Z",
});
const task={...baseTask,requiresCeoApproval:true};
const context={organizationId,principalId:owner,principalKind:"human",authSubject:"auth-user",membershipId:"membership-1"};
function setup(options={}) {
 const calls={requests:[],taskReads:[],provenanceReads:[]};
 const taskValue=options.task??task;
 const service=new TaskReadinessApprovalService({
  tasks:{async get(ctx,id){calls.taskReads.push({ctx,id});return options.taskResult??{ok:true,task:taskValue};}},
  repository:{async findPlanTaskApprovalContext(org,id){calls.provenanceReads.push({org,id});return options.provenance===undefined?provenance:options.provenance;}},
  approvals:{async createRequest(ctx,command,snapshot){calls.requests.push({ctx,command,snapshot});if(options.approvalError)throw options.approvalError;return options.approvalResult??{ok:true,approval:{id:"51000000-0000-4000-8000-000000000001"}};}},
  policy:{async resolve(input){if(options.policyError)throw options.policyError;return options.policy??{policyVersion:"task-readiness-policy-v1",expiresAt:"2026-12-07T12:00:00.000Z"};}},
  clock:{now:()=>"2026-12-06T12:00:00.000Z"},
 });
 return {service,calls};
}

test("accountable owner submits an immutable version-bound readiness approval request",async()=>{
 const f=setup();const result=await f.service.request(context,taskId,0);
 assert.equal(result.ok,true);assert.equal(result.approvalRequestId,"51000000-0000-4000-8000-000000000001");assert.equal(result.alreadyRequested,false);
 assert.equal(f.calls.requests.length,1);
 const {command,snapshot}=f.calls.requests[0];
 assert.equal(command.actionType,"task.ready");assert.deepEqual(command.target,{resourceType:"task",resourceId:taskId});
 assert.equal(command.policyVersion,"task-readiness-policy-v1");assert.equal(command.expiresAt,"2026-12-07T12:00:00.000Z");
 assert.equal(snapshot.payloadHash,createTaskReadinessApprovalBinding(task,provenance).payloadHash);
 assert.equal(JSON.parse(snapshot.payloadSnapshot).task.version,0);
});

test("a matching pending request is returned idempotently",async()=>{
 const binding=createTaskReadinessApprovalBinding(task,provenance);
 const f=setup({task:{...task,readinessApprovalId:"51000000-0000-4000-8000-000000000002",readinessApprovalState:"requested",readinessApprovalPayloadHash:binding.payloadHash}});
 const result=await f.service.request(context,taskId,0);
 assert.equal(result.ok,true);assert.equal(result.alreadyRequested,true);assert.equal(result.approvalRequestId,"51000000-0000-4000-8000-000000000002");
 assert.equal(f.calls.requests.length,0);
});

test("a different pending snapshot blocks another request",async()=>{
 const f=setup({task:{...task,readinessApprovalId:"51000000-0000-4000-8000-000000000002",readinessApprovalState:"requested",readinessApprovalPayloadHash:"sha256:"+"a".repeat(64)}});
 const result=await f.service.request(context,taskId,0);
 assert.equal(result.ok,false);assert.equal(result.code,"invalid_transition");assert.equal(f.calls.requests.length,0);
});

test("rejected or changes-requested snapshots must be revised before resubmission",async()=>{
 const binding=createTaskReadinessApprovalBinding(task,provenance);
 for(const state of ["rejected","changes_requested"]){
  const f=setup({task:{...task,readinessApprovalState:state,readinessApprovalPayloadHash:binding.payloadHash}});
  const result=await f.service.request(context,taskId,0);
  assert.equal(result.ok,false);assert.equal(result.code,"invalid_transition");assert.equal(f.calls.requests.length,0);
 }
});

test("only the accountable owner can request readiness approval",async()=>{
 const f=setup();const result=await f.service.request({...context,principalId:other},taskId,0);
 assert.equal(result.ok,false);assert.equal(result.code,"forbidden");assert.equal(f.calls.requests.length,0);
});

test("stale task versions, non-draft tasks and missing provenance are rejected",async()=>{
 const stale=setup();assert.equal((await stale.service.request(context,taskId,9)).code,"version_conflict");
 const ready=setup({task:{...task,state:"ready"}});assert.equal((await ready.service.request(context,taskId,0)).code,"invalid_transition");
 const noProvenance=setup({provenance:null});assert.equal((await noProvenance.service.request(context,taskId,0)).code,"invalid_transition");
});

test("concurrent identical submissions return the existing request and different snapshots conflict",async()=>{
 const duplicate=setup({approvalError:new TaskReadinessApprovalAlreadyRequestedError("51000000-0000-4000-8000-000000000003")});
 const existing=await duplicate.service.request(context,taskId,0);
 assert.equal(existing.ok,true);assert.equal(existing.alreadyRequested,true);assert.equal(existing.approvalRequestId,"51000000-0000-4000-8000-000000000003");
 const conflict=setup({approvalError:new TaskReadinessApprovalSnapshotConflictError()});
 const blocked=await conflict.service.request(context,taskId,0);
 assert.equal(blocked.ok,false);assert.equal(blocked.code,"invalid_transition");
});

test("approval policy must return an explicit valid future expiry",async()=>{
 const f=setup({policy:{policyVersion:"task-readiness-policy-v1",expiresAt:"2026-12-06T11:59:59.000Z"}});
 const result=await f.service.request(context,taskId,0);
 assert.equal(result.ok,false);assert.equal(result.code,"policy_unavailable");assert.equal(f.calls.requests.length,0);
});

test("approval request permission denial does not mutate the task",async()=>{
 const f=setup({approvalError:new ApprovalForbiddenError()});
 const result=await f.service.request(context,taskId,0);
 assert.equal(result.ok,false);assert.equal(result.code,"forbidden");
});
