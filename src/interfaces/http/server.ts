import pg from "pg";
import { randomUUID } from "node:crypto";
import { PostgresFounderWorkspaceContextProvider } from "../../infrastructure/postgres/founder-workspace-context-provider.ts";
import { PostgresFounderWorkspaceDocumentRepository } from "../../infrastructure/postgres/founder-workspace-document-repository.ts";
import { PostgresFounderPersonalPlannerRepository } from "../../infrastructure/postgres/founder-personal-planner-repository.ts";
import { FounderWorkspaceDocumentService } from "../../application/workspace/founder-workspace-document-service.ts";
import { FounderPersonalPlannerService } from "../../application/personal-planner/founder-personal-planner-service.ts";
import { FounderApprovalService } from "../../application/approvals/founder-approval-service.ts";
import { PostgresFounderApprovalRepository } from "../../infrastructure/postgres/founder-approval-repository.ts";
import { readFounderWorkspaceRuntimeConfig } from "../../infrastructure/config/founder-workspace-runtime-config.ts";
import { buildApiApp } from "./app.ts";

const { Pool } = pg;
const port = Number(process.env.PORT ?? 4317);
const host = process.env.HOST ?? "127.0.0.1";
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new TypeError("PORT must be a valid TCP port.");
}

const privateContainerBind = process.env.NODE_ENV === "production" && process.env.APP_PRIVATE_BIND === "true";
if (
  host !== "127.0.0.1" &&
  host !== "::1" &&
  host !== "localhost" &&
  !(host === "0.0.0.0" && privateContainerBind)
) {
  throw new Error("The app may bind publicly only inside the private reverse-proxy container network.");
}

const runtimeConfig = readFounderWorkspaceRuntimeConfig(process.env);
const pool = runtimeConfig
  ? new Pool({
      connectionString: runtimeConfig.databaseUrl,
      max: 5,
      connectionTimeoutMillis: 5000,
      idleTimeoutMillis: 30000,
      keepAlive: true,
    })
  : null;

pool?.on("error", () => {
  // Do not log connection strings, SQL parameters, or credential-bearing errors.
});

if (process.env.NODE_ENV === "production" && !pool) {
  throw new Error("Production requires a TLS-protected DATABASE_URL using company_os_backend.");
}
if (process.env.NODE_ENV === "production" && process.env.TRUST_PROXY === "true") {
  throw new Error("No-app-login mode must not trust unverified forwarded headers.");
}

const contextProvider = pool ? new PostgresFounderWorkspaceContextProvider(pool) : undefined;
const workspaceRepository = pool ? new PostgresFounderWorkspaceDocumentRepository(pool) : undefined;
const plannerRepository = pool ? new PostgresFounderPersonalPlannerRepository(pool) : undefined;
const approvalRepository = pool ? new PostgresFounderApprovalRepository(pool) : undefined;
const workspaceDocument = workspaceRepository
  ? new FounderWorkspaceDocumentService({ repository: workspaceRepository })
  : undefined;
const personalPlanner = plannerRepository
  ? new FounderPersonalPlannerService({ repository: plannerRepository })
  : undefined;
const founderApprovals = approvalRepository
  ? new FounderApprovalService({
      repository: approvalRepository,
      ids: { next: () => randomUUID() },
      clock: { now: () => new Date().toISOString() },
    })
  : undefined;

const app = buildApiApp({
  checkReadiness: async () => {
    if (!pool) return false;
    const result = await pool.query("SELECT 1");
    return result.rowCount === 1;
  },
  ...(contextProvider && workspaceDocument && personalPlanner
    ? {
        founderWorkspaceContextProvider: contextProvider,
        founderWorkspaceDocument: workspaceDocument,
        founderPersonalPlanner: personalPlanner,
        ...(founderApprovals ? { founderApprovals } : {}),
      }
    : {}),
});

await app.listen({ port, host });
const mode = pool ? "Founder single-workspace database mode" : "local browser-only mode";
process.stdout.write(`Company OS is available at http://${host}:${port} (${mode})\n`);

let shuttingDown = false;
async function shutdown() {
  if (shuttingDown) return;
  shuttingDown = true;
  await app.close();
  await pool?.end();
}
process.once("SIGINT", () => { void shutdown(); });
process.once("SIGTERM", () => { void shutdown(); });
