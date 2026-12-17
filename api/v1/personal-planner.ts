import pg from "pg";
import { readFounderWorkspaceRuntimeConfig } from "../../src/infrastructure/config/founder-workspace-runtime-config.ts";
import { PostgresFounderPersonalPlannerRepository } from "../../src/infrastructure/postgres/founder-personal-planner-repository.ts";
import { PostgresFounderWorkspaceContextProvider } from "../../src/infrastructure/postgres/founder-workspace-context-provider.ts";
import { FounderPersonalPlannerService } from "../../src/application/personal-planner/founder-personal-planner-service.ts";
import { createFounderPersonalPlannerHandlers } from "../../src/interfaces/http/founder-personal-planner-handlers.ts";

const { Pool } = pg;
type PlannerHandlers = ReturnType<typeof createFounderPersonalPlannerHandlers>;
let handlers: PlannerHandlers | null | undefined;
let pool: InstanceType<typeof Pool> | undefined;

function getHandlers(): PlannerHandlers | null {
  if (handlers !== undefined) return handlers;

  const config = readFounderWorkspaceRuntimeConfig(process.env);
  if (!config) {
    handlers = null;
    return handlers;
  }

  pool = new Pool({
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
  const repository = new PostgresFounderPersonalPlannerRepository(pool);
  const planner = new FounderPersonalPlannerService({ repository });
  handlers = createFounderPersonalPlannerHandlers({ contextProvider, planner });
  return handlers;
}

function notConfigured(): Response {
  return Response.json({
    error: {
      code: "FOUNDER_DATABASE_NOT_CONFIGURED",
      message: "The private Founder database connection is not configured for this deployment.",
    },
  }, {
    status: 503,
    headers: { "cache-control": "no-store" },
  });
}

function configurationError(): Response {
  return Response.json({
    error: {
      code: "FOUNDER_DATABASE_CONFIGURATION_INVALID",
      message: "The private Founder database configuration is invalid.",
    },
  }, {
    status: 503,
    headers: { "cache-control": "no-store" },
  });
}

export async function GET(request: Request): Promise<Response> {
  let runtime: PlannerHandlers | null;
  try {
    runtime = getHandlers();
  } catch {
    return configurationError();
  }
  if (!runtime) return notConfigured();
  return runtime.GET(request);
}

export async function PUT(request: Request): Promise<Response> {
  let runtime: PlannerHandlers | null;
  try {
    runtime = getHandlers();
  } catch {
    return configurationError();
  }
  if (!runtime) return notConfigured();
  return runtime.PUT(request);
}
