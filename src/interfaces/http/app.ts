import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import Fastify, { type FastifyInstance } from "fastify";

export interface ApiDependencies {
  readonly checkReadiness: () => Promise<boolean>;
}

const healthResponseSchema = {
  type: "object",
  additionalProperties: false,
  required: ["status"],
  properties: {
    status: { type: "string", enum: ["ok", "ready", "not_ready"] },
  },
} as const;

export function buildApiApp(dependencies: ApiDependencies): FastifyInstance {
  if (!dependencies || typeof dependencies.checkReadiness !== "function") {
    throw new TypeError("A readiness dependency is required.");
  }

  const app = Fastify({
    logger: false,
    requestIdHeader: false,
    genReqId: () => randomUUID(),
  });

  app.setErrorHandler((error, request, reply) => {
    const validationFailed =
      typeof error === "object" &&
      error !== null &&
      "validation" in error &&
      Array.isArray((error as { readonly validation?: unknown }).validation);
    const statusCode = validationFailed ? 400 : 500;

    return reply.code(statusCode).send({
      error: {
        code: validationFailed ? "VALIDATION_ERROR" : "INTERNAL_ERROR",
        message: validationFailed
          ? "Request validation failed."
          : "An unexpected error occurred.",
        requestId: request.id,
      },
    });
  });

  app.setNotFoundHandler((request, reply) =>
    reply.code(404).send({
      error: {
        code: "NOT_FOUND",
        message: "The requested resource was not found.",
        requestId: request.id,
      },
    }),
  );

  app.get("/", async (_request, reply) => {
    const html = await readFile(new URL("../../../public/index.html", import.meta.url), "utf8");
    return reply.type("text/html; charset=utf-8").send(html);
  });

  app.get(
    "/health/live",
    { schema: { response: { 200: healthResponseSchema } } },
    async () => ({ status: "ok" as const }),
  );

  app.get(
    "/health/ready",
    {
      schema: {
        response: {
          200: healthResponseSchema,
          503: healthResponseSchema,
        },
      },
    },
    async (_request, reply) => {
      try {
        const ready = await dependencies.checkReadiness();
        if (!ready) return reply.code(503).send({ status: "not_ready" as const });
        return { status: "ready" as const };
      } catch {
        return reply.code(503).send({ status: "not_ready" as const });
      }
    },
  );

  return app;
}
