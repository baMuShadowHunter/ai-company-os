import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { PostgresFounderApprovalRepository } from "../src/infrastructure/postgres/founder-approval-repository.ts";

const workspaceId="10000000-0000-4000-8000-000000000001";
const founderId="11000000-0000-4000-8000-000000000001";
const aiId="12000000-0000-4000-8000-000000000001";
const approvalId="a1000000-0000-4000-8000-000000000001";
const createdAt="2026-12-09T07:00:00.000Z";
const requestedAt="2026-12-09T07:01:00.000Z";
const target={resourceType:"github_pull_request",resourceId:"repo/pull/7"};
const actionType="github.merge";
const payloadSnapshot='{"actionType":"github.merge","target":{"resourceId":"repo/pull/7","resourceType":"github_pull_request"}}';
const payloadHash="sha256:"+createHash("sha256").update(payloadSnapshot,"utf8").digest("hex");
const snapshot={actionType,target,payloadHash,previewHash:null,payloadSnapshot};
const founderContext={workspaceId,actorId:founderId,actorKind:"founder"};
const aiContext={workspaceId,actorId:aiId,actorKind:"ai_employee"};

function draftRow(overrides={}) {
 return {
  id:approvalId,workspaceId,requesterActorId:aiId,state:"draft",version:0,
  actionType:null,targetResourceType:null,targetResourceId:null,payloadHash:null,policyVersion:null,expiresAt:null,
  decisionOutcome:null,decidedByActorId:null,decidedAt:null,decisionReason:null,decisionFindings:null,
  revokedByActorId:null,revocationReason:null,expiredAt:null,consumedByActorId:null,consumedAt:null,
  createdAt,updatedAt:createdAt,...overrides
 };
}
function makePool({ row=draftRow(), snapshotRow=null, total=0, events=[] }={}) {
 const calls=[];
 const client={
  async query(sql,params=[]) {
   const query=String(sql).replace(/\s+/g," ").trim();
   calls.push({query,params});
   if(query.includes("FOR UPDATE"))return{rows:[row]};
   if(query.startsWith("INSERT INTO company_os.approval_requests"))return{rows:[row]};
   if(query.startsWith("INSERT INTO company_os.approval_payload_snapshots"))return{rows:[]};
   if(query.startsWith("UPDATE company_os.approval_requests SET")) {
    const p=params;
    const updated=draftRow({
      state:p[2],version:p[3],actionType:p[4],targetResourceType:p[5],targetResourceId:p[6],
      payloadHash:p[7],policyVersion:p[8],expiresAt:p[9],decisionOutcome:p[10],
      decidedByActorId:p[11],decidedAt:p[12],decisionReason:p[13],
      decisionFindings:p[14]?JSON.parse(p[14]):null,
      revokedByActorId:p[15],revocationReason:p[16],expiredAt:p[17],
      consumedByActorId:p[18],consumedAt:p[19],updatedAt:p[20]
    });
    return{rows:[updated]};
   }
   if(query.startsWith("SELECT count(*)"))return{rows:[{total:String(total)}]};
   if(query.includes("FROM company_os.approval_requests AS approval"))return{rows:[{...row,snapshotRow}]};
   if(query.includes("FROM company_os.approval_events"))return{rows:events};
   if(query.includes("SELECT 1 FROM company_os.approval_requests"))return{rows:[{one:1}]};
   return{rows:[]};
  },
  release(error){calls.push({release:true,discard:!!error});}
 };
 return{pool:{async connect(){return client;}},calls};
}

test("AI requester submission writes immutable payload snapshot, versioned state and event atomically",async()=>{
 const fake=makePool();
 const repo=new PostgresFounderApprovalRepository(fake.pool);
 const result=await repo.transition({
  context:aiContext,approvalId,
  command:{type:"request",actionType,target,payloadHash,policyVersion:"policy-v1",expiresAt:"2026-12-09T08:00:00.000Z"},
  expectedVersion:0,occurredAt:requestedAt,snapshot
 });
 assert.equal(result.ok,true);
 assert.equal(result.approval.state,"requested");
 assert.equal(result.approval.version,1);
 assert.equal(result.event.actorId,aiId);
 const sql=fake.calls.filter(call=>call.query).map(call=>call.query);
 const snapshotWrite=sql.findIndex(query=>query.startsWith("INSERT INTO company_os.approval_payload_snapshots"));
 const requestUpdate=sql.findIndex(query=>query.startsWith("UPDATE company_os.approval_requests SET"));
 const eventWrite=sql.findIndex(query=>query.startsWith("INSERT INTO company_os.approval_events"));
 assert.ok(sql.indexOf("BEGIN")<snapshotWrite);
 assert.ok(snapshotWrite<requestUpdate);
 assert.ok(requestUpdate<eventWrite);
 assert.ok(eventWrite<sql.indexOf("COMMIT"));
 assert.ok(sql.every(query=>!/public\.(organizations|principal_memberships|approval_requests|approval_events)/i.test(query)));
});

