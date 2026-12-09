import type { FounderWorkspaceContextProviderPort } from "../../application/identity/founder-workspace-context-provider.ts";
import {
  FounderApprovalForbiddenError,
  FounderApprovalService,
} from "../../application/approvals/founder-approval-service.ts";

export interface FounderApprovalHandlerDependencies {
  readonly contextProvider: FounderWorkspaceContextProviderPort;
  readonly approvals: FounderApprovalService;
}

function json(body: unknown, status = 200): Response {
  return Response.json(body, { status, headers: { "cache-control": "no-store" } });
}

function sameOriginHttps(request: Request): boolean {
  const origin = request.headers.get("origin");
  const host = request.headers.get("host");
  if (!origin || !host) return false;
  try {
    const target = new URL(request.url);
    const parsed = new URL(origin);
    if (target.host.toLowerCase() !== host.toLowerCase() || parsed.origin !== target.origin) return false;
    if (target.protocol === "https:") return true;
    return target.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(target.hostname);
  } catch {
    return false;
  }
}

function exactKeys(value: Record<string, unknown>, expected: readonly string[]): boolean {
  return Object.keys(value).every(key => expected.includes(key)) &&
    expected.every(key => Object.prototype.hasOwnProperty.call(value, key));
}

export function createFounderApprovalHandlers(dependencies: FounderApprovalHandlerDependencies) {
  return {
    async GET(request: Request): Promise<Response> {
      try {
        const context = await dependencies.contextProvider.load();
        const url = new URL(request.url);
        const approvalId = url.searchParams.get("approvalId");
        if (url.searchParams.get("events") === "1") {
          if (!approvalId) return json({ error: { code: "VALIDATION_ERROR", message: "approvalId is required to read approval history." } }, 400);
          const events = await dependencies.approvals.events(context, approvalId);
          if (!events) return json({ error: { code: "NOT_FOUND", message: "Approval request was not found." } }, 404);
          return json({ events, actorId: context.actorId });
        }

        const rawLimit = url.searchParams.get("limit") ?? "50";
        const rawOffset = url.searchParams.get("offset") ?? "0";
        if (!/^\d+$/.test(rawLimit) || !/^\d+$/.test(rawOffset)) {
          return json({ error: { code: "VALIDATION_ERROR", message: "limit and offset must be non-negative integers." } }, 400);
        }
        const limit = Number(rawLimit);
        const offset = Number(rawOffset);
        const state = url.searchParams.get("state") ?? undefined;
        const page = await dependencies.approvals.list(context, {
          limit,
          offset,
          ...(state ? { state: state as never } : {}),
        });
        return json({ page, actorId: context.actorId });
      } catch (error) {
        if (error instanceof FounderApprovalForbiddenError) {
          return json({ error: { code: "FORBIDDEN", message: error.message } }, 403);
        }
        if (error instanceof TypeError) {
          return json({ error: { code: "VALIDATION_ERROR", message: error.message } }, 400);
        }
        return json({
          error: {
            code: "FOUNDER_APPROVALS_UNAVAILABLE",
            message: "The private Founder approval inbox is temporarily unavailable.",
          },
        }, 503);
      }
    },

    async POST(request: Request): Promise<Response> {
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
        if (new TextEncoder().encode(raw).byteLength > 64 * 1024) {
          return json({ error: { code: "PAYLOAD_TOO_LARGE", message: "Approval decision exceeds the supported request size." } }, 413);
        }
        payload = JSON.parse(raw);
      } catch {
        return json({ error: { code: "INVALID_JSON", message: "The approval request body must be valid JSON." } }, 400);
      }

      if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
        return json({ error: { code: "VALIDATION_ERROR", message: "An approval decision request object is required." } }, 400);
      }
      const body = payload as Record<string, unknown>;
      if (
        !exactKeys(body, ["approvalId", "expectedVersion", "command"]) ||
        typeof body.approvalId !== "string" ||
        !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(body.approvalId) ||
        !Number.isSafeInteger(body.expectedVersion) ||
        Number(body.expectedVersion) < 0 ||
        !body.command ||
        typeof body.command !== "object" ||
        Array.isArray(body.command)
      ) {
        return json({ error: { code: "VALIDATION_ERROR", message: "approvalId, expectedVersion and a supported command are required." } }, 400);
      }

      const command = body.command as Record<string, unknown>;
      let supportedCommand:
        | { readonly type: "decide"; readonly outcome: "approved" | "rejected" | "changes_requested"; readonly reason: string | null; readonly findings: readonly string[] }
        | { readonly type: "revoke"; readonly reason: string };

      if (
        command.type === "decide" &&
        exactKeys(command, ["type", "outcome", "reason", "findings"]) &&
        ["approved", "rejected", "changes_requested"].includes(String(command.outcome)) &&
        (command.reason === null || (typeof command.reason === "string" && command.reason.length <= 2000)) &&
        Array.isArray(command.findings) &&
        command.findings.length <= 50 &&
        command.findings.every(finding =>
          typeof finding === "string" && finding.trim().length > 0 && finding.length <= 2000
        )
      ) {
        supportedCommand = {
          type: "decide",
          outcome: command.outcome as "approved" | "rejected" | "changes_requested",
          reason: command.reason as string | null,
          findings: command.findings as string[],
        };
      } else if (
        command.type === "revoke" &&
        exactKeys(command, ["type", "reason"]) &&
        typeof command.reason === "string" &&
        command.reason.trim().length > 0 &&
        command.reason.length <= 2000
      ) {
        supportedCommand = { type: "revoke", reason: command.reason };
      } else {
        return json({
          error: {
            code: "VALIDATION_ERROR",
            message: "Only Founder decision (approved/rejected/changes_requested) and revocation commands are exposed to the browser.",
          },
        }, 400);
      }

      try {
        const context = await dependencies.contextProvider.load();
        const result = await dependencies.approvals.decide(
          context,
          body.approvalId as string,
          body.expectedVersion as number,
          supportedCommand,
        );
        if (!result) return json({ error: { code: "NOT_FOUND", message: "Approval request was not found." } }, 404);
        if (!result.ok) {
          const status = result.code === "version_conflict" ? 409 : 400;
          return json({ error: { code: result.code.toUpperCase(), message: result.message } }, status);
        }
        return json({ approval: result.approval, event: result.event });
      } catch (error) {
        if (error instanceof FounderApprovalForbiddenError) return json({ error: { code: "FORBIDDEN", message: error.message } }, 403);
        if (error instanceof TypeError) return json({ error: { code: "VALIDATION_ERROR", message: error.message } }, 400);
        return json({
          error: {
            code: "FOUNDER_APPROVALS_UNAVAILABLE",
            message: "The Founder approval decision could not be stored.",
          },
        }, 503);
      }
    },
  };
}
