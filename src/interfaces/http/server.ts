import pg from "pg";
import { randomUUID } from "node:crypto";
import { PostgresOrganizationMembershipReader } from "../../infrastructure/postgres/organization-membership-reader.ts";
import { PostgresDepartmentRepository } from "../../infrastructure/postgres/department-repository.ts";
import { PostgresWorkforceProfileRepository } from "../../infrastructure/postgres/workforce-profile-repository.ts";
import { PostgresWorkforceRequisitionRepository } from "../../infrastructure/postgres/workforce-requisition-repository.ts";
import { PostgresWorkforceHiringAuthorization } from "../../infrastructure/postgres/postgres-workforce-hiring-authorization.ts";
import { FounderWorkspaceAuthorization } from "../../infrastructure/authorization/founder-workspace-authorization.ts";
import { PostgresOrganizationAuthorization } from "../../infrastructure/postgres/postgres-organization-authorization.ts";
import { PostgresProjectRepository } from "../../infrastructure/postgres/project-repository.ts";
import { PostgresTaskRepository } from "../../infrastructure/postgres/task-repository.ts";
import { PostgresPersonalPlannerRepository } from "../../infrastructure/postgres/personal-planner-repository.ts";
import { PostgresApprovalRepository } from "../../infrastructure/postgres/postgres-approval-repository.ts";
import { ApprovalService } from "../../application/approvals/approval-service.ts";
import { WorkspaceImportReconciliationService } from "../../application/workspace-import-reconciliation-service.ts";
import { PostgresWorkspaceImportLedgerRepository } from "../../infrastructure/postgres/postgres-workspace-import-ledger-repository.ts";
import { ProjectService } from "../../application/projects/project-service.ts";
import { TaskService } from "../../application/tasks/task-service.ts";
import { PersonalPlannerService } from "../../application/personal-planner/personal-planner-service.ts";
import { WorkforceHiringService, type WorkforceHiringModelPort } from "../../application/workforce/workforce-hiring-service.ts";
import { GeminiWorkforceRoleDesignModel } from "../../infrastructure/ai/gemini-workforce-role-design-model.ts";
import { SupabaseAuthIdentityVerifier } from "../../infrastructure/supabase/supabase-auth-identity-verifier.ts";
import { OwnerSessionService } from "../../application/identity/owner-session-service.ts";
import { Argon2idOwnerPasswordVerifier } from "../../infrastructure/security/argon2id-owner-password.ts";
import { PostgresOwnerSessionStore } from "../../infrastructure/postgres/postgres-owner-session-store.ts";
import { readCompanyOsRuntimeConfig } from "../../infrastructure/config/company-os-runtime-config.ts";
import { buildApiApp } from "./app.ts";

const { Pool } = pg;
const port = Number(process.env.PORT ?? 4317);
const host = process.env.HOST ?? "127.0.0.1";
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new TypeError("PORT must be a valid TCP port.");
const privateContainerBind = process.env.NODE_ENV === "production" && process.env.APP_PRIVATE_BIND === "true";
if (host !== "127.0.0.1" && host !== "::1" && host !== "localhost" && !(host === "0.0.0.0" && privateContainerBind)) {
  throw new Error("The app may bind publicly only inside the private reverse-proxy container network.");
}

const runtimeConfig = readCompanyOsRuntimeConfig(process.env);
const pool = runtimeConfig?.databaseUrl ? new Pool({ connectionString: runtimeConfig.databaseUrl, max: 5, connectionTimeoutMillis: 5000, idleTimeoutMillis: 30000, keepAlive: true }) : null;
const ownerAuthentication = runtimeConfig?.ownerEmail && runtimeConfig.ownerPasswordHash &&
  runtimeConfig.ownerWorkspaceId && runtimeConfig.ownerPrincipalId && pool
  ? {
      sessions: new OwnerSessionService({
        ownerEmail: runtimeConfig.ownerEmail,
        passwordHash: runtimeConfig.ownerPasswordHash,
        sessionStore: new PostgresOwnerSessionStore(pool),
        passwordVerifier: new Argon2idOwnerPasswordVerifier(),
        sessionTtlSeconds: runtimeConfig.sessionTtlHours * 60 * 60,
      }),
      context: {
        principalId: runtimeConfig.ownerPrincipalId,
        principalKind: "human" as const,
        organizationId: runtimeConfig.ownerWorkspaceId,
      },
      cookieName: process.env.NODE_ENV === "production" ? "__Host-company_os_session" : "company_os_session",
      secureCookies: process.env.NODE_ENV === "production",
      sessionTtlSeconds: runtimeConfig.sessionTtlHours * 60 * 60,
      trustProxy: process.env.TRUST_PROXY === "true",
    }
  : undefined;