test("repository recomputes the SHA-256 digest from canonical snapshot JSON",async()=>{
 const fake=makePool();
 const repo=new PostgresFounderApprovalRepository(fake.pool);
 await assert.rejects(()=>repo.transition({
  context:aiContext,approvalId,
  command:{type:"request",actionType,target,payloadHash:"sha256:"+"b".repeat(64),policyVersion:"policy-v1",expiresAt:"2026-12-09T08:00:00.000Z"},
  expectedVersion:0,occurredAt:requestedAt,snapshot:{...snapshot,payloadHash:"sha256:"+"b".repeat(64)}
 }),/computed server-side/);
 assert.equal(fake.calls.some(call=>call.query?.startsWith("INSERT INTO company_os.approval_payload_snapshots")),false);
 assert.equal(fake.calls.some(call=>call.query?.startsWith("UPDATE company_os.approval_requests SET")),false);
});

test("Founder decision update and append-only event are in the same transaction",async()=>{
 const requested=draftRow({
  state:"requested",version:1,actionType,targetResourceType:target.resourceType,targetResourceId:target.resourceId,
  payloadHash,policyVersion:"policy-v1",expiresAt:"2026-12-09T08:00:00.000Z"
 });
 const fake=makePool({row:requested});
 const repo=new PostgresFounderApprovalRepository(fake.pool);
 const result=await repo.transition({
  context:founderContext,approvalId,
  command:{type:"decide",outcome:"approved",reason:null,findings:[]},
  expectedVersion:1,occurredAt:"2026-12-09T07:02:00.000Z"
 });
 assert.equal(result.ok,true);
 assert.equal(result.approval.state,"approved");
 assert.equal(result.approval.decision.decidedByActorId,founderId);
 const sql=fake.calls.filter(call=>call.query).map(call=>call.query);
 const updateIndex=sql.findIndex(query=>query.startsWith("UPDATE company_os.approval_requests SET"));
 const eventIndex=sql.findIndex(query=>query.startsWith("INSERT INTO company_os.approval_events"));
 assert.ok(updateIndex>=0&&eventIndex>updateIndex);
 assert.ok(sql.includes("COMMIT"));
});

test("approval list returns one snapshot-backed item using workspace-only keys",async()=>{
 const row=draftRow({state:"requested",version:1,actionType,targetResourceType:target.resourceType,targetResourceId:target.resourceId,payloadHash,policyVersion:"policy-v1",expiresAt:"2026-12-09T08:00:00.000Z"});
 const snapshotRow={
  action_type:actionType,target_resource_type:target.resourceType,target_resource_id:target.resourceId,
  payload_hash:payloadHash,preview_hash:null,payload_snapshot:payloadSnapshot
 };
 const fake=makePool({row,snapshotRow,total:1});
 const repo=new PostgresFounderApprovalRepository(fake.pool);
 const page=await repo.list(founderContext,{limit:25,offset:0,state:"requested"});
 assert.equal(page.total,1);
 assert.equal(page.items.length,1);
 assert.equal(page.items[0].approval.state,"requested");
 assert.equal(page.items[0].snapshot.payloadSnapshot,payloadSnapshot);
 const read=fake.calls.find(call=>call.query?.includes("FROM company_os.approval_requests AS approval"));
 assert.deepEqual(read.params,[workspaceId,"requested",25,0]);
 assert.ok(read.query.includes("approval_payload_snapshots"));
});

test("approval event history is ordered by immutable version and actor identity",async()=>{
 const event={
  id:"b1000000-0000-4000-8000-000000000001",approvalRequestId:approvalId,
  fromState:"draft",toState:"requested",actorId:aiId,actorKind:"ai_employee",
  previousVersion:0,newVersion:1,reason:"Approval requested",
  eventPayload:{commandType:"request"},occurredAt:requestedAt
 };
 const fake=makePool({events:[event]});
 const repo=new PostgresFounderApprovalRepository(fake.pool);
 const history=await repo.events(founderContext,approvalId);
 assert.equal(history.length,1);
 assert.equal(history[0].actorId,aiId);
 assert.equal(history[0].actorKind,"ai_employee");
 assert.equal(history[0].newVersion,1);
 const read=fake.calls.find(call=>call.query?.includes("FROM company_os.approval_events"));
 assert.ok(read.query.includes("ORDER BY new_version ASC"));
 assert.deepEqual(read.params,[workspaceId,approvalId]);
});

test("non-Founder actors cannot read the shared approval inbox through the repository port",async()=>{
 const fake=makePool();
 const repo=new PostgresFounderApprovalRepository(fake.pool);
 await assert.rejects(()=>repo.list(aiContext,{limit:50,offset:0}),/Only the Founder actor may read/);
 assert.equal(fake.calls.length,0);
});
