import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { basename, extname, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import Fastify, { type FastifyInstance, type FastifyRequest, type FastifyReply } from "fastify";
import type { OrganizationContextDependencies } from "../../application/identity/organization-context-service.ts";
import type { OrganizationContext } from "../../application/identity/organization-context.ts";
import type { WorkforceHiringService, AssessWorkforceGapCommand } from "../../application/workforce/workforce-hiring-service.ts";
import type { WorkforceRequisitionCommand } from "../../domain/workforce-requisition.ts";
import type { ProjectService } from "../../application/projects/project-service.ts";
import type { TaskService } from "../../application/tasks/task-service.ts";
import type { TaskCommand } from "../../domain/task.ts";
import type { ApprovalCommand } from "../../domain/approval.ts";
import type { ApprovalPayloadSnapshot, ApprovalService } from "../../application/approvals/approval-service.ts";
import { ApprovalForbiddenError, ApprovalHumanDecisionRequiredError } from "../../application/approvals/approval-service.ts";
import { ApprovalVersionConflictError } from "../../infrastructure/postgres/postgres-approval-repository.ts";
import type { WorkspaceImportReconciliationService } from "../../application/workspace-import-reconciliation-service.ts";
import type { PersonalPlannerService } from "../../application/personal-planner/personal-planner-service.ts";
import type { FounderPersonalPlannerService } from "../../application/personal-planner/founder-personal-planner-service.ts";
import type { FounderWorkspaceContextProviderPort } from "../../application/identity/founder-workspace-context-provider.ts";
import type { FounderWorkspaceDocumentService } from "../../application/workspace/founder-workspace-document-service.ts";
import type { FounderApprovalService } from "../../application/approvals/founder-approval-service.ts";
import type { FounderApprovalCommand, FounderApprovalState } from "../../domain/founder-approval.ts";
import { ImportReconciliationForbiddenError } from "../../application/workspace-import-reconciliation-service.ts";
import { createOrganizationContextGuard, readBearerCredential } from "./organization-context-guard.ts";
import { resolveCredentialPrincipal } from "../../application/identity/organization-context-service.ts";

export interface ApiDependencies {
  readonly checkReadiness: () => Promise<boolean>;
  readonly supabaseClientConfig?: { readonly url: string; readonly publishableKey: string };
  readonly organizationContext?: OrganizationContextDependencies;
  readonly founderContext?: OrganizationContext;
  readonly workforceHiring?: WorkforceHiringService;
  readonly geminiConfigured?: boolean;
  readonly projects?: ProjectService;
  readonly tasks?: TaskService;
  readonly approvals?: ApprovalService;
  readonly importReconciliation?: WorkspaceImportReconciliationService;
  readonly personalPlanner?: PersonalPlannerService;
  readonly founderWorkspaceContextProvider?: FounderWorkspaceContextProviderPort;
  readonly founderPersonalPlanner?: FounderPersonalPlannerService;
  readonly founderWorkspaceDocument?: FounderWorkspaceDocumentService;
  readonly founderApprovals?: FounderApprovalService;
}
const healthResponseSchema = { type: "object", additionalProperties: false, required: ["status"], properties: { status: { type: "string", enum: ["ok", "ready", "not_ready"] } } } as const;
const gapBodySchema = {
  type: "object", additionalProperties: false,
  required: ["taskTitle", "taskDescription", "departmentId", "businessReason", "requiredCapabilities"],
  properties: {
    sourceTaskId: { anyOf: [{ type: "string", format: "uuid" }, { type: "null" }] },
    taskTitle: { type: "string", minLength: 1, maxLength: 200 },
    taskDescription: { type: "string", maxLength: 20000 },
    departmentId: { type: "string", format: "uuid" },
    businessReason: { type: "string", minLength: 1, maxLength: 4000 },
    requiredCapabilities: { type: "array", minItems: 1, maxItems: 20, uniqueItems: true, items: { type: "string", minLength: 1, maxLength: 64, pattern: "^[a-z0-9]+(?:-[a-z0-9]+)*$" } },
    idempotencyKey: { type: "string", minLength: 1, maxLength: 160 },
  },
} as const;
const transitionBodySchema = {
  type: "object", additionalProperties: false, required: ["expectedVersion", "command"],
  properties: {
    expectedVersion: { type: "integer", minimum: 0 },
    command: { type: "object", additionalProperties: true },
  },
} as const;
function failureStatus(code: string): number {
  if (code === "forbidden") return 403;
  if (code === "not_found" || code === "department_not_found") return 404;
  if (code === "version_conflict") return 409;
  if (code === "model_unavailable") return 503;
  if (code === "invalid_input" || code === "invalid_model_output" || code === "invalid_transition" || code === "candidate_not_ready") return 400;
  return 422;
}
function hasSameFounderOrigin(request: FastifyRequest): boolean {
  const origin = request.headers.origin;
  const host = request.headers.host;
  if (typeof origin !== "string" || typeof host !== "string" || host.length === 0) return false;
  try {
    const parsed = new URL(origin);
    if (parsed.host.toLowerCase() !== host.toLowerCase()) return false;
    if (parsed.protocol === "https:") return true;
    return parsed.protocol === "http:" &&
      ["localhost", "127.0.0.1", "[::1]"].includes(parsed.hostname);
  } catch {
    return false;
  }
}

function createFounderDirectAccessGuard(
  app: FastifyInstance,
  context: OrganizationContext,
): (request: FastifyRequest, reply: FastifyReply) => Promise<void> {
  app.decorateRequest("organizationContext", null);
  app.addHook("onRequest", async (request, reply) => {
    request.organizationContext = context;
    reply.header("cache-control", "no-store");
    const unsafe = !["GET", "HEAD", "OPTIONS"].includes(request.method.toUpperCase());
    if (unsafe && !hasSameFounderOrigin(request)) {
      return reply.code(403).send({
        error: {
          code: "CROSS_ORIGIN_REQUEST_REJECTED",
          message: "This request did not originate from the private Company OS site.",
          requestId: request.id,
        },
      });
    }
  });
  return async (request, reply): Promise<void> => {
    if (!request.organizationContext) {
      reply.code(503).send({
        error: {
          code: "FOUNDER_CONTEXT_UNAVAILABLE",
          message: "The Founder workspace context is unavailable.",
          requestId: request.id,
        },
      });
    }
  };
}

export function buildApiApp(dependencies: ApiDependencies): FastifyInstance {
  if (!dependencies || typeof dependencies.checkReadiness !== "function") throw new TypeError("A readiness dependency is required.");
  if (dependencies.organizationContext && dependencies.founderContext) throw new TypeError("Configure either legacy organization identity or Founder direct access, not both.");
  const hasFounderWorkspaceServices = Boolean(dependencies.founderPersonalPlanner || dependencies.founderWorkspaceDocument || dependencies.founderApprovals);
  if (Boolean(dependencies.founderWorkspaceContextProvider) !== hasFounderWorkspaceServices) {
    throw new TypeError("The Founder workspace context provider must be configured with Founder workspace persistence services.");
  }
  if (dependencies.founderWorkspaceContextProvider && (!dependencies.founderPersonalPlanner || !dependencies.founderWorkspaceDocument)) {
    throw new TypeError("The Founder workspace context provider, workspace document and Planner services must be configured together.");
  }
  if (hasFounderWorkspaceServices && (
    dependencies.organizationContext || dependencies.founderContext || dependencies.personalPlanner ||
    dependencies.projects || dependencies.tasks || dependencies.approvals || dependencies.importReconciliation || dependencies.workforceHiring
  )) {
    throw new TypeError("The new Founder workspace API cannot be mixed with legacy organization/principal or membership-scoped services.");
  }
  const app = Fastify({
    bodyLimit: 4 * 1024 * 1024,
    logger: false,
    requestIdHeader: false,
    genReqId: () => randomUUID(),
    trustProxy: false,
  });
  app.setErrorHandler((error, request, reply) => {
    const validationFailed = typeof error === "object" && error !== null && ("code" in error && (error as { readonly code?: unknown }).code === "FST_ERR_VALIDATION" || "validation" in error && (error as { readonly validation?: unknown }).validation !== undefined);
    const statusCode = validationFailed ? 400 : 500;
    return reply.code(statusCode).send({ error: { code: validationFailed ? "VALIDATION_ERROR" : "INTERNAL_ERROR", message: validationFailed ? "Request validation failed." : "An unexpected error occurred.", requestId: request.id } });
  });
  app.setNotFoundHandler((request, reply) => reply.code(404).send({ error: { code: "NOT_FOUND", message: "The requested resource was not found.", requestId: request.id } }));
  const frontendDist = resolve(fileURLToPath(new URL("../../../dist", import.meta.url)));
  const identityGuard = dependencies.organizationContext
    ? createOrganizationContextGuard(app, dependencies.organizationContext)
    : dependencies.founderContext
      ? createFounderDirectAccessGuard(app, dependencies.founderContext)
      : undefined;
  app.get("/", async (_request, reply) => {
    if ((dependencies.founderContext || dependencies.founderWorkspaceContextProvider) && existsSync(frontendDist)) return reply.redirect("/app/");
    const html = await readFile(new URL("../../../public/index.html", import.meta.url), "utf8");
    return reply.type("text/html; charset=utf-8").send(html);
  });
  if (existsSync(frontendDist)) {
    app.get("/app", async (_request, reply) => reply.redirect("/app/"));
    app.get("/app/", async (_request, reply) => {
      const html = await readFile(resolve(frontendDist, "index.html"), "utf8");
      return reply.type("text/html; charset=utf-8").send(html);
    });
    app.get<{ Params: { assetName: string } }>("/app/assets/:assetName", async (request, reply) => {
      const assetName = request.params.assetName;
      if (!/^[A-Za-z0-9][A-Za-z0-9._-]{0,180}$/.test(assetName) || basename(assetName) !== assetName) {
        return reply.code(404).send({ error: { code: "NOT_FOUND", message: "The requested resource was not found.", requestId: request.id } });
      }
      const assetPath = resolve(frontendDist, "assets", assetName);
      const assetsRoot = resolve(frontendDist, "assets") + sep;
      if (!assetPath.startsWith(assetsRoot)) {
        return reply.code(404).send({ error: { code: "NOT_FOUND", message: "The requested resource was not found.", requestId: request.id } });
      }
      try {
        const contents = await readFile(assetPath);
        const contentType: Record<string, string> = {
          ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8",
          ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg",
          ".webp": "image/webp", ".ico": "image/x-icon", ".woff2": "font/woff2",
        };
        return reply.type(contentType[extname(assetName)] ?? "application/octet-stream").send(contents);
      } catch {
        return reply.code(404).send({ error: { code: "NOT_FOUND", message: "The requested resource was not found.", requestId: request.id } });
      }
    });
  }
  app.get("/workspace-storage.js", async (_request, reply) => { const source = await readFile(new URL("../../../public/workspace-storage.js", import.meta.url), "utf8"); return reply.type("text/javascript; charset=utf-8").send(source); });
  app.get("/personal-planner.js", async (_request, reply) => { const source = await readFile(new URL("../../../public/personal-planner.js", import.meta.url), "utf8"); return reply.type("text/javascript; charset=utf-8").send(source); });
  if (!dependencies.founderContext) app.get("/api/v1/client-config", async (_request, reply) => {
    reply.header("cache-control", "no-store");
    if (!dependencies.supabaseClientConfig) return { authConfigured: false as const };
    return { authConfigured: true as const, supabaseUrl: dependencies.supabaseClientConfig.url, supabasePublishableKey: dependencies.supabaseClientConfig.publishableKey };
  });
  app.get("/health/live", { schema: { response: { 200: healthResponseSchema } } }, async () => ({ status: "ok" as const }));
  app.get("/health/ready", { schema: { response: { 200: healthResponseSchema, 503: healthResponseSchema } } }, async (_request, reply) => {
    try { const ready = await dependencies.checkReadiness(); if (!ready) return reply.code(503).send({ status: "not_ready" as const }); return { status: "ready" as const }; }
    catch { return reply.code(503).send({ status: "not_ready" as const }); }
  });
  if (dependencies.organizationContext || dependencies.founderContext) {
    if (!identityGuard) throw new Error("An authenticated request context guard is required.");
    if (dependencies.organizationContext) {
    app.get("/api/v1/identity/organizations", async (request, reply) => {
      reply.header("cache-control", "no-store");
      const credential=readBearerCredential(request.headers.authorization);
      try{
        const verified=await resolveCredentialPrincipal(credential,dependencies.organizationContext!.authentication);
        if(!verified.ok){const forbidden=verified.code==="principal_inactive";return reply.code(forbidden?403:401).send({error:{code:forbidden?"FORBIDDEN":"AUTHENTICATION_REQUIRED",message:forbidden?"The principal is not active.":"A valid authentication credential is required.",requestId:request.id}});}
        return{organizations:await dependencies.organizationContext!.memberships.listForPrincipal(verified.principal.principalId)};
      }catch{return reply.code(503).send({error:{code:"IDENTITY_LOOKUP_UNAVAILABLE",message:"Organization identity is temporarily unavailable.",requestId:request.id}});}
    });
    app.get("/api/v1/identity/context", { preHandler: identityGuard }, async (request, reply) => {
      const context = request.organizationContext;
      if (!context) return reply.code(500).send({ error: { code: "IDENTITY_CONTEXT_MISSING", message: "Authenticated organization context was not established.", requestId: request.id } });
      return { principalId: context.principalId, principalKind: context.principalKind, organizationId: context.organizationId };
    });

    }

    if (dependencies.founderContext) {
      app.get("/api/v1/identity/context", { preHandler: identityGuard }, async (request, reply) => {
        const context = request.organizationContext;
        if (!context) {
          return reply.code(503).send({
            error: { code: "FOUNDER_CONTEXT_UNAVAILABLE", message: "The Founder workspace context is unavailable.", requestId: request.id },
          });
        }
        return {
          principalId: context.principalId,
          principalKind: context.principalKind,
          organizationId: context.organizationId,
        };
      });
    }

    if (dependencies.personalPlanner) {
      const plannerItemSchema = {
        type: "object",
        additionalProperties: false,
        required: ["id", "title", "kind", "date", "startTime", "endTime", "details", "status"],
        properties: {
          id: { type: "string", minLength: 1, maxLength: 120 },
          title: { type: "string", minLength: 1, maxLength: 180 },
          kind: { type: "string", enum: ["task", "event", "reminder", "note"] },
          priority: { type: "string", enum: ["urgent", "high", "medium", "low"], default: "medium" },
          date: { type: "string", pattern: "^$|^[0-9]{4}-[0-9]{2}-[0-9]{2}$" },
          startTime: { type: "string", pattern: "^$|^([01][0-9]|2[0-3]):[0-5][0-9]$" },
          endTime: { type: "string", pattern: "^$|^([01][0-9]|2[0-3]):[0-5][0-9]$" },
          details: { type: "string", maxLength: 12000 },
          status: { type: "string", enum: ["open", "done"] },
          createdAt: { type: "string", maxLength: 64 },
          updatedAt: { type: "string", maxLength: 64 },
        },
      } as const;

      app.get("/api/v1/personal-planner", { preHandler: identityGuard }, async (request, reply) => {
        const context = request.organizationContext;
        if (!context) return reply.code(401).send({ error: { code: "AUTHENTICATION_REQUIRED", message: "Authenticated organization context is required.", requestId: request.id } });
        const result = await dependencies.personalPlanner!.read(context);
        if (!result.ok) return reply.code(result.code === "forbidden" ? 403 : 400)
          .send({ error: { code: result.code.toUpperCase(), message: result.message, requestId: request.id } });
        return { document: result.document };
      });

      app.put<{ Body: { expectedVersion: number; items: unknown[] } }>("/api/v1/personal-planner", {
        preHandler: identityGuard,
        schema: {
          body: {
            type: "object",
            additionalProperties: false,
            required: ["expectedVersion", "items"],
            properties: {
              expectedVersion: { type: "integer", minimum: 0 },
              items: { type: "array", maxItems: 2000, items: plannerItemSchema },
            },
          },
        },
      }, async (request, reply) => {
        const context = request.organizationContext;
        if (!context) return reply.code(401).send({ error: { code: "AUTHENTICATION_REQUIRED", message: "Authenticated organization context is required.", requestId: request.id } });
        const result = await dependencies.personalPlanner!.replace(context, request.body.expectedVersion, request.body.items);
        if (!result.ok) {
          const status = result.code === "forbidden" ? 403 : result.code === "version_conflict" ? 409 : 400;
          return reply.code(status).send({
            error: { code: result.code.toUpperCase(), message: result.message, requestId: request.id },
            ...(result.currentVersion !== undefined ? { currentVersion: result.currentVersion } : {}),
          });
        }
        return { document: result.document };
      });
    }
    if (dependencies.importReconciliation) {
      app.post<{ Body: {
        sourceWorkspaceId: string; sourceRecordKind: "project" | "task"; sourceRecordId: string;
        idempotencyKey: string; mappingContractVersion: string; sourcePayload: unknown;
      } }>("/api/v1/workspace-imports/reconcile", {
        preHandler: identityGuard,
        schema: { body: {
          type: "object", additionalProperties: false,
          required: ["sourceWorkspaceId", "sourceRecordKind", "sourceRecordId", "idempotencyKey", "mappingContractVersion", "sourcePayload"],
          properties: {
            sourceWorkspaceId: { type: "string", minLength: 1, maxLength: 200 },
            sourceRecordKind: { type: "string", enum: ["project", "task"] },
            sourceRecordId: { type: "string", minLength: 1, maxLength: 200 },
            idempotencyKey: { type: "string", minLength: 1, maxLength: 200 },
            mappingContractVersion: { type: "string", minLength: 1, maxLength: 200 },
            sourcePayload: {},
          },
        } },
      }, async (request, reply) => {
        const context = request.organizationContext;
        if (!context) return reply.code(401).send({ error: { code: "AUTHENTICATION_REQUIRED", message: "Authenticated organization context is required.", requestId: request.id } });
        try {
          const result = await dependencies.importReconciliation!.reconcile(context, request.body);
          return { reconciliation: result };
        } catch (error) {
          if (error instanceof ImportReconciliationForbiddenError) return reply.code(403).send({ error: { code: "FORBIDDEN", message: error.message, requestId: request.id } });
          if (error instanceof TypeError) return reply.code(400).send({ error: { code: "INVALID_IMPORT_RECONCILIATION", message: error.message, requestId: request.id } });
          throw error;
        }
      });
    }
    if (dependencies.workforceHiring) {
      app.post<{ Body: AssessWorkforceGapCommand }>("/api/v1/workforce/gap-assessments", { preHandler: identityGuard, schema: { body: gapBodySchema } }, async (request, reply) => {
        if (!dependencies.geminiConfigured) return reply.code(503).send({ error: { code: "ROLE_DESIGN_MODEL_NOT_CONFIGURED", message: "Configure GEMINI_API_KEY and GEMINI_MODEL on the server before requesting AI role design.", requestId: request.id } });
        const context = request.organizationContext;
        if (!context) return reply.code(401).send({ error: { code: "AUTHENTICATION_REQUIRED", message: "Authenticated organization context is required.", requestId: request.id } });
        const result = await dependencies.workforceHiring!.assessGap(context, request.body);
        if (!result.ok) return reply.code(failureStatus(result.code)).send({ error: { code: result.code.toUpperCase(), message: result.message, requestId: request.id } });
        return reply.code(result.decision === "awaiting_ceo_review" ? 201 : 200).send(result);
      });
      app.patch<{ Params: { requisitionId: string }; Body: { expectedVersion: number; command: WorkforceRequisitionCommand } }>("/api/v1/workforce/requisitions/:requisitionId", { preHandler: identityGuard, schema: { params: { type: "object", additionalProperties: false, required: ["requisitionId"], properties: { requisitionId: { type: "string", format: "uuid" } } }, body: transitionBodySchema } }, async (request, reply) => {
        const context = request.organizationContext;
        if (!context) return reply.code(401).send({ error: { code: "AUTHENTICATION_REQUIRED", message: "Authenticated organization context is required.", requestId: request.id } });
        const result = await dependencies.workforceHiring!.transition(context, request.params.requisitionId, request.body.command, request.body.expectedVersion);
        if (!result.ok) return reply.code(failureStatus(result.code)).send({ error: { code: result.code.toUpperCase(), message: result.message, requestId: request.id } });
        return { ...result };
      });
    }

    if (dependencies.approvals) {
      app.get<{ Querystring: { limit?: number; offset?: number; state?: string } }>("/api/v1/approvals", {
        preHandler: identityGuard,
        schema: { querystring: { type: "object", additionalProperties: false, properties: {
          limit: { type: "integer", minimum: 1, maximum: 100, default: 50 },
          offset: { type: "integer", minimum: 0, maximum: 1000000, default: 0 },
          state: { type: "string", enum: ["draft", "requested", "approved", "rejected", "changes_requested", "expired", "revoked", "consumed"] },
        } } },
      }, async (request, reply) => {
        const context = request.organizationContext;
        if (!context) return reply.code(401).send({ error: { code: "AUTHENTICATION_REQUIRED", message: "Authenticated organization context is required.", requestId: request.id } });
        try {
          const result = await dependencies.approvals!.list(context, {
            limit: request.query.limit ?? 50, offset: request.query.offset ?? 0,
            ...(request.query.state ? { state: request.query.state as import("../../domain/approval.ts").ApprovalState } : {}),
          });
          return { page: result };
        } catch (error) {
          if (error instanceof ApprovalForbiddenError) return reply.code(403).send({ error: { code: "FORBIDDEN", message: error.message, requestId: request.id } });
          if (error instanceof TypeError) return reply.code(400).send({ error: { code: "INVALID_APPROVAL_QUERY", message: error.message, requestId: request.id } });
          throw error;
        }
      });

      app.get<{ Params: { approvalRequestId: string } }>("/api/v1/approvals/:approvalRequestId/events", {
        preHandler: identityGuard,
        schema: { params: { type: "object", additionalProperties: false, required: ["approvalRequestId"], properties: { approvalRequestId: { type: "string", format: "uuid" } } } },
      }, async (request, reply) => {
        const context = request.organizationContext;
        if (!context) return reply.code(401).send({ error: { code: "AUTHENTICATION_REQUIRED", message: "Authenticated organization context is required.", requestId: request.id } });
        try {
          const events = await dependencies.approvals!.events(context, request.params.approvalRequestId);
          if (events === null) return reply.code(404).send({ error: { code: "NOT_FOUND", message: "The approval request was not found.", requestId: request.id } });
          return { events };
        } catch (error) {
          if (error instanceof ApprovalForbiddenError) return reply.code(403).send({ error: { code: "FORBIDDEN", message: error.message, requestId: request.id } });
          if (error instanceof TypeError) return reply.code(400).send({ error: { code: "INVALID_APPROVAL_ID", message: error.message, requestId: request.id } });
          throw error;
        }
      });
      const approvalParams = { type: "object", additionalProperties: false, required: ["approvalRequestId"], properties: { approvalRequestId: { type: "string", format: "uuid" } } } as const;
      const approvalCommandSchema = {
        type: "object", additionalProperties: true, required: ["type"],
        properties: { type: { type: "string", enum: ["request", "decide", "revoke", "consume", "expire"] } },
      } as const;
      app.post("/api/v1/approvals", { preHandler: identityGuard }, async (request, reply) => {
        const context = request.organizationContext;
        if (!context) return reply.code(401).send({ error: { code: "AUTHENTICATION_REQUIRED", message: "Authenticated organization context is required.", requestId: request.id } });
        try {
          const approval = await dependencies.approvals!.createDraft(context);
          return reply.code(201).send({ approval });
        } catch (error) {
          if (error instanceof ApprovalForbiddenError) return reply.code(403).send({ error: { code: "FORBIDDEN", message: error.message, requestId: request.id } });
          throw error;
        }
      });
      app.patch<{ Params: { approvalRequestId: string }; Body: { expectedVersion: number; command: ApprovalCommand; snapshot?: ApprovalPayloadSnapshot } }>("/api/v1/approvals/:approvalRequestId", {
        preHandler: identityGuard,
        schema: {
          params: approvalParams,
          body: {
            type: "object", additionalProperties: false, required: ["expectedVersion", "command"],
            properties: {
              expectedVersion: { type: "integer", minimum: 0 },
              command: approvalCommandSchema,
              snapshot: {
                type: "object", additionalProperties: false,
                required: ["actionType", "target", "payloadHash", "previewHash", "payloadSnapshot"],
                properties: {
                  actionType: { type: "string", minLength: 1, maxLength: 120 },
                  target: { type: "object", additionalProperties: false, required: ["resourceType", "resourceId"], properties: { resourceType: { type: "string", minLength: 1, maxLength: 80 }, resourceId: { type: "string", minLength: 1, maxLength: 200 } } },
                  payloadHash: { type: "string", pattern: "^sha256:[a-f0-9]{64}$" },
                  previewHash: { anyOf: [{ type: "string", pattern: "^sha256:[a-f0-9]{64}$" }, { type: "null" }] },
                  payloadSnapshot: { type: "string", minLength: 2, maxLength: 2000000 },
                },
              },
            },
          },
        },
      }, async (request, reply) => {
        const context = request.organizationContext;
        if (!context) return reply.code(401).send({ error: { code: "AUTHENTICATION_REQUIRED", message: "Authenticated organization context is required.", requestId: request.id } });
        try {
          const result = await dependencies.approvals!.transition(context, request.params.approvalRequestId, request.body.expectedVersion, request.body.command, request.body.snapshot);
          if (result === null) return reply.code(404).send({ error: { code: "NOT_FOUND", message: "The approval request was not found.", requestId: request.id } });
          if (!result.ok) {
            const status = result.code === "version_conflict" ? 409 : result.code === "invalid_transition" || result.code === "invalid_context" ? 400 : 422;
            return reply.code(status).send({ error: { code: result.code.toUpperCase(), message: result.message, requestId: request.id } });
          }
          return { approval: result.approval, event: result.event };
        } catch (error) {
          if (error instanceof ApprovalForbiddenError || error instanceof ApprovalHumanDecisionRequiredError) return reply.code(403).send({ error: { code: error instanceof ApprovalHumanDecisionRequiredError ? "HUMAN_DECISION_REQUIRED" : "FORBIDDEN", message: error.message, requestId: request.id } });
          if (error instanceof ApprovalVersionConflictError) return reply.code(409).send({ error: { code: "VERSION_CONFLICT", message: error.message, requestId: request.id } });
          if (error instanceof TypeError) return reply.code(400).send({ error: { code: "INVALID_APPROVAL_INPUT", message: error.message, requestId: request.id } });
          throw error;
        }
      });
    }

    if (dependencies.projects) {
      app.post<{ Body: { key: string; name: string; ownerPrincipalId: string } }>("/api/v1/projects", {
        preHandler: identityGuard, schema: { body: {"type":"object","additionalProperties":false,"required":["key","name","ownerPrincipalId"],"properties":{"key":{"type":"string","minLength":1,"maxLength":48,"pattern":"^[a-z0-9]+(?:-[a-z0-9]+)*$"},"name":{"type":"string","minLength":1,"maxLength":120},"ownerPrincipalId":{"type":"string","format":"uuid"}}} },
      }, async (request, reply) => {
        const context = request.organizationContext;
        if (!context) return reply.code(401).send({ error: { code: "AUTHENTICATION_REQUIRED", message: "Authenticated organization context is required.", requestId: request.id } });
        const result = await dependencies.projects!.create(context, request.body);
        if (!result.ok) {
          const status = result.code === "forbidden" ? 403 : result.code === "conflict" ? 409 : result.code === "owner_not_active_member" ? 422 : 400;
          return reply.code(status).send({ error: { code: result.code.toUpperCase(), message: result.message, requestId: request.id } });
        }
        return reply.code(201).send(result);
      });
      app.get<{ Querystring: { limit?: number; offset?: number } }>("/api/v1/projects", {
        preHandler: identityGuard,
        schema: { querystring: { type: "object", additionalProperties: false, properties: { limit: { type: "integer", minimum: 1, maximum: 100, default: 50 }, offset: { type: "integer", minimum: 0, maximum: 1000000, default: 0 } } } },
      }, async (request, reply) => {
        const context = request.organizationContext;
        if (!context) return reply.code(401).send({ error: { code: "AUTHENTICATION_REQUIRED", message: "Authenticated organization context is required.", requestId: request.id } });
        const result = await dependencies.projects!.list(context, { limit: request.query.limit ?? 50, offset: request.query.offset ?? 0 });
        if (!result.ok) return reply.code(result.code === "forbidden" ? 403 : 400).send({ error: { code: result.code.toUpperCase(), message: result.message, requestId: request.id } });
        return result;
      });
      app.get<{ Params: { projectId: string } }>("/api/v1/projects/:projectId", {
        preHandler: identityGuard, schema: { params: { type: "object", additionalProperties: false, required: ["projectId"], properties: { projectId: { type: "string", format: "uuid" } } } },
      }, async (request, reply) => {
        const context = request.organizationContext;
        if (!context) return reply.code(401).send({ error: { code: "AUTHENTICATION_REQUIRED", message: "Authenticated organization context is required.", requestId: request.id } });
        const result = await dependencies.projects!.get(context, request.params.projectId);
        if (!result.ok) return reply.code(result.code === "forbidden" ? 403 : result.code === "not_found" ? 404 : 400)
          .send({ error: { code: result.code.toUpperCase(), message: result.message, requestId: request.id } });
        return result;
      });
    }
    if (dependencies.tasks) {
      app.post<{ Body: { projectId: string; title: string; description: string; accountableOwnerPrincipalId?: string | null; scope?: { resourceType: string; resourceId: string } | null; acceptanceCriteria?: { id: string; description: string }[] } }>("/api/v1/tasks", {
        preHandler: identityGuard, schema: { body: {"type":"object","additionalProperties":false,"required":["projectId","title","description"],"properties":{"projectId":{"type":"string","format":"uuid"},"title":{"type":"string","minLength":1,"maxLength":200},"description":{"type":"string","maxLength":20000},"accountableOwnerPrincipalId":{"anyOf":[{"type":"string","format":"uuid"},{"type":"null"}]},"scope":{"anyOf":[{"type":"object","additionalProperties":false,"required":["resourceType","resourceId"],"properties":{"resourceType":{"type":"string","minLength":1,"maxLength":80},"resourceId":{"type":"string","format":"uuid"}}},{"type":"null"}]},"acceptanceCriteria":{"type":"array","maxItems":30,"items":{"type":"object","additionalProperties":false,"required":["id","description"],"properties":{"id":{"type":"string","minLength":1,"maxLength":80},"description":{"type":"string","minLength":1,"maxLength":1000}}}}}} },
      }, async (request, reply) => {
        const context = request.organizationContext;
        if (!context) return reply.code(401).send({ error: { code: "AUTHENTICATION_REQUIRED", message: "Authenticated organization context is required.", requestId: request.id } });
        const result = await dependencies.tasks!.create(context, request.body);
        if (!result.ok) {
          const status = result.code === "forbidden" ? 403 : result.code === "project_not_found" ? 404 : result.code === "owner_not_active_member" ? 422 : 400;
          return reply.code(status).send({ error: { code: result.code.toUpperCase(), message: result.message, requestId: request.id } });
        }
        return reply.code(201).send(result);
      });
      app.get<{ Querystring: { limit?: number; offset?: number; projectId?: string } }>("/api/v1/tasks", {
        preHandler: identityGuard,
        schema: { querystring: { type: "object", additionalProperties: false, properties: { limit: { type: "integer", minimum: 1, maximum: 100, default: 50 }, offset: { type: "integer", minimum: 0, maximum: 1000000, default: 0 }, projectId: { type: "string", format: "uuid" } } } },
      }, async (request, reply) => {
        const context = request.organizationContext;
        if (!context) return reply.code(401).send({ error: { code: "AUTHENTICATION_REQUIRED", message: "Authenticated organization context is required.", requestId: request.id } });
        const result = await dependencies.tasks!.list(context, { limit: request.query.limit ?? 50, offset: request.query.offset ?? 0, ...(request.query.projectId ? { projectId: request.query.projectId } : {}) });
        if (!result.ok) return reply.code(result.code === "forbidden" ? 403 : 400).send({ error: { code: result.code.toUpperCase(), message: result.message, requestId: request.id } });
        return result;
      });
      app.get<{ Params: { taskId: string } }>("/api/v1/tasks/:taskId", {
        preHandler: identityGuard, schema: { params: { type: "object", additionalProperties: false, required: ["taskId"], properties: { taskId: { type: "string", format: "uuid" } } } },
      }, async (request, reply) => {
        const context = request.organizationContext;
        if (!context) return reply.code(401).send({ error: { code: "AUTHENTICATION_REQUIRED", message: "Authenticated organization context is required.", requestId: request.id } });
        const result = await dependencies.tasks!.get(context, request.params.taskId);
        if (!result.ok) return reply.code(result.code === "forbidden" ? 403 : result.code === "not_found" ? 404 : 400)
          .send({ error: { code: result.code.toUpperCase(), message: result.message, requestId: request.id } });
        return result;
      });
      app.patch<{ Params: { taskId: string }; Body: { expectedVersion: number; command: TaskCommand } }>("/api/v1/tasks/:taskId", {
        preHandler: identityGuard,
        schema: { params: { type: "object", additionalProperties: false, required: ["taskId"], properties: { taskId: { type: "string", format: "uuid" } } }, body: {"type":"object","additionalProperties":false,"required":["expectedVersion","command"],"properties":{"expectedVersion":{"type":"integer","minimum":0},"command":{"type":"object","additionalProperties":true}}} },
      }, async (request, reply) => {
        const context = request.organizationContext;
        if (!context) return reply.code(401).send({ error: { code: "AUTHENTICATION_REQUIRED", message: "Authenticated organization context is required.", requestId: request.id } });
        const result = await dependencies.tasks!.transition(context, request.params.taskId, request.body.command, request.body.expectedVersion);
        if (!result.ok) {
          const status = result.code === "forbidden" ? 403 : result.code === "not_found" ? 404 : result.code === "version_conflict" ? 409 : result.code === "unsupported_transition" || result.code === "invalid_transition" || result.code === "invalid_input" ? 400 : 422;
          return reply.code(status).send({ error: { code: result.code.toUpperCase(), message: result.message, requestId: request.id } });
        }
        return result;
      });
    }
  } else {
    app.get("/api/v1/identity/organizations", async (request, reply) => reply.code(503).send({ error: { code: "IDENTITY_NOT_CONFIGURED", message: "Configure the Supabase runtime before using authenticated API routes.", requestId: request.id } }));
    app.get("/api/v1/identity/context", async (request, reply) => reply.code(503).send({ error: { code: "IDENTITY_NOT_CONFIGURED", message: "Configure the Supabase runtime before using authenticated API routes.", requestId: request.id } }));
  }
  if (dependencies.founderWorkspaceContextProvider && dependencies.founderPersonalPlanner && dependencies.founderWorkspaceDocument) {
    const founderPrivateSiteGuard = async (request: FastifyRequest, reply: FastifyReply): Promise<void> => {
      reply.header("cache-control", "no-store");
      const unsafe = !["GET", "HEAD", "OPTIONS"].includes(request.method.toUpperCase());
      if (unsafe && !hasSameFounderOrigin(request)) {
        return reply.code(403).send({
          error: {
            code: "CROSS_ORIGIN_REQUEST_REJECTED",
            message: "This request did not originate from the private Company OS site.",
            requestId: request.id,
          },
        });
      }
    };

    app.get("/api/v1/workspace", { preHandler: founderPrivateSiteGuard }, async (request, reply) => {
      try {
        const context = await dependencies.founderWorkspaceContextProvider!.load();
        const result = await dependencies.founderWorkspaceDocument!.read(context);
        if (!result.ok) {
          return reply.code(result.code === "forbidden" ? 403 : 400).send({
            error: { code: result.code.toUpperCase(), message: result.message, requestId: request.id },
          });
        }
        return { document: result.document, version: result.document?.version ?? 0 };
      } catch {
        return reply.code(503).send({
          error: { code: "FOUNDER_WORKSPACE_UNAVAILABLE", message: "The private Founder workspace is temporarily unavailable.", requestId: request.id },
        });
      }
    });

    app.put<{ Body: { expectedVersion: number; state: unknown } }>("/api/v1/workspace", {
      preHandler: founderPrivateSiteGuard,
      schema: {
        body: {
          type: "object",
          additionalProperties: false,
          required: ["expectedVersion", "state"],
          properties: {
            expectedVersion: { type: "integer", minimum: 0 },
            state: { type: "object", additionalProperties: true },
          },
        },
      },
    }, async (request, reply) => {
      try {
        const context = await dependencies.founderWorkspaceContextProvider!.load();
        const result = await dependencies.founderWorkspaceDocument!.replace(context, request.body.expectedVersion, request.body.state);
        if (!result.ok) {
          const status = result.code === "forbidden" ? 403 : result.code === "version_conflict" ? 409 : 400;
          return reply.code(status).send({
            error: { code: result.code.toUpperCase(), message: result.message, requestId: request.id },
            ...(result.currentVersion !== undefined ? { currentVersion: result.currentVersion } : {}),
          });
        }
        return { document: result.document, version: result.document?.version ?? 0 };
      } catch {
        return reply.code(503).send({
          error: { code: "FOUNDER_WORKSPACE_UNAVAILABLE", message: "The private Founder workspace is temporarily unavailable.", requestId: request.id },
        });
      }
    });

    app.get("/api/v1/personal-planner", { preHandler: founderPrivateSiteGuard }, async (request, reply) => {
      try {
        const context = await dependencies.founderWorkspaceContextProvider!.load();
        const result = await dependencies.founderPersonalPlanner!.read(context);
        if (!result.ok) {
          return reply.code(result.code === "forbidden" ? 403 : 400).send({
            error: { code: result.code.toUpperCase(), message: result.message, requestId: request.id },
          });
        }
        return { document: result.document };
      } catch {
        return reply.code(503).send({
          error: { code: "FOUNDER_WORKSPACE_UNAVAILABLE", message: "The private Founder workspace is temporarily unavailable.", requestId: request.id },
        });
      }
    });

    app.put<{ Body: { expectedVersion: number; items: unknown[] } }>("/api/v1/personal-planner", {
      preHandler: founderPrivateSiteGuard,
      schema: {
        body: {
          type: "object",
          additionalProperties: false,
          required: ["expectedVersion", "items"],
          properties: {
            expectedVersion: { type: "integer", minimum: 0 },
            items: { type: "array", maxItems: 2000, items: { type: "object", additionalProperties: true } },
          },
        },
      },
    }, async (request, reply) => {
      try {
        const context = await dependencies.founderWorkspaceContextProvider!.load();
        const result = await dependencies.founderPersonalPlanner!.replace(context, request.body.expectedVersion, request.body.items);
        if (!result.ok) {
          const status = result.code === "forbidden" ? 403 : result.code === "version_conflict" ? 409 : 400;
          return reply.code(status).send({
            error: { code: result.code.toUpperCase(), message: result.message, requestId: request.id },
            ...(result.currentVersion !== undefined ? { currentVersion: result.currentVersion } : {}),
          });
        }
        return { document: result.document };
      } catch {
        return reply.code(503).send({
          error: { code: "FOUNDER_WORKSPACE_UNAVAILABLE", message: "The private Founder workspace is temporarily unavailable.", requestId: request.id },
        });
      }
    });

    if (dependencies.founderApprovals) {
      app.get<{ Querystring: { limit?: number; offset?: number; state?: string; approvalId?: string; events?: string } }>("/api/v1/approvals", {
        preHandler: founderPrivateSiteGuard,
        schema: {
          querystring: {
            type: "object",
            additionalProperties: false,
            properties: {
              limit: { type: "integer", minimum: 1, maximum: 100, default: 50 },
              offset: { type: "integer", minimum: 0, default: 0 },
              state: { type: "string", enum: ["draft","requested","approved","rejected","changes_requested","expired","revoked","consumed"] },
              approvalId: { type: "string", format: "uuid" },
              events: { type: "string", enum: ["1"] },
            },
          },
        },
      }, async (request, reply) => {
        try {
          const context = await dependencies.founderWorkspaceContextProvider!.load();
          if (request.query.events === "1") {
            if (!request.query.approvalId) return reply.code(400).send({ error: { code: "VALIDATION_ERROR", message: "approvalId is required to read approval history.", requestId: request.id } });
            const events = await dependencies.founderApprovals!.events(context, request.query.approvalId);
            if (!events) return reply.code(404).send({ error: { code: "NOT_FOUND", message: "Approval request was not found.", requestId: request.id } });
            return { events, actorId: context.actorId };
          }
          if (request.query.approvalId) return reply.code(400).send({ error: { code: "VALIDATION_ERROR", message: "events=1 is required when approvalId is supplied.", requestId: request.id } });
          const page = await dependencies.founderApprovals!.list(context, {
            limit: request.query.limit ?? 50,
            offset: request.query.offset ?? 0,
            ...(request.query.state ? { state: request.query.state as FounderApprovalState } : {}),
          });
          return { page, actorId: context.actorId };
        } catch (error) {
          return reply.code(error instanceof TypeError ? 400 : 503).send({
            error: {
              code: error instanceof TypeError ? "VALIDATION_ERROR" : "FOUNDER_APPROVALS_UNAVAILABLE",
              message: error instanceof TypeError
                ? error.message
                : "The private Founder approval inbox is temporarily unavailable.",
              requestId: request.id,
            },
          });
        }
      });

      app.post<{
        Body: {
          approvalId: string;
          expectedVersion: number;
          command: Extract<FounderApprovalCommand, { type: "decide" | "revoke" }>;
        };
      }>("/api/v1/approvals", {
        preHandler: founderPrivateSiteGuard,
        schema: {
          body: {
            type: "object", additionalProperties: false,
            required: ["approvalId", "expectedVersion", "command"],
            properties: {
              approvalId: { type: "string", format: "uuid" },
              expectedVersion: { type: "integer", minimum: 0 },
              command: {
                type: "object",
                additionalProperties: false,
                properties: {
                  type: { type: "string", enum: ["decide", "revoke"] },
                  outcome: { type: "string", enum: ["approved", "rejected", "changes_requested"] },
                  reason: { anyOf: [{ type: "string", maxLength: 2000 }, { type: "null" }] },
                  findings: { type: "array", maxItems: 50, items: { type: "string", minLength: 1, maxLength: 2000 } },
                },
                required: ["type"],
              },
            },
          },
        },
      }, async (request, reply) => {
        try {
          const context = await dependencies.founderWorkspaceContextProvider!.load();
          const result = await dependencies.founderApprovals!.decide(
            context,
            request.body.approvalId,
            request.body.expectedVersion,
            request.body.command,
          );
          if (!result) return reply.code(404).send({ error: { code: "NOT_FOUND", message: "Approval request was not found.", requestId: request.id } });
          if (!result.ok) {
            return reply.code(result.code === "version_conflict" ? 409 : 400).send({
              error: { code: result.code.toUpperCase(), message: result.message, requestId: request.id },
            });
          }
          return { approval: result.approval, event: result.event };
        } catch (error) {
          return reply.code(error instanceof TypeError ? 400 : 503).send({
            error: {
              code: error instanceof TypeError ? "VALIDATION_ERROR" : "FOUNDER_APPROVALS_UNAVAILABLE",
              message: error instanceof Error && error instanceof TypeError
                ? error.message
                : "The Founder approval decision could not be stored.",
              requestId: request.id,
            },
          });
        }
      });
    } else {
      app.get("/api/v1/approvals", { preHandler: founderPrivateSiteGuard }, async (_request, reply) => reply.code(503).send({
        error: { code: "FOUNDER_APPROVALS_NOT_CONFIGURED", message: "Founder actor-based approvals are not configured.", requestId: _request.id },
      }));
      app.post("/api/v1/approvals", { preHandler: founderPrivateSiteGuard }, async (_request, reply) => reply.code(503).send({
        error: { code: "FOUNDER_APPROVALS_NOT_CONFIGURED", message: "Founder actor-based approvals are not configured.", requestId: _request.id },
      }));
    }
  } else {
    const unavailable = (request: FastifyRequest, reply: FastifyReply) => reply.code(503).send({
      error: {
        code: "FOUNDER_DATABASE_NOT_CONFIGURED",
        message: "The private Founder database connection is not configured for this runtime.",
        requestId: request.id,
      },
    });
    if (!dependencies.founderWorkspaceDocument) {
      app.get("/api/v1/workspace", unavailable);
      app.put("/api/v1/workspace", unavailable);
    }
    if (!dependencies.founderPersonalPlanner && !dependencies.personalPlanner) {
      app.get("/api/v1/personal-planner", unavailable);
      app.put("/api/v1/personal-planner", unavailable);
    }
    if (!dependencies.approvals && !dependencies.founderApprovals) {
      app.get("/api/v1/approvals", unavailable);
      app.post("/api/v1/approvals", unavailable);
    }
  }

  return app;
}
