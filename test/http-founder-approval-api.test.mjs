import test from "node:test";
import assert from "node:assert/strict";
import { buildApiApp } from "../src/interfaces/http/app.ts";
import { FounderApprovalService } from "../src/application/approvals/founder-approval-service.ts";
import { FounderWorkspaceDocumentService } from "../src/application/workspace/founder-workspace-document-service.ts";
import { FounderPersonalPlannerService } from "../src/application/personal-planner/founder-personal-planner-service.ts";

const context={workspaceId:"10000000-0000-4000-8000-000000000001",actorId:"11000000-0000-4000-8000-000000000001",actorKind:"founder"};
const approvalId="a1000000-0000-4000-8000-000000000001";
const requesterActorId="12000000-0000-4000-8000-000000000001";
const approvalPayloadHash="sha256:"+"a".repeat(64);

function setup(){
 const calls=[];
 const provider={async load(){calls.push("context");return context;}};
 const approvals=new FounderApprovalService({
  repository:{
   async createDraft(){throw new Error("not exposed by UI");},
   async get(){return{approval:{
    id:approvalId,workspaceId:context.workspaceId,requesterActorId,state:"requested",version:3,
    actionType:"github.merge",target:{resourceType:"github_pull_request",resourceId:"repo/pull/7"},
    payloadHash:approvalPayloadHash,policyVersion:"policy-v1",expiresAt:"2026-12-09T08:00:00.000Z",
    decision:null,revokedByActorId:null,revocationReason:null,expiredAt:null,consumedByActorId:null,consumedAt:null,
    createdAt:"2026-12-09T07:00:00.000Z",updatedAt:"2026-12-09T07:00:00.000Z"
   },snapshot:null};},
   async list(received,options){calls.push("list");return{items:[],total:0,limit:options.limit,offset:options.offset};},
   async events(){calls.push("events");return[];},
   async transition(input){calls.push(input.command.type);return{ok:true,approval:{id:approvalId,state:"approved",version:input.expectedVersion+1},event:{to:"approved"}};}
  },
  ids:{next:()=>approvalId},clock:{now:()=>"2026-12-09T07:00:00.000Z"}
 });
 const planner=new FounderPersonalPlannerService({repository:{
  async get(){return{items:[],version:0,updatedAt:null};},async replace(){return null;}
 }});
 const workspace=new FounderWorkspaceDocumentService({repository:{
  async get(){return null;},async replace(){return null;}
 }});
 const app=buildApiApp({
  async checkReadiness(){return true;},
  founderWorkspaceContextProvider:provider,
  founderWorkspaceDocument:workspace,
  founderPersonalPlanner:planner,
  founderApprovals:approvals
 });
 return{app,calls};
}

test("local Founder Fastify inbox uses database-derived actor context without principal membership",async()=>{
 const fake=setup();
 try{
  const response=await fake.app.inject({method:"GET",url:"/api/v1/approvals?state=requested&limit=20"});
  assert.equal(response.statusCode,200);
  assert.equal(response.json().actorId,context.actorId);
  assert.equal(response.json().page.limit,20);
  assert.ok(fake.calls.includes("list"));
 }finally{await fake.app.close();}
});

test("local Founder Fastify history reads append-only event list",async()=>{
 const fake=setup();
 try{
  const response=await fake.app.inject({method:"GET",url:"/api/v1/approvals?approvalId="+approvalId+"&events=1"});
  assert.equal(response.statusCode,200);
  assert.ok(fake.calls.includes("events"));
 }finally{await fake.app.close();}
});

test("local Founder Fastify POST records decision only after same-origin validation",async()=>{
 const fake=setup();
 try{
  const response=await fake.app.inject({
   method:"POST",url:"/api/v1/approvals",
   headers:{origin:"https://company-os.test",host:"company-os.test","content-type":"application/json"},
   payload:{approvalId,expectedVersion:3,command:{type:"decide",outcome:"approved",reason:null,findings:[]}}
  });
  assert.equal(response.statusCode,200);
  assert.equal(response.json().approval.state,"approved");
  assert.ok(fake.calls.includes("decide"));
 }finally{await fake.app.close();}
});

test("local Founder Fastify refuses to compose new approval service with legacy membership services",()=>{
 assert.throws(()=>buildApiApp({
  async checkReadiness(){return true;},
  founderWorkspaceContextProvider:{async load(){return context;}},
  founderWorkspaceDocument:new FounderWorkspaceDocumentService({repository:{async get(){return null;},async replace(){return null;}}}),
  founderPersonalPlanner:new FounderPersonalPlannerService({repository:{async get(){return{items:[],version:0,updatedAt:null};},async replace(){return null;}}}),
  founderApprovals:{},
  projects:{}
 }),/cannot be mixed with legacy/);
});
