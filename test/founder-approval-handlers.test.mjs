import test from "node:test";
import assert from "node:assert/strict";
import { createFounderApprovalHandlers } from "../src/interfaces/http/founder-approval-handlers.ts";

const context={workspaceId:"10000000-0000-4000-8000-000000000001",actorId:"11000000-0000-4000-8000-000000000001",actorKind:"founder"};
const approvalId="a1000000-0000-4000-8000-000000000001";
const command={type:"decide",outcome:"approved",reason:null,findings:[]};

function setup(){
 const calls=[];
 const contextProvider={async load(){calls.push({op:"context"});return context;}};
 const approvals={
  async list(received,options){calls.push({op:"list",received,options});return{items:[],total:0,limit:options.limit,offset:options.offset};},
  async events(received,id){calls.push({op:"events",received,id});return[{id:"event-1",toState:"approved"}];},
  async decide(received,id,version,receivedCommand){calls.push({op:"decide",received,id,version,command:receivedCommand});return{ok:true,approval:{id,state:"approved",version:version+1},event:{to:"approved"}};}
 };
 return{handlers:createFounderApprovalHandlers({contextProvider,approvals}),calls};
}

test("Founder inbox GET returns the server-derived actor and paginated requests",async()=>{
 const fake=setup();
 const response=await fake.handlers.GET(new Request("https://company-os.test/api/v1/approvals?state=requested&limit=25&offset=5"));
 assert.equal(response.status,200);
 assert.equal(response.headers.get("cache-control"),"no-store");
 const body=await response.json();
 assert.equal(body.actorId,context.actorId);
 assert.deepEqual(body.page,{items:[],total:0,limit:25,offset:5});
 assert.equal(fake.calls.find(x=>x.op==="list").options.state,"requested");
});

test("Founder history GET returns append-only actor events",async()=>{
 const fake=setup();
 const response=await fake.handlers.GET(new Request("https://company-os.test/api/v1/approvals?events=1&approvalId="+approvalId));
 assert.equal(response.status,200);
 const body=await response.json();
 assert.equal(body.events[0].toState,"approved");
 assert.equal(body.actorId,context.actorId);
});

test("Founder POST accepts a same-origin human decision",async()=>{
 const fake=setup();
 const response=await fake.handlers.POST(new Request("https://company-os.test/api/v1/approvals",{
  method:"POST",
  headers:{origin:"https://company-os.test",host:"company-os.test","content-type":"application/json"},
  body:JSON.stringify({approvalId,expectedVersion:4,command})
 }));
 assert.equal(response.status,200);
 assert.equal((await response.json()).approval.state,"approved");
 assert.equal(fake.calls.find(x=>x.op==="decide").version,4);
});

test("Founder POST rejects cross-origin writes before resolving identity or touching approval service",async()=>{
 const fake=setup();
 const response=await fake.handlers.POST(new Request("https://company-os.test/api/v1/approvals",{
  method:"POST",
  headers:{origin:"https://attacker.example",host:"company-os.test","content-type":"application/json"},
  body:JSON.stringify({approvalId,expectedVersion:4,command})
 }));
 assert.equal(response.status,403);
 assert.equal((await response.json()).error.code,"CROSS_ORIGIN_REQUEST_REJECTED");
 assert.deepEqual(fake.calls,[]);
});

test("Founder POST rejects oversized decision reasons and findings",async()=>{
 const fake=setup();
 const oversizedBodies=[
  {approvalId,expectedVersion:0,command:{type:"decide",outcome:"rejected",reason:"x".repeat(2001),findings:[]}},
  {approvalId,expectedVersion:0,command:{type:"decide",outcome:"changes_requested",reason:"Review required",findings:["x".repeat(2001)]}},
  {approvalId,expectedVersion:0,command:{type:"decide",outcome:"changes_requested",reason:"Review required",findings:Array.from({length:51},()=> "Finding")}},
  {approvalId,expectedVersion:0,command:{type:"revoke",reason:" "}},
 ];
 for(const body of oversizedBodies){
  const response=await fake.handlers.POST(new Request("https://company-os.test/api/v1/approvals",{
   method:"POST",
   headers:{origin:"https://company-os.test",host:"company-os.test","content-type":"application/json"},
   body:JSON.stringify(body)
  }));
  assert.equal(response.status,400);
  assert.equal((await response.json()).error.code,"VALIDATION_ERROR");
 }
 assert.equal(fake.calls.some(x=>x.op==="decide"),false);
});

test("browser approval endpoint does not expose AI request or system consumption commands",async()=>{
 const fake=setup();
 for(const body of [
  {approvalId,expectedVersion:0,command:{type:"request",actionType:"danger",target:{},payloadHash:"sha256:aa",policyVersion:"v1",expiresAt:"2026-12-10"}},
  {approvalId,expectedVersion:0,command:{type:"consume",actionType:"danger",target:{},payloadHash:"sha256:aa"}},
  {approvalId,expectedVersion:0,command:{type:"expire"}},
 ]) {
  const response=await fake.handlers.POST(new Request("https://company-os.test/api/v1/approvals",{
   method:"POST",headers:{origin:"https://company-os.test",host:"company-os.test","content-type":"application/json"},body:JSON.stringify(body)
  }));
  assert.equal(response.status,400);
  assert.equal((await response.json()).error.code,"VALIDATION_ERROR");
 }
 assert.equal(fake.calls.some(x=>x.op==="decide"),false);
});

test("Founder approval handler returns a safe 503 when workspace context is unavailable",async()=>{
 const handlers=createFounderApprovalHandlers({
  contextProvider:{async load(){throw new Error("private DB unavailable");}},
  approvals:{async list(){throw new Error("not called");},async events(){return null;},async decide(){return null;}}
 });
 const response=await handlers.GET(new Request("https://company-os.test/api/v1/approvals"));
 assert.equal(response.status,503);
 assert.equal((await response.json()).error.code,"FOUNDER_APPROVALS_UNAVAILABLE");
});