const ownerWorkspaceAuthorization = ownerAuthentication && runtimeConfig?.ownerWorkspaceId && runtimeConfig.ownerPrincipalId
  ? new FounderWorkspaceAuthorization({ workspaceId: runtimeConfig.ownerWorkspaceId, ownerPrincipalId: runtimeConfig.ownerPrincipalId })
  : undefined;
if (process.env.NODE_ENV === "production" && (!ownerAuthentication || !pool || !ownerWorkspaceAuthorization)) {
  throw new Error("Production requires DATABASE_URL plus the complete single-owner authentication configuration.");
}
if (process.env.NODE_ENV === "production" && process.env.TRUST_PROXY !== "true") {
  throw new Error("Production HTTPS deployment must trust forwarded headers only from its private reverse proxy.");
}
const supabaseClientConfig = !ownerAuthentication && runtimeConfig?.supabaseUrl && runtimeConfig.supabasePublishableKey ? { url: runtimeConfig.supabaseUrl, publishableKey: runtimeConfig.supabasePublishableKey } : undefined;
const organizationContext = !ownerAuthentication && runtimeConfig?.supabaseUrl && runtimeConfig.supabasePublishableKey && pool ? {
  authentication: new SupabaseAuthIdentityVerifier({ supabaseUrl: runtimeConfig.supabaseUrl, publishableKey: runtimeConfig.supabasePublishableKey, pool }),
  memberships: new PostgresOrganizationMembershipReader(pool),
} : undefined;

let workforceHiring: WorkforceHiringService | undefined;
let projects: ProjectService | undefined;
let tasks: TaskService | undefined;
let approvals: ApprovalService | undefined;
let importReconciliation: WorkspaceImportReconciliationService | undefined;
let personalPlanner: PersonalPlannerService | undefined;
if (runtimeConfig && pool) {
  const authorization = ownerWorkspaceAuthorization ?? new PostgresOrganizationAuthorization(pool);
  projects = new ProjectService({ authorization, repository: new PostgresProjectRepository(pool), ids: { next: () => randomUUID() }, clock: { now: () => new Date().toISOString() } });
  tasks = new TaskService({ authorization, repository: new PostgresTaskRepository(pool), ids: { next: () => randomUUID() }, clock: { now: () => new Date().toISOString() } });
  approvals = new ApprovalService({ authorization, repository: new PostgresApprovalRepository(pool), ids: { next: () => randomUUID() }, clock: { now: () => new Date().toISOString() } });
  importReconciliation = new WorkspaceImportReconciliationService({ authorization, repository: new PostgresWorkspaceImportLedgerRepository(pool) });
  personalPlanner = new PersonalPlannerService({ authorization, repository: new PostgresPersonalPlannerRepository(pool) });
  const profiles = new PostgresWorkforceProfileRepository(pool);
  const departments = new PostgresDepartmentRepository(pool);
  const requisitions = new PostgresWorkforceRequisitionRepository(pool);
  const model: WorkforceHiringModelPort = runtimeConfig.geminiApiKey && runtimeConfig.geminiModel
    ? new GeminiWorkforceRoleDesignModel({ apiKey: runtimeConfig.geminiApiKey, model: runtimeConfig.geminiModel })
    : { proposeRole: async () => { throw new Error("Gemini role design is not configured."); } };
  workforceHiring = new WorkforceHiringService({
    authorization: ownerWorkspaceAuthorization ?? new PostgresWorkforceHiringAuthorization(pool),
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
  ...(ownerAuthentication ? { ownerAuthentication } : {}),
  ...(organizationContext ? { organizationContext } : {}),
  ...(workforceHiring ? { workforceHiring, geminiConfigured: !!(runtimeConfig?.geminiApiKey && runtimeConfig?.geminiModel) } : {}),
  ...(projects ? { projects } : {}),
  ...(tasks ? { tasks } : {}),
  ...(approvals ? { approvals } : {}),
  ...(importReconciliation ? { importReconciliation } : {}),
  ...(personalPlanner ? { personalPlanner } : {}),
});
await app.listen({ port, host });
const mode=ownerAuthentication?"single-owner HTTPS-ready session mode":organizationContext?"legacy local Supabase identity mode":supabaseClientConfig?"legacy Supabase sign-in configured":"local-only mode";
process.stdout.write(`Company OS is available at http://${host}:${port} (${mode})\n`);
let shuttingDown = false;
async function shutdown() { if (shuttingDown) return; shuttingDown = true; await app.close(); await pool?.end(); }
process.once("SIGINT", () => { void shutdown(); });
process.once("SIGTERM", () => { void shutdown(); });
