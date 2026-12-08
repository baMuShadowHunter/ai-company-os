import test from "node:test";
import assert from "node:assert/strict";
import { ApprovalForbiddenError, ApprovalHumanDecisionRequiredError, ApprovalService } from "../src/application/approvals/approval-service.ts";

const org="10000000-0000-4000-8000-000000000001";
const human={principalId:"11000000-0000-4000-8000-000000000001",principalKind:"human",organizationId:org};
const agent={principalId:"21000000-0000-4000-8000-000000000001",principalKind:"agent",organizationId:org};
const serviceContext={principalId:"31000000-0000-4000-8000-000000000001",principalKind:"service",organizationId:org};
function setup(allowed=true) {
 const calls=[];
 const repository={
  async createDraft(input){calls.push({type:"draft",input});return{...input,state:"draft",version:0,actionType:null,target:null,payloadHash:null,policyVersion:null,expiresAt:null,decision:null,revokedByPrincipalId:null,revocationReason:null,expiredAt:null,consumedByPrincipalId:null,consumedAt:null,updatedAt:input.createdAt};},
  async createRequested(input){calls.push({type:"createRequested",input});return{ok:true,approval:{...input.draft,state:"requested",version:1,actionType:input.command.actionType,target:input.command.target,payloadHash:input.command.payloadHash,policyVersion:input.command.policyVersion,expiresAt:input.command.expiresAt,decision:null,revokedByPrincipalId:null,revocationReason:null,expiredAt:null,consumedByPrincipalId:null,consumedAt:null,updatedAt:input.context.occurredAt},event:{}};},
  async list(org,options){calls.push({type:"list",org,options});return{items:[],total:0,...options};},
  async events(org,id){calls.push({type:"events",org,id});return[];},
  async transition(input){calls.push({type:"transition",input});return null;}
 };
 const service=new ApprovalService({
  authorization:{async isAllowed(input){calls.push({type:"authorization",input});return allowed;}},
  repository,ids:{next:()=>"a1000000-0000-4000-8000-000000000001"},clock:{now:()=>"2026-12-05T10:00:00.000Z"}
 });
 return{service,calls};
}
test("draft creation requires approval.request and records verified organization context",async()=>{
 const {service,calls}=setup();
 const result=await service.createDraft(human);
 assert.equal(result.state,"draft");
 assert.equal(calls[0].input.permission,"approval.request");
 assert.equal(calls[1].input.organizationId,org);
});
test("unauthorized principals cannot create approval drafts",async()=>{
 const {service}=setup(false);
 await assert.rejects(()=>service.createDraft(human),ApprovalForbiddenError);
});
test("only a human principal can decide an approval",async()=>{
 const {service,calls}=setup();
 await assert.rejects(()=>service.transition(agent,"a1000000-0000-4000-8000-000000000001",0,
  {type:"decide",outcome:"approved",reason:null,findings:[]}),ApprovalHumanDecisionRequiredError);
 assert.equal(calls.length,0);
});
test("human approval decisions require approval.decide and carry the expected version",async()=>{
 const {service,calls}=setup();
 await service.transition(human,"a1000000-0000-4000-8000-000000000001",4,
  {type:"decide",outcome:"approved",reason:null,findings:[]});
 assert.equal(calls[0].input.permission,"approval.decide");
 assert.equal(calls[1].input.context.expectedVersion,4);
 assert.equal(calls[1].input.actorKind,"human");
});
test("only service principals can consume or expire approved actions",async()=>{
 const {service,calls}=setup();
 await assert.rejects(()=>service.transition(human,"a1000000-0000-4000-8000-000000000001",1,{type:"consume",actionType:"x",target:{resourceType:"x",resourceId:"y"},payloadHash:"sha256:"+"a".repeat(64)}),ApprovalForbiddenError);
 await service.transition(serviceContext,"a1000000-0000-4000-8000-000000000001",1,{type:"expire"});
 assert.equal(calls[0].input.permission,"approval.expire");
 assert.equal(calls[1].input.actorKind,"service");
});
test("missing expected version fails before authorization or repository calls",async()=>{
 const {service,calls}=setup();
 await assert.rejects(()=>service.transition(human,"a1000000-0000-4000-8000-000000000001",-1,{type:"request",actionType:"x",target:{resourceType:"x",resourceId:"y"},payloadHash:"sha256:"+"a".repeat(64),policyVersion:"v1",expiresAt:"2026-12-05T11:00:00.000Z"}),/expected approval version/);
 assert.equal(calls.length,0);
});

test("approval inbox requires approval.read and enforces bounded pagination", async () => {
 const {service,calls}=setup();
 const result=await service.list(human,{limit:25,offset:50,state:"requested"});
 assert.deepEqual(result,{items:[],total:0,limit:25,offset:50,state:"requested"});
 assert.equal(calls[0].input.permission,"approval.read");
 assert.deepEqual(calls[1],{type:"list",org,options:{limit:25,offset:50,state:"requested"}});
 await assert.rejects(()=>service.list(human,{limit:101,offset:0}),/limit from 1 to 100/);
});
test("unauthorized principals cannot read the approval inbox", async () => {
 const {service}=setup(false);
 await assert.rejects(()=>service.list(human,{limit:10,offset:0}),ApprovalForbiddenError);
});

test("approval event history requires approval.read and stays bound to the authenticated tenant", async () => {
 const {service,calls}=setup();
 assert.deepEqual(await service.events(human,"a1000000-0000-4000-8000-000000000001"),[]);
 assert.equal(calls[0].input.permission,"approval.read");
 assert.equal(calls[0].input.resourceId,"a1000000-0000-4000-8000-000000000001");
 assert.deepEqual(calls[1],{type:"events",org,id:"a1000000-0000-4000-8000-000000000001"});
});

test("atomic approval request requires approval.request and creates the request as one repository operation",async()=>{
 const {service,calls}=setup();
 const command={type:"request",actionType:"company.workspace_import.commit",target:{resourceType:"company_workspace_import",resourceId:"workspace-a"},payloadHash:"sha256:"+"a".repeat(64),policyVersion:"policy-v1",expiresAt:"2026-12-05T11:00:00.000Z"};
 const snapshot={actionType:command.actionType,target:command.target,payloadHash:command.payloadHash,previewHash:null,payloadSnapshot:'{"actionType":"company.workspace_import.commit"}'};
 const result=await service.createRequest(human,command,snapshot);
 assert.equal(result.ok,true);
 assert.equal(calls[0].type,"authorization");
 assert.equal(calls[0].input.permission,"approval.request");
 assert.equal(calls[1].type,"createRequested");
 assert.equal(calls[1].input.draft.requesterPrincipalId,human.principalId);
 assert.equal(calls[1].input.context.expectedVersion,0);
 assert.equal(calls[1].input.actorKind,"human");
 assert.deepEqual(calls[1].input.snapshot,snapshot);
});
test("unauthorized principals cannot create an atomic approval request",async()=>{
 const {service,calls}=setup(false);
 await assert.rejects(()=>service.createRequest(human,{type:"request",actionType:"x",target:{resourceType:"x",resourceId:"y"},payloadHash:"sha256:"+"a".repeat(64),policyVersion:"v1",expiresAt:"2026-12-05T11:00:00.000Z"},{actionType:"x",target:{resourceType:"x",resourceId:"y"},payloadHash:"sha256:"+"a".repeat(64),previewHash:null,payloadSnapshot:"{}"}),ApprovalForbiddenError);
 assert.equal(calls.length,1);
});
