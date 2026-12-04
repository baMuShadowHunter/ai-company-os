import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import Fastify, { type FastifyInstance } from "fastify";
import type { OrganizationContextDependencies } from "../../application/identity/organization-context-service.ts";
import type { WorkforceHiringService, AssessWorkforceGapCommand } from "../../application/workforce/workforce-hiring-service.ts";
import type { WorkforceRequisitionCommand } from "../../domain/workforce-requisition.ts";
import { createOrganizationContextGuard } from "./organization-context-guard.ts";

export interface ApiDependencies {
  readonly checkReadiness: () => Promise<boolean>;
  readonly organizationContext?: OrganizationContextDependencies;
  readonly workforceHiring?: WorkforceHiringService;
  readonly geminiConfigured?: boolean;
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
export function buildApiApp(dependencies: ApiDependencies): FastifyInstance {
  if (!dependencies || typeof dependencies.checkReadiness !== "function") throw new TypeError("A readiness dependency is required.");
  const app = Fastify({ logger: false, requestIdHeader: false, genReqId: () => randomUUID() });
  app.setErrorHandler((error, request, reply) => {
    const validationFailed = typeof error === "object" && error !== null && "validation" in error && Array.isArray((error as { readonly validation?: unknown }).validation);
    const statusCode = validationFailed ? 400 : 500;
    return reply.code(statusCode).send({ error: { code: validationFailed ? "VALIDATION_ERROR" : "INTERNAL_ERROR", message: validationFailed ? "Request validation failed." : "An unexpected error occurred.", requestId: request.id } });
  });
  app.setNotFoundHandler((request, reply) => reply.code(404).send({ error: { code: "NOT_FOUND", message: "The requested resource was not found.", requestId: request.id } }));
  app.get("/", async (_request, reply) => { const html = await readFile(new URL("../../../public/index.html", import.meta.url), "utf8"); return reply.type("text/html; charset=utf-8").send(html); });
  app.get("/health/live", { schema: { response: { 200: healthResponseSchema } } }, async () => ({ status: "ok" as const }));
  app.get("/health/ready", { schema: { response: { 200: healthResponseSchema, 503: healthResponseSchema } } }, async (_request, reply) => {
    try { const ready = await dependencies.checkReadiness(); if (!ready) return reply.code(503).send({ status: "not_ready" as const }); return { status: "ready" as const }; }
    catch { return reply.code(503).send({ status: "not_ready" as const }); }
  });
  if (dependencies.organizationContext) {
    const identityGuard = createOrganizationContextGuard(app, dependencies.organizationContext);
    app.get("/api/v1/identity/context", { preHandler: identityGuard }, async (request, reply) => {
      const context = request.organizationContext;
      if (!context) return reply.code(500).send({ error: { code: "IDENTITY_CONTEXT_MISSING", message: "Authenticated organization context was not established.", requestId: request.id } });
      return { principalId: context.principalId, principalKind: context.principalKind, organizationId: context.organizationId };
    });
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
  } else {
    app.get("/api/v1/identity/context", async (request, reply) => reply.code(503).send({ error: { code: "IDENTITY_NOT_CONFIGURED", message: "Configure the Supabase runtime before using authenticated API routes.", requestId: request.id } }));
  }
  return app;
}
