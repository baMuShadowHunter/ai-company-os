import test from "node:test";
import assert from "node:assert/strict";
import { FounderApprovalService, FounderApprovalForbiddenError } from "../src/application/approvals/founder-approval-service.ts";

const workspaceId="10000000-0000-4000-8000-000000000001";
const founderId="11000000-0000-4000-8000-000000000001";
const aiId="12000000-0000-4000-8000-000000000001";
const approvalId="a1000000-0000-4000-8000-000000000001";
const sha="sha256:"+"a".repeat(64);
const target={resourceType:"github_pull_request",resourceId:"repo/pull/7"};
const snapshot={actionType:"github.merge",target,payloadHash:sha,previewHash:null,payloadSnapshot:'{"actionType":"github.merge","target":{"resourceId":"repo/pull/7","resourceType":"github_pull_request"}}'};
const aiContext={workspaceId,actorId:aiId,actorKind:"ai_employee"};
const founderContext={workspaceId,actorId:founderId,actorKind:"founder"};

function setup(){
 const calls=[];
 let draft=null;
 const repository={
  async createDraft(input){calls.push({op:"createDraft",input});draft={id:input.id,workspaceId,requesterActorId:aiId,state:"draft",version:0,createdAt:input.createdAt,updatedAt:input.createdAt,actionType:null,target:null,payloadHash:null,policyVersion:null,expiresAt:null,decision:null,revokedByActorId:null,revocationReason:null,expiredAt:null,consumedByActorId:null,consumedAt:null};return draft;},
  async get(ctx,id){calls.push({op:"get",ctx,id});return draft?{approval:draft,snapshot:null}:null;},
  async list(ctx,options){calls.push({op:"list",ctx,options});return{items:[],total:0,limit:options.limit,offset:options.offset};},
  async events(ctx,id){calls.push({op:"events",ctx,id});return[];},
  async transition(input){calls.push({op:"transition",input});return{ok:true,approval:{...draft,state:input.command.type==="request"?"requested":"approved",version:input.expectedVersion+1},event:{}};},
 };
 const service=new FounderApprovalService({repository,ids:{next:()=>approvalId},clock:{now:()=>"2026-12-09T07:00:00.000Z"}});
 return{service,calls};
}

test("AI employee actor can create a draft through trusted application context",async()=>{
 const fake=setup();
 const draft=await fake.service.createDraft(aiContext);
 assert.equal(draft.requesterActorId,aiId);
 assert.equal(fake.calls[0].op,"createDraft");
});

test("Founder can list inbox, but an AI actor cannot read Founder approval decisions",async()=>{
 const fake=setup();
 await fake.service.list(founderContext,{limit:50,offset:0,state:"requested"});
 assert.equal(fake.calls[0].op,"list");
 await assert.rejects(()=>fake.service.list(aiContext,{limit:50,offset:0}),FounderApprovalForbiddenError);
});

test("request transition requires immutable payload snapshot and remains server actor scoped",async()=>{
 const fake=setup();
 await fake.service.createDraft(aiContext);
 await assert.rejects(()=>fake.service.transition(aiContext,approvalId,0,{
  type:"request",actionType:"github.merge",target,payloadHash:sha,policyVersion:"policy-v1",expiresAt:"2026-12-09T08:00:00.000Z"
 }),/canonical payload snapshot/);
 const result=await fake.service.transition(aiContext,approvalId,0,{
  type:"request",actionType:"github.merge",target,payloadHash:sha,policyVersion:"policy-v1",expiresAt:"2026-12-09T08:00:00.000Z"
 },snapshot);
 assert.equal(result.ok,true);
 const transition=fake.calls.find(call=>call.op==="transition");
 assert.equal(transition.input.context.actorId,aiId);
 assert.equal(transition.input.context.actorKind,"ai_employee");
 assert.deepEqual(transition.input.snapshot,snapshot);
});

test("only Founder service method exposes human decision/revocation command",async()=>{
 const fake=setup();
 await assert.rejects(()=>fake.service.decide(aiContext,approvalId,1,{
  type:"decide",outcome:"approved",reason:null,findings:[]
 }),FounderApprovalForbiddenError);
});
