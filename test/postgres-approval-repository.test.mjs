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

test("approval inbox reads tenant-scoped pages with their immutable payload snapshots", async () => {
 const calls=[];
 const snapshot={action_type:"company.workspace_import.commit",target_resource_type:target.resourceType,target_resource_id:target.resourceId,payload_hash:payloadHash,preview_hash:null,payload_snapshot:canonicalSnapshot};
 const requested=row({state:"requested",version:1,actionType:snapshot.action_type,targetResourceType:target.resourceType,targetResourceId:target.resourceId,payloadHash,policyVersion:"policy-v1",expiresAt:"2026-12-05T11:00:00.000Z"});
 const client={async query(sql,params=[]){
  const query=String(sql).replace(/\s+/g," ").trim();calls.push({query,params});
  if(query==="BEGIN"||query==="COMMIT"||query==="ROLLBACK"||query.includes("set_config"))return{rows:[]};
  if(query.includes("count(*)"))return{rows:[{total:"1"}]};
  if(query.includes("FROM public.approval_requests r"))return{rows:[{...requested,snapshotRow:snapshot}]};
  return{rows:[]};
 },release(){}};
 const repo=new PostgresApprovalRepository({async connect(){return client;}});
 const page=await repo.list(org,{limit:20,offset:40,state:"requested"});
 assert.equal(page.total,1);
 assert.equal(page.items.length,1);
 assert.equal(page.items[0].approval.state,"requested");
 assert.equal(page.items[0].snapshot.payloadSnapshot,canonicalSnapshot);
 const read=calls.find(x=>x.query.includes("FROM public.approval_requests r"));
 assert.deepEqual(read.params,[org,"requested",20,40]);
 assert.match(read.query,/approval_payload_snapshots/);
 assert.ok(calls.findIndex(x=>x.query==="BEGIN")<calls.findIndex(x=>x.query.includes("count(*)")));
 assert.equal(calls.at(-1).query,"COMMIT");
});

test("approval event history is tenant-scoped and ordered by the immutable version sequence", async () => {
 const calls=[];
 const event={id:"b1000000-0000-4000-8000-000000000001",approvalRequestId:approvalId,fromState:"draft",toState:"requested",actorPrincipalId:requester,actorKind:"human",previousVersion:0,newVersion:1,reason:"Approval requested",eventPayload:{commandType:"request"},occurredAt:"2026-12-05T10:05:00.000Z"};
 const client={async query(sql,params=[]){const q=String(sql).replace(/\s+/g," ").trim();calls.push({q,params});if(q.includes("SELECT 1 FROM public.approval_requests"))return{rows:[{ "?column?":1 }]};if(q.includes("FROM public.approval_events"))return{rows:[event]};return{rows:[]};},release(){}};
 const repo=new PostgresApprovalRepository({async connect(){return client;}});
 const events=await repo.events(org,approvalId);
 assert.equal(events.length,1);
 assert.equal(events[0].newVersion,1);
 assert.equal(events[0].eventPayload.commandType,"request");
 const query=calls.find(x=>x.q.includes("FROM public.approval_events"));
 assert.deepEqual(query.params,[org,approvalId]);
 assert.match(query.q,/ORDER BY new_version ASC/);
});

test("atomic approval creation writes draft, immutable snapshot, requested aggregate and event in one transaction",async()=>{
 const {pool,calls}=poolFor();
 const repo=new PostgresApprovalRepository(pool);
 const result=await repo.createRequested({
  draft:{id:approvalId,organizationId:org,requesterPrincipalId:requester,createdAt:"2026-12-05T10:00:00.000Z"},
  command:{type:"request",actionType:"company.workspace_import.commit",target,payloadHash,policyVersion:"policy-v1",expiresAt:"2026-12-05T11:00:00.000Z"},
  context:{actorPrincipalId:requester,expectedVersion:0,occurredAt:"2026-12-05T10:05:00.000Z"},
  actorKind:"human",
  snapshot:{actionType:"company.workspace_import.commit",target,payloadHash,previewHash:null,payloadSnapshot:canonicalSnapshot},
 });
 assert.equal(result.ok,true);
 if(result.ok){assert.equal(result.approval.state,"requested");assert.equal(result.approval.version,1);}
 const names=calls.map(c=>c.sql??"release");
 const draftInsert=names.findIndex(x=>x.includes("INSERT INTO public.approval_requests"));
 const snapshotInsert=names.findIndex(x=>x.includes("INSERT INTO public.approval_payload_snapshots"));
 const update=names.findIndex(x=>x.includes("UPDATE public.approval_requests"));
 const eventInsert=names.findIndex(x=>x.includes("INSERT INTO public.approval_events"));
 assert.ok(names.indexOf("BEGIN")<draftInsert);
 assert.ok(draftInsert<snapshotInsert);
 assert.ok(snapshotInsert<update);
 assert.ok(update<eventInsert);
 assert.equal(names.at(-2),"COMMIT");
});
test("atomic approval creation rejects mismatched requester before opening a transaction",async()=>{
 const {pool,calls}=poolFor();
 const repo=new PostgresApprovalRepository(pool);
 await assert.rejects(()=>repo.createRequested({
  draft:{id:approvalId,organizationId:org,requesterPrincipalId:requester,createdAt:"2026-12-05T10:00:00.000Z"},
  command:{type:"request",actionType:"company.workspace_import.commit",target,payloadHash,policyVersion:"policy-v1",expiresAt:"2026-12-05T11:00:00.000Z"},
  context:{actorPrincipalId:approver,expectedVersion:0,occurredAt:"2026-12-05T10:05:00.000Z"},
  actorKind:"human",
  snapshot:{actionType:"company.workspace_import.commit",target,payloadHash,previewHash:null,payloadSnapshot:canonicalSnapshot},
 }),/matching organization actor/);
 assert.equal(calls.length,0);
});

test("atomic approval snapshot failure rolls back the newly inserted draft and emits no request event",async()=>{
 const calls=[];
 const client={async query(sql,params=[]){
  const query=String(sql).replace(/\\s+/g," ").trim();calls.push({query,params});
  if(query.includes("INSERT INTO public.approval_payload_snapshots"))throw new Error("snapshot storage unavailable");
  return{rows:[]};
 },release(){}};
 const repo=new PostgresApprovalRepository({async connect(){return client;}});
 await assert.rejects(()=>repo.createRequested({
  draft:{id:approvalId,organizationId:org,requesterPrincipalId:requester,createdAt:"2026-12-05T10:00:00.000Z"},
  command:{type:"request",actionType:"company.workspace_import.commit",target,payloadHash,policyVersion:"policy-v1",expiresAt:"2026-12-05T11:00:00.000Z"},
  context:{actorPrincipalId:requester,expectedVersion:0,occurredAt:"2026-12-05T10:05:00.000Z"},
  actorKind:"human",
  snapshot:{actionType:"company.workspace_import.commit",target,payloadHash,previewHash:null,payloadSnapshot:canonicalSnapshot},
 }),/snapshot storage unavailable/);
 const names=calls.map(c=>c.query);
 assert.ok(names.includes("BEGIN"));
 assert.ok(names.some(q=>q.includes("INSERT INTO public.approval_requests")));
 assert.ok(names.some(q=>q.includes("INSERT INTO public.approval_payload_snapshots")));
 assert.ok(names.includes("ROLLBACK"));
 assert.equal(names.some(q=>q.includes("UPDATE public.approval_requests")),false);
 assert.equal(names.some(q=>q.includes("INSERT INTO public.approval_events")),false);
});
