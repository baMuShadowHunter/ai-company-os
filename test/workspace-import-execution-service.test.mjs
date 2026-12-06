import test from "node:test";
import assert from "node:assert/strict";
import { WorkspaceImportExecutionService, WorkspaceImportExecutionForbiddenError } from "../src/application/imports/workspace-import-execution-service.ts";

const context = {
  principalId: "10000000-0000-4000-8000-000000000001",
  principalKind: "human",
  organizationId: "20000000-0000-4000-8000-000000000002",
};
const command = {
  approvalRequestId: "51000000-0000-4000-8000-000000000001",
  expectedApprovalVersion: 4,
};

test("execution requires workspace_import.execute before the repository is called", async () => {
  let repositoryCalled = false;
  const service = new WorkspaceImportExecutionService({
    authorization: { async isAllowed() { return false; } },
    repository: { async execute() { repositoryCalled = true; throw new Error("must not execute"); } },
    executorPrincipalId: "44000000-0000-4000-8000-000000000004",
  });
  await assert.rejects(service.execute(context, command), WorkspaceImportExecutionForbiddenError);
  assert.equal(repositoryCalled, false);
});

test("execution injects the configured service principal instead of accepting one from the command", async () => {
  let received;
  const service = new WorkspaceImportExecutionService({
    authorization: { async isAllowed(input) { assert.equal(input.permission, "workspace_import.execute"); return true; } },
    repository: { async execute(input) { received = input; return {
      status: "executed", organizationId: input.organizationId, approvalRequestId: input.approvalRequestId,
      approvalVersion: input.expectedApprovalVersion + 1, records: [],
    }; } },
    executorPrincipalId: "44000000-0000-4000-8000-000000000004",
  });
  await service.execute(context, command);
  assert.deepEqual(received, {
    organizationId: context.organizationId,
    approvalRequestId: command.approvalRequestId,
    expectedApprovalVersion: command.expectedApprovalVersion,
    executorPrincipalId: "44000000-0000-4000-8000-000000000004",
  });
});

test("invalid server executor identity is rejected at composition time", () => {
  assert.throws(() => new WorkspaceImportExecutionService({
    authorization: { async isAllowed() { return true; } },
    repository: { async execute() { throw new Error("must not execute"); } },
    executorPrincipalId: "not-a-uuid",
  }), TypeError);
});


test("non-human principals cannot initiate import execution even if the authorization adapter would allow it", async () => {
  let authorizationCalled = false;
  let repositoryCalled = false;
  const service = new WorkspaceImportExecutionService({
    authorization: { async isAllowed() { authorizationCalled = true; return true; } },
    repository: { async execute() { repositoryCalled = true; throw new Error("must not execute"); } },
    executorPrincipalId: "44000000-0000-4000-8000-000000000004",
  });
  await assert.rejects(service.execute({ ...context, principalKind: "agent" }, command), WorkspaceImportExecutionForbiddenError);
  assert.equal(authorizationCalled, false);
  assert.equal(repositoryCalled, false);
});
