import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import type { OrganizationContext } from "../../application/identity/organization-context.ts";
import {
  resolveCredentialOrganizationContext,
  type OrganizationContextDependencies,
  type AuthenticationCredential,
} from "../../application/identity/organization-context-service.ts";

declare module "fastify" {
  interface FastifyRequest {
    organizationContext: OrganizationContext | null;
  }
}

export function readBearerCredential(
  authorization: string | string[] | undefined,
): AuthenticationCredential | null {
  if (typeof authorization !== "string") return null;
  const parts = authorization.trim().split(/\s+/);
  if (
    parts.length !== 2 ||
    parts[0].toLowerCase() !== "bearer" ||
    parts[1].length === 0
  ) {
    return null;
  }
  return { mechanism: "bearer", value: parts[1] };
}

/**
 * Decorates Fastify requests and returns a route-level preHandler.
 *
 * Attach the returned handler only to routes that require an authenticated
 * organization context. The organization header is an untrusted selector;
 * membership is resolved independently from the authoritative store.
 */
export function createOrganizationContextGuard(
  app: FastifyInstance,
  dependencies: OrganizationContextDependencies,
): (request: FastifyRequest, reply: FastifyReply) => Promise<void> {
  app.decorateRequest("organizationContext", null);

  return async (request, reply): Promise<void> => {
    request.organizationContext = null;
    reply.header("cache-control", "no-store");

    const requestedOrganizationId = request.headers["x-organization-id"];
    if (
      typeof requestedOrganizationId !== "string" ||
      requestedOrganizationId.trim().length === 0
    ) {
      reply.code(400).send({
        error: {
          code: "ORGANIZATION_REQUIRED",
          message: "A valid organization selector is required.",
          requestId: request.id,
        },
      });
      return;
    }

    const credential = readBearerCredential(request.headers.authorization);
    try {
      const result = await resolveCredentialOrganizationContext(
        credential,
        requestedOrganizationId,
        dependencies,
      );

      if (!result.ok) {
        const statusCode =
          result.code === "invalid_organization"
            ? 400
            : result.code === "principal_inactive" ||
                result.code === "membership_missing"
              ? 403
              : result.code === "membership_ambiguous"
                ? 500
                : 401;
        const code =
          result.code === "membership_ambiguous"
            ? "IDENTITY_DATA_INTEGRITY_ERROR"
            : result.code === "membership_missing" ||
                result.code === "principal_inactive"
              ? "FORBIDDEN"
              : result.code === "invalid_organization"
                ? "INVALID_ORGANIZATION"
                : "AUTHENTICATION_REQUIRED";

        reply.code(statusCode).send({
          error: {
            code,
            message:
              statusCode === 500
                ? "Organization identity could not be resolved."
                : statusCode === 403
                  ? "The principal is not authorized for this organization."
                  : statusCode === 400
                    ? "A valid organization selector is required."
                    : "A valid authentication credential is required.",
            requestId: request.id,
          },
        });
        return;
      }

      request.organizationContext = result.context;
    } catch {
      reply.code(503).send({
        error: {
          code: "IDENTITY_LOOKUP_UNAVAILABLE",
          message: "Organization identity is temporarily unavailable.",
          requestId: request.id,
        },
      });
    }
  };
}
