import test from "node:test";
import assert from "node:assert/strict";
import { FounderWorkspaceAuthorization } from "../src/infrastructure/authorization/founder-workspace-authorization.ts";

const workspaceId="e3219384-261a-4619-8e17-fb4ae7c7676b";
const ownerPrincipalId="8b1db0ed-44fe-4a45-ad1e-284a43e1305c";

test("the configured owner may use services in the one configured personal workspace",async()=>{
 const authorization=new FounderWorkspaceAuthorization({workspaceId,ownerPrincipalId});
 assert.equal(await authorization.isAllowed({actorPrincipalId:ownerPrincipalId,organizationId:workspaceId,permission:"project.create"}),true);
 assert.equal(await authorization.isAllowed({actorPrincipalId:ownerPrincipalId,organizationId:workspaceId,permission:"approval.decide"}),true);
 assert.equal(await authorization.isAllowed({actorPrincipalId:ownerPrincipalId,organizationId:workspaceId,permission:"workforce.hiring.assess",resourceId:ownerPrincipalId}),true);
});

test("no other actor or workspace can use the owner's HTTP service context",async()=>{
 const authorization=new FounderWorkspaceAuthorization({workspaceId,ownerPrincipalId});
 assert.equal(await authorization.isAllowed({actorPrincipalId:"30000000-0000-4000-8000-000000000003",organizationId:workspaceId,permission:"project.read"}),false);
 assert.equal(await authorization.isAllowed({actorPrincipalId:ownerPrincipalId,organizationId:"20000000-0000-4000-8000-000000000002",permission:"project.read"}),false);
});

test("malformed identifiers and permissions fail closed",async()=>{
 const authorization=new FounderWorkspaceAuthorization({workspaceId,ownerPrincipalId});
 assert.equal(await authorization.isAllowed({actorPrincipalId:"owner",organizationId:workspaceId,permission:"project.read"}),false);
 assert.equal(await authorization.isAllowed({actorPrincipalId:ownerPrincipalId,organizationId:workspaceId,permission:" "}),false);
 assert.equal(await authorization.isAllowed({actorPrincipalId:ownerPrincipalId,organizationId:workspaceId,permission:"project.read",resourceId:"not-a-uuid"}),false);
 assert.throws(()=>new FounderWorkspaceAuthorization({workspaceId:"bad",ownerPrincipalId}),/valid personal workspace/);
});

test("authorization is a fixed owner/workspace boundary rather than a permission matrix",async()=>{
 const authorization=new FounderWorkspaceAuthorization({workspaceId,ownerPrincipalId});
 assert.equal(await authorization.isAllowed({actorPrincipalId:ownerPrincipalId,organizationId:workspaceId,permission:"future.capability.added.later"}),true);
});
