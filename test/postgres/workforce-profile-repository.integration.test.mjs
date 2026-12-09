import test,{after} from "node:test";
import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import pg from "pg";
import {PostgresWorkforceProfileRepository,WorkforceProfileManagerNotAvailableError,WorkforceProfileNotActiveMemberError} from "../../src/infrastructure/postgres/workforce-profile-repository.ts";
import {createWorkforceProfile} from "../../src/domain/workforce-profile.ts";
import {withTenantTransaction} from "../../src/infrastructure/postgres/tenant-transaction.ts";
const {Pool}=pg;const databaseUrl=process.env.DATABASE_URL;if(!databaseUrl)throw new Error("DATABASE_URL is required for workforce profile integration tests.");
const pool=new Pool({connectionString:databaseUrl,max:2,connectionTimeoutMillis:5000});const repository=new PostgresWorkforceProfileRepository(pool);
const org1="10000000-0000-4000-8000-000000000001",org2="20000000-0000-4000-8000-000000000002",principal1="11000000-0000-4000-8000-000000000001",principal2="22000000-0000-4000-8000-000000000002",ceo="91000000-0000-4000-8000-000000000011",created=[];
const timestamp="2026-12-04T10:00:00.000Z";
const charter={mission:"Deliver reliable engineering outcomes.",expertise:"Software engineering and system design.",competencyLimits:"No production deployment without CEO approval.",deliverables:"Reviewed code and operational documentation.",qualityStandards:"Acceptance criteria and required checks pass.",decisionRights:"Choose implementation within approved task scope.",successMeasures:"Accepted deliverables with verifiable evidence.",capabilities:["typescript","system-design"]};
after(async()=>{if(created.length)await withTenantTransaction(pool,org1,async client=>client.query("DELETE FROM public.workforce_profiles WHERE organization_id=$1::uuid AND id=ANY($2::uuid[])",[org1,created]));await pool.end();});
function make(overrides={}){return createWorkforceProfile({id:randomUUID(),organizationId:org1,name:"Engineering specialist",title:"Software Engineer",departmentId:"engineering",kind:"ai",roleLevel:"specialist",reportsToProfileId:ceo,charter,createdAt:timestamp,...overrides});}
async function tracked(p,actor=principal1){const saved=await repository.create(p,actor);created.push(saved.id);return saved;}
test("creates, lists and reads a workforce position with attributable initial charter history",async()=>{
 const p=await tracked(make());assert.equal(p.organizationId,org1);assert.equal(p.reportsToProfileId,ceo);assert.equal(p.status,"planned");assert.deepEqual(p.charter,charter);assert.equal((await repository.findById(org1,p.id))?.id,p.id);assert.ok((await repository.list(org1)).some(x=>x.id===p.id));
 const history=await withTenantTransaction(pool,org1,client=>client.query('SELECT changed_by_principal_id AS "actor",charter_version AS "version" FROM public.workforce_profile_charter_versions WHERE organization_id=$1::uuid AND profile_id=$2::uuid',[org1,p.id]));
 assert.deepEqual(history.rows,[{actor:principal1,version:1}]);
});
test("workforce profiles are invisible in another organization",async()=>{const p=await tracked(make());assert.equal(await repository.findById(org2,p.id),null);assert.ok(!(await repository.list(org2)).some(x=>x.id===p.id));});
test("creation requires active actor membership in the same organization",async()=>{await assert.rejects(repository.create(make(),principal2),WorkforceProfileNotActiveMemberError);});
test("creation rejects a reporting manager from another organization",async()=>{await assert.rejects(repository.create(make({reportsToProfileId:"92000000-0000-4000-8000-000000000022"}),principal1),WorkforceProfileManagerNotAvailableError);});
test("charter revision and profile update commit together and record the acting principal",async()=>{
 const p=await tracked(make());const revisedCharter={...charter,mission:"Deliver reviewed engineering outcomes."};const revised={...p,charter:revisedCharter,charterVersion:2,version:1,updatedAt:"2026-12-04T11:00:00.000Z"};
 const updated=await repository.update(revised,0,principal1);assert.equal(updated?.version,1);assert.equal(updated?.charterVersion,2);assert.deepEqual(updated?.charter,revisedCharter);assert.equal(await repository.update(revised,0,principal1),null);
 const history=await withTenantTransaction(pool,org1,client=>client.query('SELECT changed_by_principal_id AS "actor",charter_version AS "version",charter FROM public.workforce_profile_charter_versions WHERE organization_id=$1::uuid AND profile_id=$2::uuid ORDER BY charter_version',[org1,p.id]));
 assert.equal(history.rows.length,2);assert.equal(history.rows[1].actor,principal1);assert.equal(history.rows[1].version,2);assert.deepEqual(history.rows[1].charter,revisedCharter);
});
test("invalid charter version advancement rolls back the profile update",async()=>{
 const p=await tracked(make());const invalid={...p,title:"Must roll back",charter:{...charter,mission:"Changed mission."},charterVersion:3,version:1,updatedAt:"2026-12-04T11:00:00.000Z"};
 await assert.rejects(repository.update(invalid,0,principal1),/must advance exactly once/);const after=await repository.findById(org1,p.id);assert.equal(after?.version,0);assert.equal(after?.title,p.title);assert.equal(after?.charterVersion,1);
});
