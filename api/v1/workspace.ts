import pg from "pg";
import { readFounderWorkspaceRuntimeConfig } from "../../src/infrastructure/config/founder-workspace-runtime-config.ts";
import { PostgresFounderWorkspaceDocumentRepository } from "../../src/infrastructure/postgres/founder-workspace-document-repository.ts";
import { PostgresFounderWorkspaceContextProvider } from "../../src/infrastructure/postgres/founder-workspace-context-provider.ts";
import { FounderWorkspaceDocumentService } from "../../src/application/workspace/founder-workspace-document-service.ts";
import { createFounderWorkspaceDocumentHandlers } from "../../src/interfaces/http/founder-workspace-document-handlers.ts";

const { Pool } = pg;
type WorkspaceHandlers = ReturnType<typeof createFounderWorkspaceDocumentHandlers>;
let handlers: WorkspaceHandlers | null | undefined;

function getHandlers(): WorkspaceHandlers | null {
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
    // Do not log connection strings, SQL parameters, or credential-bearing errors.
  });

  const contextProvider = new PostgresFounderWorkspaceContextProvider(pool);
  const repository = new PostgresFounderWorkspaceDocumentRepository(pool);
  const workspace = new FounderWorkspaceDocumentService({ repository });
  handlers = createFounderWorkspaceDocumentHandlers({ contextProvider, workspace });
  return handlers;
}

function notConfigured(): Response {
  return Response.json({
    error: {
      code: "FOUNDER_DATABASE_NOT_CONFIGURED",
      message: "The private Founder database connection is not configured for this deployment.",
    },
  }, { status: 503, headers: { "cache-control": "no-store" } });
}

function configurationError(): Response {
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
    return runtime ? runtime.GET(request) : notConfigured();
  } catch {
    return configurationError();
  }
}

export async function PUT(request: Request): Promise<Response> {
  try {
    const runtime = getHandlers();
    return runtime ? runtime.PUT(request) : notConfigured();
  } catch {
    return configurationError();
  }
}
