import type { FounderWorkspaceContextProviderPort } from "../../application/identity/founder-workspace-context-provider.ts";
import type { FounderPersonalPlannerService } from "../../application/personal-planner/founder-personal-planner-service.ts";

export interface FounderPersonalPlannerHandlerDependencies {
  readonly contextProvider: FounderWorkspaceContextProviderPort;
  readonly planner: FounderPersonalPlannerService;
}

function json(body: unknown, status = 200): Response {
  return Response.json(body, {
    status,
    headers: { "cache-control": "no-store" },
  });
}

function sameOriginHttps(request: Request): boolean {
  const origin = request.headers.get("origin");
  const host = request.headers.get("host");
  if (!origin || !host) return false;

  try {
    const target = new URL(request.url);
    const parsedOrigin = new URL(origin);
    if (target.host.toLowerCase() !== host.toLowerCase() || parsedOrigin.origin !== target.origin) {
      return false;
    }
    if (target.protocol === "https:") return true;
    return target.protocol === "http:" &&
      ["localhost", "127.0.0.1", "[::1]"].includes(target.hostname);
  } catch {
    return false;
  }
}

export function createFounderPersonalPlannerHandlers(
  dependencies: FounderPersonalPlannerHandlerDependencies,
) {
  return {
    async GET(_request: Request): Promise<Response> {
      try {
        const context = await dependencies.contextProvider.load();
        const result = await dependencies.planner.read(context);
        if (!result.ok) {
          return json({
            error: { code: result.code.toUpperCase(), message: result.message },
          }, result.code === "forbidden" ? 403 : 400);
        }
        return json({ document: result.document });
      } catch {
        return json({
          error: {
            code: "FOUNDER_WORKSPACE_UNAVAILABLE",
            message: "The private Founder workspace is temporarily unavailable.",
          },
        }, 503);
      }
    },

    async PUT(request: Request): Promise<Response> {
      if (!sameOriginHttps(request)) {
        return json({
          error: {
            code: "CROSS_ORIGIN_REQUEST_REJECTED",
            message: "This request did not originate from the private Company OS site.",
          },
        }, 403);
      }

      let payload: unknown;
      try {
        const raw = await request.text();
        if (new TextEncoder().encode(raw).byteLength > 4 * 1024 * 1024) {
          return json({ error: { code: "PAYLOAD_TOO_LARGE", message: "Planner update exceeds the supported request size." } }, 413);
        }
        payload = JSON.parse(raw);
      } catch {
        return json({ error: { code: "INVALID_JSON", message: "The Planner request body must be valid JSON." } }, 400);
      }

      if (
        !payload ||
        typeof payload !== "object" ||
        Array.isArray(payload) ||
        Object.keys(payload).some(key => key !== "expectedVersion" && key !== "items") ||
        !Number.isInteger((payload as Record<string, unknown>).expectedVersion) ||
        Number((payload as Record<string, unknown>).expectedVersion) < 0 ||
        !Array.isArray((payload as Record<string, unknown>).items)
      ) {
        return json({
          error: {
            code: "VALIDATION_ERROR",
            message: "Provide a non-negative expectedVersion and an items array.",
          },
        }, 400);
      }

      const body = payload as { expectedVersion: number; items: unknown[] };
      try {
        const context = await dependencies.contextProvider.load();
        const result = await dependencies.planner.replace(context, body.expectedVersion, body.items);
        if (!result.ok) {
          const status = result.code === "forbidden" ? 403 : result.code === "version_conflict" ? 409 : 400;
          return json({
            error: { code: result.code.toUpperCase(), message: result.message },
            ...(result.currentVersion !== undefined ? { currentVersion: result.currentVersion } : {}),
          }, status);
        }
        return json({ document: result.document });
      } catch {
        return json({
          error: {
            code: "FOUNDER_WORKSPACE_UNAVAILABLE",
            message: "The private Founder workspace is temporarily unavailable.",
          },
        }, 503);
      }
    },
  };
}
