import pg from "pg";
import { randomUUID } from "node:crypto";
import { PostgresOrganizationMembershipReader } from "../../infrastructure/postgres/organization-membership-reader.ts";
import { PostgresDepartmentRepository } from "../../infrastructure/postgres/department-repository.ts";
import { PostgresWorkforceProfileRepository } from "../../infrastructure/postgres/workforce-profile-repository.ts";
import { PostgresWorkforceRequisitionRepository } from "../../infrastructure/postgres/workforce-requisition-repository.ts";
import { PostgresWorkforceHiringAuthorization } from "../../infrastructure/postgres/postgres-workforce-hiring-authorization.ts";
import { PostgresOrganizationAuthorization } from "../../infrastructure/postgres/postgres-organization-authorization.ts";
import { PostgresProjectRepository } from "../../infrastructure/postgres/project-repository.ts";
import { PostgresTaskRepository } from "../../infrastructure/postgres/task-repository.ts";
import { PostgresApprovalRepository } from "../../infrastructure/postgres/postgres-approval-repository.ts";
import { ApprovalService } from "../../application/approvals/approval-service.ts";
import { TaskReadinessApprovalService } from "../../application/approvals/task-readiness-approval-service.ts";
import { WorkspaceImportReconciliationService } from "../../application/workspace-import-reconciliation-service.ts";
import { PostgresWorkspaceImportLedgerRepository } from "../../infrastructure/postgres/postgres-workspace-import-ledger-repository.ts";
import { PostgresImportPrincipalDirectoryReader } from "../../infrastructure/postgres/postgres-import-principal-directory-reader.ts";
import { WorkspaceImportPreviewService } from "../../application/imports/workspace-import-preview-service.ts";
import { WorkspaceImportApprovalService } from "../../application/imports/workspace-import-approval-service.ts";
import { WorkspaceImportExecutionService } from "../../application/imports/workspace-import-execution-service.ts";
import { PostgresWorkspaceImportExecutionRepository } from "../../infrastructure/postgres/workspace-import-execution-repository.ts";
import { ProjectService } from "../../application/projects/project-service.ts";
import { TaskService } from "../../application/tasks/task-service.ts";
import { WorkforceHiringService, type WorkforceHiringModelPort } from "../../application/workforce/workforce-hiring-service.ts";
import { ManagerPlanningService } from "../../application/planning/manager-planning-service.ts";
import { GeminiManagerPlanningModel } from "../../infrastructure/ai/gemini-manager-planning-model.ts";
import { PostgresCompanyWorkPlanRepository } from "../../infrastructure/postgres/company-work-plan-repository.ts";
import { GeminiWorkforceRoleDesignModel } from "../../infrastructure/ai/gemini-workforce-role-design-model.ts";
import { SupabaseAuthIdentityVerifier } from "../../infrastructure/supabase/supabase-auth-identity-verifier.ts";
import { readCompanyOsRuntimeConfig } from "../../infrastructure/config/company-os-runtime-config.ts";
import { buildApiApp } from "./app.ts";

const { Pool } = pg;
const port = Number(process.env.PORT ?? 4317);
const host = process.env.HOST ?? "127.0.0.1";
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new TypeError("PORT must be a valid TCP port.");
if (host !== "127.0.0.1" && host !== "::1" && host !== "localhost") throw new Error("The local-first server only binds to loopback addresses.");

const runtimeConfig = readCompanyOsRuntimeConfig(process.env);
const pool = runtimeConfig?.databaseUrl ? new Pool({ connectionString: runtimeConfig.databaseUrl, max: 5, connectionTimeoutMillis: 5000, idleTimeoutMillis: 30000, keepAlive: true }) : null;
const supabaseClientConfig = runtimeConfig?.supabaseUrl && runtimeConfig.supabasePublishableKey ? { url: runtimeConfig.supabaseUrl, publishableKey: runtimeConfig.supabasePublishableKey } : undefined;
const organizationContext = runtimeConfig?.supabaseUrl && runtimeConfig.supabasePublishableKey && pool ? {
  authentication: new SupabaseAuthIdentityVerifier({ supabaseUrl: runtimeConfig.supabaseUrl, publishableKey: runtimeConfig.supabasePublishableKey, pool }),
  memberships: new PostgresOrganizationMembershipReader(pool),
} : undefined;

