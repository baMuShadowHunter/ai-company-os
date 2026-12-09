import test from "node:test";
import assert from "node:assert/strict";
import {
  createFounderApprovalDraft,
  transitionFounderApproval,
} from "../src/domain/founder-approval.ts";

const workspaceId="10000000-0000-4000-8000-000000000001";
const founderId="11000000-0000-4000-8000-000000000001";
const aiId="12000000-0000-4000-8000-000000000001";
const systemId="13000000-0000-4000-8000-000000000001";
const approvalId="a1000000-0000-4000-8000-000000000001";
const payloadHash="sha256:"+"a".repeat(64);
const target={resourceType:"external_action",resourceId:"github:repo/pull/5"};
const createdAt="2026-12-09T07:00:00.000Z";
const requestedAt="2026-12-09T07:01:00.000Z";
const decidedAt="2026-12-09T07:02:00.000Z";
const expiresAt="2026-12-09T08:00:00.000Z";

function context(actorId,actorKind,expectedVersion,occurredAt=createdAt,ws=workspaceId){
 return {workspaceId:ws,actorId,actorKind,expectedVersion,occurredAt};
}
function request(input={}){
 const draft=createFounderApprovalDraft({id:approvalId,workspaceId,requesterActorId:aiId,createdAt,...input});
 return transitionFounderApproval(draft,{type:"request",actionType:"github.merge",target,payloadHash,policyVersion:"policy-v1",expiresAt},
  context(aiId,"ai_employee",0,requestedAt));
}
function approve(){
 const result=request();
 assert.equal(result.ok,true);
 return transitionFounderApproval(result.approval,{type:"decide",outcome:"approved",reason:null,findings:[]},
  context(founderId,"founder",1,decidedAt));
}

test("creates a draft with typed actor identity and no organization or principal fields",()=>{
 const draft=createFounderApprovalDraft({id:approvalId,workspaceId,requesterActorId:aiId,createdAt});
 assert.equal(draft.state,"draft");
 assert.equal(draft.version,0);
 assert.equal(draft.workspaceId,workspaceId);
 assert.equal(draft.requesterActorId,aiId);
 assert.equal("organizationId" in draft,false);
 assert.equal("requesterPrincipalId" in draft,false);
});

test("only the recorded Founder or AI requester may submit a bounded immutable action request",()=>{
 const draft=createFounderApprovalDraft({id:approvalId,workspaceId,requesterActorId:aiId,createdAt});
 const mismatch=transitionFounderApproval(draft,{type:"request",actionType:"github.merge",target,payloadHash,policyVersion:"policy-v1",expiresAt},
  context(founderId,"founder",0,requestedAt));
 assert.equal(mismatch.ok,false);
 assert.equal(mismatch.code,"invalid_requester");
 const ok=transitionFounderApproval(draft,{type:"request",actionType:"github.merge",target,payloadHash,policyVersion:"policy-v1",expiresAt},
  context(aiId,"ai_employee",0,requestedAt));
 assert.equal(ok.ok,true);
 assert.equal(ok.approval.state,"requested");
 assert.equal(ok.approval.version,1);
 assert.equal(ok.event.actorId,aiId);
 assert.equal(ok.event.actorKind,"ai_employee");
});

test("request rejects weak hashes, incomplete target and expired timestamps",()=>{
 const draft=createFounderApprovalDraft({id:approvalId,workspaceId,requesterActorId:aiId,createdAt});
 for(const command of [
  {type:"request",actionType:"github.merge",target,payloadHash:"sha256:bad",policyVersion:"policy-v1",expiresAt},
  {type:"request",actionType:"github.merge",target:{resourceType:"",resourceId:"x"},payloadHash,policyVersion:"policy-v1",expiresAt},
  {type:"request",actionType:"github.merge",target,payloadHash,policyVersion:"policy-v1",expiresAt:requestedAt},
 ]) {
  const result=transitionFounderApproval(draft,command,context(aiId,"ai_employee",0,requestedAt));
  assert.equal(result.ok,false);
  assert.equal(result.code==="invalid_approval_payload"||result.code==="invalid_expiry",true);
 }
});

test("only a different Founder actor may approve an AI employee request",()=>{
 const requested=request();
 assert.equal(requested.ok,true);
 const aiDecision=transitionFounderApproval(requested.approval,{type:"decide",outcome:"approved",reason:null,findings:[]},
  context(aiId,"ai_employee",1,decidedAt));
 assert.equal(aiDecision.ok,false);
 assert.equal(aiDecision.code,"founder_decision_required");
 const founderDecision=transitionFounderApproval(requested.approval,{type:"decide",outcome:"approved",reason:null,findings:[]},
  context(founderId,"founder",1,decidedAt));
 assert.equal(founderDecision.ok,true);
 assert.equal(founderDecision.approval.state,"approved");
 assert.equal(founderDecision.approval.decision.decidedByActorId,founderId);
});

