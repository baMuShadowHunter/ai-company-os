import test from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { buildApiApp } from "../src/interfaces/http/app.ts";

test("local founder workspace is served from the application root", async () => {
  const app = buildApiApp({ async checkReadiness() { return true; } });
  try {
    const response = await app.inject({ method: "GET", url: "/" });
    assert.equal(response.statusCode, 200);
    assert.match(response.headers["content-type"] ?? "", /text\/html/);
    assert.match(response.body, /Founder workspace/);
    assert.match(response.body, /Project portfolio/);
    assert.match(response.body, /AI workforce/);
    assert.match(response.body, /localStorage/);
    assert.match(response.body, /Import backup/);
    assert.match(response.body, /company-os-backup-v1/);
    assert.match(response.body, /data-edit-project/);
    assert.match(response.body, /data-edit-task/);
    assert.match(response.body, /Due date/);
    assert.match(response.body, /CEO decisions/);
    assert.match(response.body, /data-decision-action/);
    assert.match(response.body, /Plans &amp; reviews|Plans & reviews/);
    assert.match(response.body, /data-plan-action/);
    assert.match(response.body, /data-edit-person/);
    assert.match(response.body, /name="reportsTo"/);
    assert.match(response.body, /name="managerProfileId"/);
    assert.match(response.body, /departmentSummary/);
    assert.match(response.body, /Professional role charter/);
    assert.match(response.body, /competencyLimits/);
    assert.match(response.body, /qualityStandards/);
    assert.match(response.body, /successMeasures/);
    assert.match(response.body, /Charter incomplete/);
    assert.match(response.body, /Founder instruction \/ brief/);
    assert.match(response.body, /type="module"/);
    assert.match(response.body, /\.\/workspace-storage\.js/);
    assert.match(response.body, /company-os-backup-v1/);
  } finally {
    await app.close();
  }
});

test("identity context route verifies a bearer token and authoritative membership", async () => {
 const app=buildApiApp({async checkReadiness(){return true;},organizationContext:{
  authentication:{async verifyCredential(credential){assert.equal(credential.mechanism,"bearer");assert.equal(credential.value,"valid-token");return{principalId:"10000000-0000-4000-8000-000000000001",kind:"human",status:"active"};}},
  memberships:{
   async findForPrincipalInOrganization(principalId,organizationId){return[{principalId,organizationId,status:"active"}];},
   async listForPrincipal(){return[{organizationId:"20000000-0000-4000-8000-000000000002",slug:"personal-company",displayName:"Personal Company",status:"active"}];},
  },
 }});
 try{
  const response=await app.inject({method:"GET",url:"/api/v1/identity/context",headers:{"authorization":"Bearer valid-token","x-organization-id":"20000000-0000-4000-8000-000000000002"}});
  assert.equal(response.statusCode,200);
  assert.equal(response.headers["cache-control"],"no-store");
  assert.deepEqual(response.json(),{principalId:"10000000-0000-4000-8000-000000000001",principalKind:"human",organizationId:"20000000-0000-4000-8000-000000000002"});
 }finally{await app.close();}
});

test("identity context route fails closed when cloud identity is not configured", async () => {
 const app=buildApiApp({async checkReadiness(){return true;}});
 try{
  const response=await app.inject({method:"GET",url:"/api/v1/identity/context"});
  assert.equal(response.statusCode,503);
  assert.equal(response.json().error.code,"IDENTITY_NOT_CONFIGURED");
 }finally{await app.close();}
});

test("identity context route rejects missing membership and identity-provider outages", async () => {
 const app=buildApiApp({async checkReadiness(){return true;},organizationContext:{
  authentication:{async verifyCredential(){return{principalId:"10000000-0000-4000-8000-000000000001",kind:"human",status:"active"};}},
  memberships:{async findForPrincipalInOrganization(){throw new Error("database unavailable");}},
 }});
 try{
  const response=await app.inject({method:"GET",url:"/api/v1/identity/context",headers:{"authorization":"Bearer token","x-organization-id":"20000000-0000-4000-8000-000000000002"}});
  assert.equal(response.statusCode,503);
  assert.equal(response.json().error.code,"IDENTITY_LOOKUP_UNAVAILABLE");
 }finally{await app.close();}
});


