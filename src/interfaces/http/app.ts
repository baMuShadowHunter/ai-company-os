import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { basename, extname, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import Fastify, { type FastifyInstance } from "fastify";
import type { OrganizationContextDependencies } from "../../application/identity/organization-context-service.ts";
import type { WorkforceHiringService, AssessWorkforceGapCommand } from "../../application/workforce/workforce-hiring-service.ts";
import type { ManagerPlanningService } from "../../application/planning/manager-planning-service.ts";
import type { WorkforceRequisitionCommand } from "../../domain/workforce-requisition.ts";
import type { ProjectService } from "../../application/projects/project-service.ts";
import type { TaskService } from "../../application/tasks/task-service.ts";
import type { TaskCommand } from "../../domain/task.ts";
import type { ApprovalCommand } from "../../domain/approval.ts";
import type { ApprovalPayloadSnapshot, ApprovalService } from "../../application/approvals/approval-service.ts";
import type { TaskReadinessApprovalService } from "../../application/approvals/task-readiness-approval-service.ts";
import { ApprovalForbiddenError, ApprovalHumanDecisionRequiredError } from "../../application/approvals/approval-service.ts";
import { ApprovalTaskReadinessForbiddenError, ApprovalTaskReadinessUnavailableError, ApprovalVersionConflictError } from "../../infrastructure/postgres/postgres-approval-repository.ts";
import { TaskReadinessApprovalConflictError } from "../../infrastructure/postgres/task-repository.ts";
import type { WorkspaceImportReconciliationService } from "../../application/workspace-import-reconciliation-service.ts";
import type { WorkspaceImportApprovalService, SubmitWorkspaceImportApprovalCommand } from "../../application/imports/workspace-import-approval-service.ts";
import type { WorkspaceImportExecutionService } from "../../application/imports/workspace-import-execution-service.ts";
import { WorkspaceImportExecutionForbiddenError } from "../../application/imports/workspace-import-execution-service.ts";
import {
  WorkspaceImportExecutionNotFoundError,
  WorkspaceImportExecutionNotAuthorizedError,
  WorkspaceImportExecutionVersionConflictError,
  WorkspaceImportExecutionConflictError,
  WorkspaceImportExecutionIntegrityError,
  WorkspaceImportExecutionOutcomeUnknownError,
} from "../../infrastructure/postgres/workspace-import-execution-repository.ts";
import { ImportReconciliationForbiddenError } from "../../application/workspace-import-reconciliation-service.ts";
import { createOrganizationContextGuard, readBearerCredential } from "./organization-context-guard.ts";
import { resolveCredentialPrincipal } from "../../application/identity/organization-context-service.ts";

export interface ApiDependencies {
  readonly checkReadiness: () => Promise<boolean>;
  readonly supabaseClientConfig?: { readonly url: string; readonly publishableKey: string };
  readonly organizationContext?: OrganizationContextDependencies;
  readonly workforceHiring?: WorkforceHiringService;
  readonly managerPlanning?: ManagerPlanningService;
  readonly geminiConfigured?: boolean;
  readonly projects?: ProjectService;
  readonly tasks?: TaskService;
  readonly approvals?: ApprovalService;
  readonly taskReadinessApproval?: TaskReadinessApprovalService;
  readonly taskReadinessApprovalAvailable?: boolean;
  readonly importReconciliation?: WorkspaceImportReconciliationService;
  readonly workspaceImportApproval?: WorkspaceImportApprovalService;
  readonly workspaceImportExecution?: WorkspaceImportExecutionService;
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
const taskReadinessApprovalBodySchema = { type: "object", additionalProperties: false, required: ["expectedTaskVersion"], properties: { expectedTaskVersion: { type: "integer", minimum: 0 } } } as const;
const managerPlanTaskConversionBodySchema = {
  type: "object", additionalProperties: false,
  required: ["expectedVersion"],
  properties: { expectedVersion: { type: "integer", minimum: 0 } },
} as const;
const managerPlanDecisionBodySchema = {
  type: "object", additionalProperties: false,
  required: ["expectedVersion", "outcome", "reason"],
  properties: {
    expectedVersion: { type: "integer", minimum: 0 },
    outcome: { type: "string", enum: ["approved", "rejected", "changes_requested"] },
    reason: { type: "string", minLength: 1, maxLength: 4000 },
    findings: { type: "array", maxItems: 30, items: { type: "string", minLength: 1, maxLength: 1000 } },
  },
} as const;
const managerPlanBodySchema = {
  type: "object", additionalProperties: false, required: ["goal"],
  properties: {
    goal: { type: "string", minLength: 1, maxLength: 4000 },
    constraints: { type: "string", maxLength: 8000 },
  },
} as const;
const projectParamsSchema = {
  type: "object", additionalProperties: false, required: ["projectId"],
  properties: { projectId: { type: "string", format: "uuid" } },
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
function managerPlanningFailureStatus(code: string): number {
  if (code === "forbidden") return 403;
  if (code === "project_not_found") return 404;
  if (code === "planning_model_unavailable" || code === "planning_context_unavailable") return 503;
  if (code === "manager_profile_unavailable") return 409;
  if (code === "invalid_input") return 400;
  return 422;
}
function managerPlanDecisionFailureStatus(code: string): number {
  if (code === "forbidden") return 403;
  if (code === "not_found") return 404;
  if (code === "version_conflict" || code === "invalid_transition") return 409;
  if (code === "invalid_input") return 400;
  if (code === "planning_context_unavailable") return 503;
  return 422;
}
export function buildApiApp(dependencies: ApiDependencies): FastifyInstance {
  if (!dependencies || typeof dependencies.checkReadiness !== "function") throw new TypeError("A readiness dependency is required.");
  const app = Fastify({ logger: false, requestIdHeader: false, genReqId: () => randomUUID() });
  app.setErrorHandler((error, request, reply) => {
    const validationFailed = typeof error === "object" && error !== null && ("code" in error && (error as { readonly code?: unknown }).code === "FST_ERR_VALIDATION" || "validation" in error && (error as { readonly validation?: unknown }).validation !== undefined);
    const statusCode = validationFailed ? 400 : 500;
    return reply.code(statusCode).send({ error: { code: validationFailed ? "VALIDATION_ERROR" : "INTERNAL_ERROR", message: validationFailed ? "Request validation failed." : "An unexpected error occurred.", requestId: request.id } });
  });
  app.setNotFoundHandler((request, reply) => reply.code(404).send({ error: { code: "NOT_FOUND", message: "The requested resource was not found.", requestId: request.id } }));
  app.get("/", async (_request, reply) => { const html = await readFile(new URL("../../../public/index.html", import.meta.url), "utf8"); return reply.type("text/html; charset=utf-8").send(html); });
  const frontendDist = resolve(fileURLToPath(new URL("../../../dist", import.meta.url)));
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
  app.get("/api/v1/client-config", async (_request, reply) => {
    reply.header("cache-control", "no-store");
    const availability = {
      workspaceImportExecutionConfigured: !!dependencies.workspaceImportExecution,
      geminiConfigured: dependencies.geminiConfigured === true,
      managerPlanningAvailable: !!dependencies.managerPlanning,
      taskReadinessApprovalAvailable: dependencies.taskReadinessApprovalAvailable === true,
    };
    if (!dependencies.supabaseClientConfig) {
      return { authConfigured: false as const, ...availability };
    }
    return {
      authConfigured: true as const,
      supabaseUrl: dependencies.supabaseClientConfig.url,
      supabasePublishableKey: dependencies.supabaseClientConfig.publishableKey,
      ...availability,
    };
  });
  app.get("/health/live", { schema: { response: { 200: healthResponseSchema } } }, async () => ({ status: "ok" as const }));
  app.get("/health/ready", { schema: { response: { 200: healthResponseSchema, 503: healthResponseSchema } } }, async (_request, reply) => {
    try { const ready = await dependencies.checkReadiness(); if (!ready) return reply.code(503).send({ status: "not_ready" as const }); return { status: "ready" as const }; }
    catch { return reply.code(503).send({ status: "not_ready" as const }); }
  });
  if (dependencies.organizationContext) {
    const identityGuard = createOrganizationContextGuard(app, dependencies.organizationContext);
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
    if (dependencies.workspaceImportApproval) {
      const importRecord = {
        type: "object",
        additionalProperties: true,
        required: ["id"],
        properties: { id: { type: "string", minLength: 1, maxLength: 200 } },
      } as const;
      const importBodySchema = {
        type: "object",
        additionalProperties: false,
        required: ["sourceWorkspace", "principalMappings", "decisions"],
        properties: {
          sourceWorkspace: {
            type: "object",
            additionalProperties: false,
            required: ["workspaceId", "projects", "tasks", "people"],
            properties: {
              workspaceId: { type: "string", minLength: 1, maxLength: 200 },
              projects: { type: "array", maxItems: 5000, items: {
                ...importRecord,
                required: ["id", "key", "name"],
                properties: {
                  ...importRecord.properties,
                  key: { type: "string", minLength: 1, maxLength: 200 },
                  name: { type: "string", minLength: 1, maxLength: 500 },
                  status: { type: "string", maxLength: 80 },
                },
              } },
              tasks: { type: "array", maxItems: 10000, items: {
                ...importRecord,
                required: ["id", "projectId", "title"],
                properties: {
                  ...importRecord.properties,
                  projectId: { type: "string", minLength: 1, maxLength: 200 },
                  title: { type: "string", minLength: 1, maxLength: 500 },
                },
              } },
              people: { type: "array", maxItems: 5000, items: {
                type: "object", additionalProperties: false, required: ["id", "name"],
                properties: { id: { type: "string", minLength: 1, maxLength: 200 }, name: { type: "string", minLength: 1, maxLength: 500 } },
              } },
              decisions: { type: "array", maxItems: 5000, items: {} },
              plans: { type: "array", maxItems: 5000, items: {} },
            },
          },
          principalMappings: { type: "array", maxItems: 5000, items: {
            type: "object", additionalProperties: false, required: ["localPersonId", "principalId"],
            properties: {
              localPersonId: { type: "string", minLength: 1, maxLength: 200 },
              principalId: { type: "string", format: "uuid" },
            },
          } },
          decisions: { type: "array", minItems: 1, maxItems: 15000, items: {
            type: "object", additionalProperties: false,
            required: ["sourceRecordKind", "sourceRecordId", "sourceFingerprint", "action", "targetRecordId", "expectedTargetVersion", "statusDecision"],
            properties: {
              sourceRecordKind: { type: "string", enum: ["project", "task"] },
              sourceRecordId: { type: "string", minLength: 1, maxLength: 200 },
              sourceFingerprint: { type: "string", minLength: 1, maxLength: 200 },
              action: { type: "string", enum: ["create", "reuse", "skip"] },
              targetRecordId: { type: "string", nullable: true, minLength: 1, maxLength: 200 },
              expectedTargetVersion: { type: "integer", nullable: true, minimum: 0 },
              statusDecision: { type: "string", nullable: true, maxLength: 80 },
            },
          } },
        },
      } as const;
      app.post<{ Body: SubmitWorkspaceImportApprovalCommand }>("/api/v1/workspace-imports/approval-requests", {
        preHandler: identityGuard,
        schema: { body: importBodySchema },
      }, async (request, reply) => {
        const context = request.organizationContext;
        if (!context) return reply.code(401).send({ error: { code: "AUTHENTICATION_REQUIRED", message: "Authenticated organization context is required.", requestId: request.id } });
        try {
          const result = await dependencies.workspaceImportApproval!.submit(context, request.body);
          if (!result.ok) {
            const status = result.code === "forbidden" ? 403 :
              result.code === "policy_unavailable" || result.code === "approval_submission_failed" ? 503 : 422;
            return reply.code(status).send({ error: { code: result.code.toUpperCase(), message: result.message, requestId: request.id }, ...(result.preview ? { preview: result.preview } : {}) });
          }
          return reply.code(201).send({
            approval: result.approval,
            preview: result.preview,
            payloadHash: result.payloadHash,
            previewHash: result.previewHash,
          });
        } catch (error) {
          if (error instanceof ApprovalForbiddenError) return reply.code(403).send({ error: { code: "FORBIDDEN", message: error.message, requestId: request.id } });
          if (error instanceof TypeError) return reply.code(400).send({ error: { code: "INVALID_WORKSPACE_IMPORT", message: error.message, requestId: request.id } });
          throw error;
        }
      });
    }

    if (dependencies.workspaceImportExecution) {
      app.post<{ Params: { approvalRequestId: string }; Body: { expectedVersion: number } }>(
        "/api/v1/workspace-imports/approval-requests/:approvalRequestId/execute",
        {
          preValidation: async (request, reply) => {
            const body = request.body;
            if (body && typeof body === "object" && !Array.isArray(body)) {
              const extraKeys = Object.keys(body).filter((key) => key !== "expectedVersion");
              if (extraKeys.length > 0) {
                return reply.code(400).send({ error: { code: "INVALID_IMPORT_EXECUTION", message: "Only expectedVersion is accepted; executor identity is server-configured.", requestId: request.id } });
              }
            }
          },
          preHandler: identityGuard,
          schema: {
            params: {
              type: "object", additionalProperties: false, required: ["approvalRequestId"],
              properties: { approvalRequestId: { type: "string", format: "uuid" } },
            },
            body: {
              type: "object", additionalProperties: false, required: ["expectedVersion"],
              properties: { expectedVersion: { type: "integer", minimum: 0 } },
            },
          },
        },
        async (request, reply) => {
          const context = request.organizationContext;
          if (!context) return reply.code(401).send({ error: { code: "AUTHENTICATION_REQUIRED", message: "Authenticated organization context is required.", requestId: request.id } });
          try {
            const execution = await dependencies.workspaceImportExecution!.execute(context, {
              approvalRequestId: request.params.approvalRequestId,
              expectedApprovalVersion: request.body.expectedVersion,
            });
            return reply.code(execution.status === "executed" ? 201 : 200).send({ execution });
          } catch (error) {
            if (error instanceof WorkspaceImportExecutionForbiddenError) {
              return reply.code(403).send({ error: { code: "FORBIDDEN", message: "This principal is not authorized to execute workspace imports.", requestId: request.id } });
            }
            if (error instanceof WorkspaceImportExecutionNotFoundError) {
              return reply.code(404).send({ error: { code: "APPROVAL_NOT_FOUND", message: "The approved workspace import was not found.", requestId: request.id } });
            }
            if (error instanceof WorkspaceImportExecutionVersionConflictError) {
              return reply.code(409).send({ error: { code: "VERSION_CONFLICT", message: error.message, requestId: request.id } });
            }
            if (error instanceof WorkspaceImportExecutionConflictError) {
              return reply.code(409).send({ error: { code: "IMPORT_CONFLICT", message: error.message, requestId: request.id } });
            }
            if (error instanceof WorkspaceImportExecutionIntegrityError) {
              return reply.code(409).send({ error: { code: "IMPORT_RECONCILIATION_REQUIRED", message: "The approval or ledger evidence is inconsistent. Do not retry until it has been reviewed.", requestId: request.id } });
            }
            if (error instanceof WorkspaceImportExecutionNotAuthorizedError) {
              return reply.code(503).send({ error: { code: "IMPORT_EXECUTOR_UNAVAILABLE", message: "The dedicated executor identity or exact approval grant is not active.", requestId: request.id } });
            }
            if (error instanceof WorkspaceImportExecutionOutcomeUnknownError) {
              return reply.code(503).send({ error: { code: "IMPORT_OUTCOME_UNKNOWN", message: "The database did not confirm the commit outcome. Do not retry until reconciliation completes.", requestId: request.id } });
            }
            if (error instanceof TypeError) {
              return reply.code(400).send({ error: { code: "INVALID_IMPORT_EXECUTION", message: error.message, requestId: request.id } });
            }
            throw error;
          }
        },
      );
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

    if (dependencies.managerPlanning) {
      app.post<{ Params: { projectId: string }; Body: { goal: string; constraints?: string } }>(
        "/api/v1/projects/:projectId/manager-plans",
        { preHandler: identityGuard, schema: { params: projectParamsSchema, body: managerPlanBodySchema } },
        async (request, reply) => {
          if (!dependencies.geminiConfigured) return reply.code(503).send({ error: { code: "MANAGER_PLANNING_MODEL_NOT_CONFIGURED", message: "Configure GEMINI_API_KEY and GEMINI_MODEL on the server before requesting an AI manager plan.", requestId: request.id } });
          const context = request.organizationContext;
          if (!context) return reply.code(401).send({ error: { code: "AUTHENTICATION_REQUIRED", message: "Authenticated organization context is required.", requestId: request.id } });
          const result = await dependencies.managerPlanning!.propose(context, {
            projectId: request.params.projectId,
            goal: request.body.goal,
            ...(request.body.constraints !== undefined ? { constraints: request.body.constraints } : {}),
          });
          if (!result.ok) return reply.code(managerPlanningFailureStatus(result.code)).send({ error: { code: result.code.toUpperCase(), message: result.message, issues: result.issues, requestId: request.id } });
          return reply.code(201).send(result);
        },
      );
      app.post<{ Params: { planId: string }; Body: { expectedVersion: number } }>(
        "/api/v1/manager-plans/:planId/draft-tasks",
        { preHandler: identityGuard, schema: {
          params: { type: "object", additionalProperties: false, required: ["planId"], properties: { planId: { type: "string", format: "uuid" } } },
          body: managerPlanTaskConversionBodySchema,
        } },
        async (request, reply) => {
          const context = request.organizationContext;
          if (!context) return reply.code(401).send({ error: { code: "AUTHENTICATION_REQUIRED", message: "Authenticated organization context is required.", requestId: request.id } });
          const result = await dependencies.managerPlanning!.createDraftTasks(context, request.params.planId, request.body.expectedVersion);
          if (!result.ok) return reply.code(managerPlanDecisionFailureStatus(result.code)).send({ error: { code: result.code.toUpperCase(), message: result.message, requestId: request.id } });
          return reply.code(result.conversion.alreadyCreated ? 200 : 201).send({ ok: true, conversion: result.conversion });
        },
      );
      app.patch<{ Params: { planId: string }; Body: { expectedVersion: number; outcome: "approved" | "rejected" | "changes_requested"; reason: string; findings?: string[] } }>(
        "/api/v1/manager-plans/:planId/decision",
        { preHandler: identityGuard, schema: {
          params: { type: "object", additionalProperties: false, required: ["planId"], properties: { planId: { type: "string", format: "uuid" } } },
          body: managerPlanDecisionBodySchema,
        } },
        async (request, reply) => {
          const context = request.organizationContext;
          if (!context) return reply.code(401).send({ error: { code: "AUTHENTICATION_REQUIRED", message: "Authenticated organization context is required.", requestId: request.id } });
          const result = await dependencies.managerPlanning!.decide(context, request.params.planId, {
            expectedVersion: request.body.expectedVersion,
            outcome: request.body.outcome,
            reason: request.body.reason,
            findings: request.body.findings ?? [],
          });
          if (!result.ok) return reply.code(managerPlanDecisionFailureStatus(result.code)).send({ error: { code: result.code.toUpperCase(), message: result.message, requestId: request.id } });
          return { ok: true, plan: result.plan };
        },
      );
      app.get<{ Params: { projectId: string } }>(
        "/api/v1/projects/:projectId/manager-plans",
        { preHandler: identityGuard, schema: { params: projectParamsSchema } },
        async (request, reply) => {
          const context = request.organizationContext;
          if (!context) return reply.code(401).send({ error: { code: "AUTHENTICATION_REQUIRED", message: "Authenticated organization context is required.", requestId: request.id } });
          const result = await dependencies.managerPlanning!.listForProject(context, request.params.projectId);
          if (!result.ok) return reply.code(managerPlanningFailureStatus(result.code)).send({ error: { code: result.code.toUpperCase(), message: result.message, requestId: request.id } });
          return { ok: true, items: result.items, profiles: result.profiles ?? [], canDecide: result.canDecide ?? false, canCreateDraftTasks: result.canCreateDraftTasks ?? false };
        },
      );
    }

    if (dependencies.taskReadinessApproval) {
      app.post<{ Params: { taskId: string }; Body: { expectedTaskVersion: number } }>("/api/v1/tasks/:taskId/readiness-approval", {
        preHandler: identityGuard,
        schema: {
          params: { type: "object", additionalProperties: false, required: ["taskId"], properties: { taskId: { type: "string", format: "uuid" } } },
          body: taskReadinessApprovalBodySchema,
        },
      }, async (request, reply) => {
        const context = request.organizationContext;
        if (!context) return reply.code(401).send({ error: { code: "AUTHENTICATION_REQUIRED", message: "Authenticated organization context is required.", requestId: request.id } });
        const result = await dependencies.taskReadinessApproval!.request(context, request.params.taskId, request.body.expectedTaskVersion);
        if (!result.ok) {
          const status = result.code === "forbidden" ? 403 : result.code === "not_found" ? 404 :
            result.code === "version_conflict" || result.code === "invalid_transition" ? 409 :
            result.code === "policy_unavailable" || result.code === "approval_submission_failed" ? 503 : 400;
          return reply.code(status).send({ error: { code: result.code.toUpperCase(), message: result.message, requestId: request.id } });
        }
        return reply.code(result.alreadyRequested ? 200 : 201).send(result);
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
          if (error instanceof ApprovalTaskReadinessForbiddenError) return reply.code(403).send({ error: { code: "FORBIDDEN", message: error.message, requestId: request.id } });
          if (error instanceof TaskReadinessApprovalConflictError) return reply.code(409).send({ error: { code: "TASK_READINESS_CONFLICT", message: error.message, requestId: request.id } });
          if (error instanceof ApprovalTaskReadinessUnavailableError) return reply.code(503).send({ error: { code: "TASK_READINESS_APPROVAL_UNAVAILABLE", message: error.message, requestId: request.id } });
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
          const status = result.code === "forbidden" ? 403 : result.code === "not_found" ? 404 : result.code === "version_conflict" ? 409 : result.code === "unsupported_transition" || result.code === "invalid_transition" || result.code === "invalid_input" ? 400 : result.code === "approval_required" || result.code === "approval_pending" ? 409 : 422;
          return reply.code(status).send({ error: { code: result.code.toUpperCase(), message: result.message, requestId: request.id } });
        }
        return result;
      });
    }
  } else {
    app.get("/api/v1/identity/organizations", async (request, reply) => reply.code(503).send({ error: { code: "IDENTITY_NOT_CONFIGURED", message: "Configure the Supabase runtime before using authenticated API routes.", requestId: request.id } }));
    app.get("/api/v1/identity/context", async (request, reply) => reply.code(503).send({ error: { code: "IDENTITY_NOT_CONFIGURED", message: "Configure the Supabase runtime before using authenticated API routes.", requestId: request.id } }));
  }
  return app;
}
