import pg from "pg";
import { randomUUID } from "node:crypto";
import { readFounderWorkspaceRuntimeConfig } from "../../src/infrastructure/config/founder-workspace-runtime-config.ts";
import { PostgresFounderApprovalRepository } from "../../src/infrastructure/postgres/founder-approval-repository.ts";
import { PostgresFounderWorkspaceContextProvider } from "../../src/infrastructure/postgres/founder-workspace-context-provider.ts";
import { FounderApprovalService } from "../../src/application/approvals/founder-approval-service.ts";
import { createFounderApprovalHandlers } from "../../src/interfaces/http/founder-approval-handlers.ts";

const { Pool } = pg;
type ApprovalHandlers = ReturnType<typeof createFounderApprovalHandlers>;
let handlers: ApprovalHandlers | null | undefined;

function getHandlers(): ApprovalHandlers | null {
  if (handlers !== undefined) return handlers;
  const config = readFounderWorkspaceRuntimeConfig(process.env);
  if (!config) {
    handlers = null;
    return handlers;
  }

  const pool = new Pool({
    connectionString: config.databaseUrl,
    max: 3,
    connectionTimeoutMillis: 5000,
    idleTimeoutMillis: 10000,
    keepAlive: true,
  });
  pool.on("error", () => {
    // Never log connection strings, SQL parameters or credential-bearing errors.
  });

  const contextProvider = new PostgresFounderWorkspaceContextProvider(pool);
  const repository = new PostgresFounderApprovalRepository(pool);
  const approvals = new FounderApprovalService({
    repository,
    ids: { next: () => randomUUID() },
    clock: { now: () => new Date().toISOString() },
  });
  handlers = createFounderApprovalHandlers({ contextProvider, approvals });
  return handlers;
}

function noDatabase(): Response {
  return Response.json({
    error: {
      code: "FOUNDER_DATABASE_NOT_CONFIGURED",
      message: "The private Founder database connection is not configured for this deployment.",
    },
  }, { status: 503, headers: { "cache-control": "no-store" } });
}

function invalidConfiguration(): Response {
  return Response.json({
    error: {
      code: "FOUNDER_DATABASE_CONFIGURATION_INVALID",
      message: "The private Founder database configuration is invalid.",
    },
  }, { status: 503, headers: { "cache-control": "no-store" } });
}

export async function GET(request: Request): Promise<Response> {
  try {
    const runtime = getHandlers();
    return runtime ? runtime.GET(request) : noDatabase();
  } catch {
    return invalidConfiguration();
  }
}

export async function POST(request: Request): Promise<Response> {
  try {
    const runtime = getHandlers();
    return runtime ? runtime.POST(request) : noDatabase();
  } catch {
    return invalidConfiguration();
  }
}
