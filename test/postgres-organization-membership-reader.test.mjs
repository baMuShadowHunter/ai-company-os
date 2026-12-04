import test from "node:test";
import assert from "node:assert/strict";
import { PostgresOrganizationMembershipReader } from "../src/infrastructure/postgres/organization-membership-reader.ts";
const principalId="10000000-0000-4000-8000-000000000001",organizationId="20000000-0000-4000-8000-000000000002";
function setup(rows=[]){const statements=[];const client={async query(sql,values=[]){statements.push({sql,values});return sql.includes("JOIN public.organizations")?{rows}:{rows:[]};},release(error){assert.equal(error,undefined);}};return{reader:new PostgresOrganizationMembershipReader({connect:async()=>client}),statements};}
test("lists active organizations inside restricted verified-principal read-only transaction",async()=>{
 const{reader,statements}=setup([{organizationId,slug:"personal-company",displayName:"Personal Company",status:"active"}]);
 assert.deepEqual(await reader.listForPrincipal(principalId),[{organizationId,slug:"personal-company",displayName:"Personal Company",status:"active"}]);
 assert.equal(statements[0].sql,"BEGIN READ ONLY");assert.ok(statements.some(x=>x.sql.includes("SET LOCAL ROLE company_identity_reader")));
 assert.ok(statements.some(x=>x.sql.includes("app.authenticated_principal_id")&&x.values[0]===principalId));
 const q=statements.find(x=>x.sql.includes("JOIN public.organizations"));assert.ok(q.sql.includes("membership.status = 'active'"));assert.deepEqual(q.values,[principalId]);assert.equal(statements.at(-1).sql,"COMMIT");
});
test("rejects invalid principal ids before opening a database connection",async()=>{
 let connections=0;const reader=new PostgresOrganizationMembershipReader({connect:async()=>{connections++;throw new Error("unexpected");}});
 await assert.rejects(reader.listForPrincipal("not-a-uuid"),/principal UUID/);assert.equal(connections,0);
});
