import type { FounderWorkspaceContextProviderPort } from "../../application/identity/founder-workspace-context-provider.ts";
import type { FounderWorkspaceDocumentService } from "../../application/workspace/founder-workspace-document-service.ts";

export interface FounderWorkspaceDocumentHandlerDependencies {
  readonly contextProvider: FounderWorkspaceContextProviderPort;
  readonly workspace: FounderWorkspaceDocumentService;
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

export function createFounderWorkspaceDocumentHandlers(
  dependencies: FounderWorkspaceDocumentHandlerDependencies,
) {
  return {
    async GET(_request: Request): Promise<Response> {
      try {
        const context = await dependencies.contextProvider.load();
        const result = await dependencies.workspace.read(context);
        if (!result.ok) {
          return json({
            error: { code: result.code.toUpperCase(), message: result.message },
          }, result.code === "forbidden" ? 403 : 400);
        }
        return json({
          document: result.document,
          version: result.document?.version ?? 0,
        });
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
        if (new TextEncoder().encode(raw).byteLength > 8 * 1024 * 1024) {
          return json({
            error: { code: "PAYLOAD_TOO_LARGE", message: "Workspace update exceeds the supported 8 MiB request size." },
          }, 413);
        }
        payload = JSON.parse(raw);
      } catch {
        return json({
          error: { code: "INVALID_JSON", message: "The workspace request body must be valid JSON." },
        }, 400);
      }

      if (
        !payload ||
        typeof payload !== "object" ||
        Array.isArray(payload) ||
        Object.keys(payload).some(key => key !== "expectedVersion" && key !== "state") ||
        !Number.isInteger((payload as Record<string, unknown>).expectedVersion) ||
        Number((payload as Record<string, unknown>).expectedVersion) < 0 ||
        !("state" in payload)
      ) {
        return json({
          error: {
            code: "VALIDATION_ERROR",
            message: "Provide a non-negative expectedVersion and a complete workspace state object.",
          },
        }, 400);
      }

      const body = payload as { expectedVersion: number; state: unknown };
      try {
        const context = await dependencies.contextProvider.load();
        const result = await dependencies.workspace.replace(context, body.expectedVersion, body.state);
        if (!result.ok) {
          const status = result.code === "forbidden" ? 403 : result.code === "version_conflict" ? 409 : 400;
          return json({
            error: { code: result.code.toUpperCase(), message: result.message },
            ...(result.currentVersion !== undefined ? { currentVersion: result.currentVersion } : {}),
          }, status);
        }
        return json({ document: result.document, version: result.document?.version ?? 0 });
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