test("serves the built React Founder workspace under /app without replacing the legacy root", async (t) => {
  const indexUrl = new URL("../dist/index.html", import.meta.url);
  if (!existsSync(indexUrl)) { t.skip("Production frontend has not been built."); return; }
  const app = buildApiApp({ async checkReadiness() { return true; } });
  try {
    const legacy = await app.inject({ method: "GET", url: "/" });
    assert.equal(legacy.statusCode, 200);
    assert.match(legacy.body, /Founder workspace/);
    const response = await app.inject({ method: "GET", url: "/app/" });
    assert.equal(response.statusCode, 200);
    assert.match(response.headers["content-type"] ?? "", /text\/html/);
    assert.match(response.body, /Company OS/);
    const asset = response.body.match(/src="([^"]+\.js)"/);
    assert.ok(asset, "built React entry bundle should be referenced");
    const bundle = await app.inject({ method: "GET", url: new URL(asset[1], "http://localhost").pathname });
    assert.equal(bundle.statusCode, 200);
    assert.match(bundle.headers["content-type"] ?? "", /javascript/);
  } finally {
    await app.close();
  }
});


test("public client config exposes only the Supabase URL and publishable key",async()=>{
 const app=buildApiApp({async checkReadiness(){return true;},supabaseClientConfig:{url:"https://example.supabase.co",publishableKey:"sb_publishable_test"}});
 try{const r=await app.inject({method:"GET",url:"/api/v1/client-config"});assert.equal(r.statusCode,200);assert.equal(r.headers["cache-control"],"no-store");assert.deepEqual(r.json(),{authConfigured:true,supabaseUrl:"https://example.supabase.co",supabasePublishableKey:"sb_publishable_test",workspaceImportExecutionConfigured:false,geminiConfigured:false,managerPlanningAvailable:false,taskReadinessApprovalAvailable:false});}finally{await app.close();}
});
test("client config stays disabled in local-only mode",async()=>{
 const app=buildApiApp({async checkReadiness(){return true;}});
 try{const r=await app.inject({method:"GET",url:"/api/v1/client-config"});assert.deepEqual(r.json(),{authConfigured:false,workspaceImportExecutionConfigured:false,geminiConfigured:false,managerPlanningAvailable:false,taskReadinessApprovalAvailable:false});}finally{await app.close();}
});
test("identity organizations lists memberships for the verified principal",async()=>{
 const app=buildApiApp({async checkReadiness(){return true;},organizationContext:{
  authentication:{async verifyCredential(c){assert.equal(c.value,"valid-token");return{principalId:"10000000-0000-4000-8000-000000000001",kind:"human",status:"active"};}},
  memberships:{async findForPrincipalInOrganization(){return[];},async listForPrincipal(id){assert.equal(id,"10000000-0000-4000-8000-000000000001");return[{organizationId:"20000000-0000-4000-8000-000000000002",slug:"personal-company",displayName:"Personal Company",status:"active"}];}},
 }});
 try{const r=await app.inject({method:"GET",url:"/api/v1/identity/organizations",headers:{authorization:"Bearer valid-token"}});assert.equal(r.statusCode,200);assert.equal(r.headers["cache-control"],"no-store");assert.deepEqual(r.json(),{organizations:[{organizationId:"20000000-0000-4000-8000-000000000002",slug:"personal-company",displayName:"Personal Company",status:"active"}]});}finally{await app.close();}
});
test("identity organizations rejects missing credentials and reports identity-store outages",async()=>{
 const app=buildApiApp({async checkReadiness(){return true;},organizationContext:{
  authentication:{async verifyCredential(){return{principalId:"10000000-0000-4000-8000-000000000001",kind:"human",status:"active"};}},
  memberships:{async findForPrincipalInOrganization(){return[];},async listForPrincipal(){throw new Error("database unavailable");}},
 }});
 try{const missing=await app.inject({method:"GET",url:"/api/v1/identity/organizations"});assert.equal(missing.statusCode,401);const outage=await app.inject({method:"GET",url:"/api/v1/identity/organizations",headers:{authorization:"Bearer token"}});assert.equal(outage.statusCode,503);assert.equal(outage.json().error.code,"IDENTITY_LOOKUP_UNAVAILABLE");}finally{await app.close();}
});


test("client config reports Gemini and manager planning availability without exposing secrets", async () => {
  const app = buildApiApp({
    async checkReadiness() { return true; },
    supabaseClientConfig: { url: "https://example.supabase.co", publishableKey: "sb_publishable_test" },
    geminiConfigured: true,
    managerPlanning: {},
  });
  try {
    const response = await app.inject({ method: "GET", url: "/api/v1/client-config" });
    assert.equal(response.statusCode, 200);
    assert.deepEqual(response.json(), {
      authConfigured: true, supabaseUrl: "https://example.supabase.co",
      supabasePublishableKey: "sb_publishable_test", workspaceImportExecutionConfigured: false,
      geminiConfigured: true, managerPlanningAvailable: true, taskReadinessApprovalAvailable: false,
    });
  } finally { await app.close(); }
});