test("requester cannot approve its own request even when requester is the Founder",()=>{
 const draft=createFounderApprovalDraft({id:approvalId,workspaceId,requesterActorId:founderId,createdAt});
 const submitted=transitionFounderApproval(draft,{type:"request",actionType:"external.delete",target,payloadHash,policyVersion:"policy-v1",expiresAt},
  context(founderId,"founder",0,requestedAt));
 assert.equal(submitted.ok,true);
 const self=transitionFounderApproval(submitted.approval,{type:"decide",outcome:"approved",reason:null,findings:[]},
  context(founderId,"founder",1,decidedAt));
 assert.equal(self.ok,false);
 assert.equal(self.code,"requester_cannot_approve");
});

test("rejection requires a reason and changes requested requires actionable findings",()=>{
 const submitted=request();
 const reject=transitionFounderApproval(submitted.approval,{type:"decide",outcome:"rejected",reason:null,findings:[]},
  context(founderId,"founder",1,decidedAt));
 assert.equal(reject.code,"missing_decision_reason");
 const changes=transitionFounderApproval(submitted.approval,{type:"decide",outcome:"changes_requested",reason:"Needs review",findings:[]},
  context(founderId,"founder",1,decidedAt));
 assert.equal(changes.code,"missing_review_findings");
});

test("only a system actor may consume and exact action, target and hash must match",()=>{
 const approved=approve();
 assert.equal(approved.ok,true);
 const aiConsume=transitionFounderApproval(approved.approval,{type:"consume",actionType:"github.merge",target,payloadHash},
  context(aiId,"ai_employee",2,"2026-12-09T07:03:00.000Z"));
 assert.equal(aiConsume.code,"system_actor_required");
 const mismatch=transitionFounderApproval(approved.approval,{type:"consume",actionType:"github.merge",target:{...target,resourceId:"another"},payloadHash},
  context(systemId,"system",2,"2026-12-09T07:03:00.000Z"));
 assert.equal(mismatch.code,"payload_mismatch");
 const consumed=transitionFounderApproval(approved.approval,{type:"consume",actionType:"github.merge",target,payloadHash},
  context(systemId,"system",2,"2026-12-09T07:03:00.000Z"));
 assert.equal(consumed.ok,true);
 assert.equal(consumed.approval.state,"consumed");
 assert.equal(consumed.approval.consumedByActorId,systemId);
});

test("only Founder may revoke and only system may expire",()=>{
 const submitted=request();
 const aiRevoke=transitionFounderApproval(submitted.approval,{type:"revoke",reason:"cancel"},
  context(aiId,"ai_employee",1,"2026-12-09T07:03:00.000Z"));
 assert.equal(aiRevoke.code,"founder_decision_required");
 const revoked=transitionFounderApproval(submitted.approval,{type:"revoke",reason:"Founder cancelled"},
  context(founderId,"founder",1,"2026-12-09T07:03:00.000Z"));
 assert.equal(revoked.ok,true);
 assert.equal(revoked.approval.state,"revoked");
 const aiExpire=transitionFounderApproval(submitted.approval,{type:"expire"},
  context(aiId,"ai_employee",1,"2026-12-09T08:00:00.000Z"));
 assert.equal(aiExpire.code,"system_actor_required");
 const expired=transitionFounderApproval(submitted.approval,{type:"expire"},
  context(systemId,"system",1,"2026-12-09T08:00:00.000Z"));
 assert.equal(expired.ok,true);
 assert.equal(expired.approval.state,"expired");
});

test("enforces workspace scope, optimistic version and expiry before decision/consumption",()=>{
 const submitted=request();
 const otherWs=transitionFounderApproval(submitted.approval,{type:"decide",outcome:"approved",reason:null,findings:[]},
  context(founderId,"founder",1,decidedAt,"20000000-0000-4000-8000-000000000001"));
 assert.equal(otherWs.code,"invalid_context");
 const stale=transitionFounderApproval(submitted.approval,{type:"decide",outcome:"approved",reason:null,findings:[]},
  context(founderId,"founder",0,decidedAt));
 assert.equal(stale.code,"version_conflict");
 const expired=transitionFounderApproval(submitted.approval,{type:"decide",outcome:"approved",reason:null,findings:[]},
  context(founderId,"founder",1,expiresAt));
 assert.equal(expired.code,"approval_expired");
});

test("every successful transition appends a contiguous versioned event",()=>{
 const submitted=request();
 assert.equal(submitted.ok,true);
 const approved=transitionFounderApproval(submitted.approval,{type:"decide",outcome:"approved",reason:null,findings:[]},
  context(founderId,"founder",1,decidedAt));
 assert.equal(approved.ok,true);
 assert.deepEqual(
  [submitted.event.previousVersion,submitted.event.newVersion,approved.event.previousVersion,approved.event.newVersion],
  [0,1,1,2],
 );
});
