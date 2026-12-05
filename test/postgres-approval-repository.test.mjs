import test from "node:test";
import assert from "node:assert/strict";
import { PostgresApprovalRepository } from "../src/infrastructure/postgres/postgres-approval-repository.ts";

const org="10000000-0000-4000-8000-000000000001";
const requester="11000000-0000-4000-8000-000000000001";
const approver="12000000-0000-4000-8000-000000000001";
const approvalId="a1000000-0000-4000-8000-000000000001";
const target={resourceType:"company_workspace_import",resourceId:"workspace-a"};
const payloadHash="sha256:"+"a".repeat(64);
const canonicalSnapshot='{"actionType":"company.workspace_import.commit","payloadHash":"'+payloadHash+'","target":{"resourceId":"workspace-a","resourceType":"company_workspace_import"}}';
function row(overrides={}) {
 return {id:approvalId,organizationId:org,requesterPrincipalId:requester,state:"draft",version:0,
  actionType:null,targetResourceType:null,targetResourceId:null,payloadHash:null,policyVersion:null,expiresAt:null,
  decisionOutcome:null,decidedByPrincipalId:null,decidedAt:null,decisionReason:null,decisionFindings:null,
  revokedByPrincipalId:null,revocationReason:null,expiredAt:null,consumedByPrincipalId:null,consumedAt:null,
  createdAt:"2026-12-05T10:00:00.000Z",updatedAt:"2026-12-05T10:00:00.000Z",...overrides};
}
function poolFor(initial=row()) {
 const calls=[];
 const client={
  async query(sql,params=[]) {
   calls.push({sql:String(sql).replace(/\s+/g," ").trim(),params});
   if(String(sql).includes("SELECT id, organization_id")&&String(sql).includes("FOR UPDATE")) return {rows:[initial]};
   if(String(sql).includes("UPDATE public.approval_requests")) {
    const p=params;
    return {rows:[row({state:p[2],version:p[3],actionType:p[4],targetResourceType:p[5],targetResourceId:p[6],payloadHash:p[7],policyVersion:p[8],expiresAt:p[9],decisionOutcome:p[10],decidedByPrincipalId:p[11],decidedAt:p[12],decisionReason:p[13],decisionFindings:p[14]?JSON.parse(p[14]):null,revokedByPrincipalId:p[15],revocationReason:p[16],expiredAt:p[17],consumedByPrincipalId:p[18],consumedAt:p[19],updatedAt:p[20]})]};
   }
   return {rows:[]};
  },
  release(error) { calls.push({release:true,error:!!error}); }
 };
 const pool={async connect(){return client;}};
 return {pool,calls};
}
test("request persists snapshot, versioned aggregate update and transition event in one tenant transaction",async()=>{
 const {pool,calls}=poolFor();
 const repo=new PostgresApprovalRepository(pool);
 const result=await repo.transition({
  organizationId:org,approvalRequestId:approvalId,
  command:{type:"request",actionType:"company.workspace_import.commit",target,payloadHash,policyVersion:"policy-v1",expiresAt:"2026-12-05T11:00:00.000Z"},
  context:{actorPrincipalId:requester,expectedVersion:0,occurredAt:"2026-12-05T10:05:00.000Z"},actorKind:"human",
  snapshot:{actionType:"company.workspace_import.commit",target,payloadHash,previewHash:null,payloadSnapshot:canonicalSnapshot}
 });
 assert.equal(result?.ok,true);
 const names=calls.map(c=>c.sql??"release");
 assert.ok(names.indexOf("BEGIN")<names.findIndex(x=>x.includes("approval_payload_snapshots")));
 assert.ok(names.findIndex(x=>x.includes("approval_payload_snapshots"))<names.findIndex(x=>x.includes("UPDATE public.approval_requests")));
 assert.ok(names.findIndex(x=>x.includes("UPDATE public.approval_requests"))<names.findIndex(x=>x.includes("INSERT INTO public.approval_events")));
 assert.equal(names.at(-2),"COMMIT");
});
test("repository refuses missing or mismatched approval snapshots before writing",async()=>{
 const {pool,calls}=poolFor();
 const repo=new PostgresApprovalRepository(pool);
 await assert.rejects(()=>repo.transition({
  organizationId:org,approvalRequestId:approvalId,
  command:{type:"request",actionType:"company.workspace_import.commit",target,payloadHash,policyVersion:"policy-v1",expiresAt:"2026-12-05T11:00:00.000Z"},
  context:{actorPrincipalId:requester,expectedVersion:0,occurredAt:"2026-12-05T10:05:00.000Z"},actorKind:"human"
 }),/canonical immutable payload snapshot/);
 assert.equal(calls.some(c=>c.sql?.includes("UPDATE public.approval_requests")),false);
});
test("repository does not persist a rejected domain transition",async()=>{
 const {pool,calls}=poolFor(row({state:"requested",version:1,actionType:"company.workspace_import.commit",
  targetResourceType:target.resourceType,targetResourceId:target.resourceId,payloadHash,policyVersion:"policy-v1",expiresAt:"2026-12-05T11:00:00.000Z"}));
 const repo=new PostgresApprovalRepository(pool);
 const result=await repo.transition({organizationId:org,approvalRequestId:approvalId,
  command:{type:"decide",outcome:"approved",reason:null,findings:[]},
  context:{actorPrincipalId:requester,expectedVersion:1,occurredAt:"2026-12-05T10:05:00.000Z"},actorKind:"human"});
 assert.equal(result?.ok,false);
 assert.equal(calls.some(c=>c.sql?.includes("UPDATE public.approval_requests")),false);
});
test("repository returns null for an approval outside the tenant or absent",async()=>{
 const {pool}=poolFor();
 const client=await pool.connect();
 client.query=async(sql)=>{if(String(sql).includes("FOR UPDATE"))return{rows:[]};return{rows:[]};};
 const repo=new PostgresApprovalRepository({async connect(){return client;}});
 const result=await repo.transition({organizationId:org,approvalRequestId:approvalId,
  command:{type:"expire"},context:{actorPrincipalId:approver,expectedVersion:0,occurredAt:"2026-12-05T12:00:00.000Z"},actorKind:"service"});
 assert.equal(result,null);
});