let workforceHiring: WorkforceHiringService | undefined;
let managerPlanning: ManagerPlanningService | undefined;
let projects: ProjectService | undefined;
let tasks: TaskService | undefined;
let approvals: ApprovalService | undefined;
let importReconciliation: WorkspaceImportReconciliationService | undefined;
let workspaceImportApproval: WorkspaceImportApprovalService | undefined;
let workspaceImportExecution: WorkspaceImportExecutionService | undefined;
let taskReadinessApproval: TaskReadinessApprovalService | undefined;
if (runtimeConfig && pool) {
  const authorization = new PostgresOrganizationAuthorization(pool);
  const projectRepository = new PostgresProjectRepository(pool);
  const profiles = new PostgresWorkforceProfileRepository(pool);
  projects = new ProjectService({ authorization, repository: projectRepository, ids: { next: () => randomUUID() }, clock: { now: () => new Date().toISOString() } });
  const taskRepository = new PostgresTaskRepository(pool);
  tasks = new TaskService({ authorization, repository: taskRepository, ids: { next: () => randomUUID() }, clock: { now: () => new Date().toISOString() } });
  approvals = new ApprovalService({ authorization, repository: new PostgresApprovalRepository(pool, taskRepository), ids: { next: () => randomUUID() }, clock: { now: () => new Date().toISOString() } });
  if (runtimeConfig.taskReadinessApprovalPolicyVersion && runtimeConfig.taskReadinessApprovalTtlSeconds !== undefined) {
    const clock = { now: () => new Date().toISOString() };
    taskReadinessApproval = new TaskReadinessApprovalService({
      tasks,
      repository: taskRepository,
      approvals,
      policy: { async resolve(input) { return { policyVersion: runtimeConfig.taskReadinessApprovalPolicyVersion!, expiresAt: new Date(Date.parse(input.requestedAt) + runtimeConfig.taskReadinessApprovalTtlSeconds! * 1000).toISOString() }; } },
      clock,
    });
  }
  importReconciliation = new WorkspaceImportReconciliationService({ authorization, repository: new PostgresWorkspaceImportLedgerRepository(pool) });
  if (runtimeConfig.workspaceImportApprovalPolicyVersion && runtimeConfig.workspaceImportApprovalTtlSeconds !== undefined) {
    const clock = { now: () => new Date().toISOString() };
    const previews = new WorkspaceImportPreviewService({
      authorization,
      projects,
      tasks,
      principals: new PostgresImportPrincipalDirectoryReader(pool),
      clock,
    });
    workspaceImportApproval = new WorkspaceImportApprovalService({
      previews,
      approvals,
      policy: {
        async resolve(input) {
          return {
            policyVersion: runtimeConfig.workspaceImportApprovalPolicyVersion!,
            expiresAt: new Date(Date.parse(input.requestedAt) + runtimeConfig.workspaceImportApprovalTtlSeconds! * 1000).toISOString(),
          };
        },
      },
      clock,
      mappingContractVersion: "workspace-import-mapping-v1",
    });
  }
  if (runtimeConfig.workspaceImportExecutorPrincipalId) {
    workspaceImportExecution = new WorkspaceImportExecutionService({
      authorization,
      repository: new PostgresWorkspaceImportExecutionRepository(pool),
      executorPrincipalId: runtimeConfig.workspaceImportExecutorPrincipalId,
    });
  }
  const departments = new PostgresDepartmentRepository(pool);
  const requisitions = new PostgresWorkforceRequisitionRepository(pool);
  const model: WorkforceHiringModelPort = runtimeConfig.geminiApiKey && runtimeConfig.geminiModel
    ? new GeminiWorkforceRoleDesignModel({ apiKey: runtimeConfig.geminiApiKey, model: runtimeConfig.geminiModel })
    : { proposeRole: async () => { throw new Error("Gemini role design is not configured."); } };
  const managerModel = runtimeConfig.geminiApiKey && runtimeConfig.geminiModel
    ? new GeminiManagerPlanningModel({ apiKey: runtimeConfig.geminiApiKey, model: runtimeConfig.geminiModel })
    : { proposeWorkItems: async () => { throw new Error("Gemini manager planning is not configured."); } };
  const toManagerProfile = (profile: Awaited<ReturnType<typeof profiles.list>>[number]) => ({
    id: profile.id,
    departmentId: profile.departmentId,
    level: profile.roleLevel,
    status: profile.status === "active" ? "active" as const : profile.status === "suspended" ? "suspended" as const : "inactive" as const,
    capabilities: profile.charter.capabilities,
    title: profile.title,
    mission: profile.charter.mission,
    competencyLimits: profile.charter.competencyLimits,
    decisionRights: profile.charter.decisionRights,
    successMeasures: profile.charter.successMeasures,
    principalId: profile.principalId ?? "",
  });
  managerPlanning = new ManagerPlanningService({
    authorization,
    projects: { findById: (organizationId, projectId) => projectRepository.findById(organizationId, projectId) },
    tasks: {
      async listForProject(organizationId, projectId) {
        const first = await taskRepository.list(organizationId, { limit: 100, offset: 0, projectId });
        if (first.total > 200) throw new Error("Project has too many tasks for a bounded manager planning context.");
        const all = [...first.items];
        for (let offset = 100; offset < first.total; offset += 100) {
          const page = await taskRepository.list(organizationId, { limit: 100, offset, projectId });
          all.push(...page.items);
        }
        return all.map(task => ({ id: task.id, title: task.title, status: task.state }));
      },
    },
    workforce: {
      findManagerForPrincipal: async (organizationId, principalId) => {
        const found = (await profiles.list(organizationId)).find(profile => profile.principalId === principalId);
        return found ? toManagerProfile(found) : null;
      },
      listProfiles: async organizationId => (await profiles.list(organizationId)).map(toManagerProfile),
    },
    model: managerModel,
    plans: new PostgresCompanyWorkPlanRepository(pool),
    ids: { next: () => randomUUID() },
    clock: { now: () => new Date().toISOString() },
  });
  workforceHiring = new WorkforceHiringService({
    authorization: new PostgresWorkforceHiringAuthorization(pool),
    profiles: {
      list: (organizationId) => profiles.list(organizationId),
      findById: (organizationId, profileId) => profiles.findById(organizationId, profileId),
      findManagerForPrincipal: async (organizationId, principalId) => (await profiles.list(organizationId)).find((profile) => profile.principalId === principalId) ?? null,
    },
    departments: {
      findById: async (organizationId, departmentId) => {
        const department = await departments.findById(organizationId, departmentId);
        return department ? { id: department.id, organizationId: department.organizationId, status: department.status } : null;
      },
    },
    model,
    requisitions,
    ids: { next: () => randomUUID() },
    clock: { now: () => new Date().toISOString() },
  });
}
const app = buildApiApp({
  checkReadiness: async () => { if (!pool) return true; const result = await pool.query("SELECT 1"); return result.rowCount === 1; },
  ...(supabaseClientConfig ? { supabaseClientConfig } : {}),
  ...(organizationContext ? { organizationContext } : {}),
  ...(workforceHiring ? { workforceHiring, geminiConfigured: !!(runtimeConfig?.geminiApiKey && runtimeConfig?.geminiModel) } : {}),
  ...(managerPlanning ? { managerPlanning } : {}),
  ...(projects ? { projects } : {}),
  ...(tasks ? { tasks } : {}),
  ...(approvals ? { approvals } : {}),
  ...(taskReadinessApproval ? { taskReadinessApproval, taskReadinessApprovalAvailable: true } : {}),
  ...(importReconciliation ? { importReconciliation } : {}),
  ...(workspaceImportApproval ? { workspaceImportApproval } : {}),
  ...(workspaceImportExecution ? { workspaceImportExecution } : {}),
});
await app.listen({ port, host });
const mode=organizationContext?"Supabase identity and database configured":supabaseClientConfig?"Supabase sign-in configured; database API not connected":"local-only mode";
process.stdout.write(`Company OS is available at http://${host}:${port} (${mode})\n`);
let shuttingDown = false;
async function shutdown() { if (shuttingDown) return; shuttingDown = true; await app.close(); await pool?.end(); }
process.once("SIGINT", () => { void shutdown(); });
process.once("SIGTERM", () => { void shutdown(); });
