export type PrincipalKind =
  | "human"
  | "agent"
  | "service"
  | "runtime_worker";

export interface VerifiedPrincipal {
  readonly principalId: string;
  readonly kind: PrincipalKind;
  readonly status: "active" | "suspended" | "revoked" | "archived";
}

export interface VerifiedMembership {
  readonly principalId: string;
  readonly organizationId: string;
  readonly status: "active" | "suspended" | "revoked";
}

export interface VerifiedIdentity {
  /**
   * This value may only be created by a trusted authentication/worker
   * adapter after credential verification and server-side identity lookup.
   * Never construct it from browser headers, request bodies or model output.
   */
  readonly verification: "server_verified";
  readonly principal: VerifiedPrincipal;
  readonly memberships: readonly VerifiedMembership[];
}

export interface OrganizationContext {
  readonly principalId: string;
  readonly principalKind: PrincipalKind;
  readonly organizationId: string;
}

export type OrganizationContextError =
  | "identity_not_verified"
  | "principal_inactive"
  | "invalid_organization"
  | "membership_missing"
  | "membership_ambiguous";

export type OrganizationContextResult =
  | { readonly ok: true; readonly context: OrganizationContext }
  | { readonly ok: false; readonly code: OrganizationContextError };

/**
 * Resolves the requested tenant from a server-verified identity snapshot.
 * The requested organization ID is a selector only; active membership is
 * independently required. This helper does not authenticate credentials,
 * load data from a database, or replace resource-level authorization.
 */
export function resolveOrganizationContext(
  identity: VerifiedIdentity,
  requestedOrganizationId: string,
): OrganizationContextResult {
  if (
    !identity ||
    typeof identity !== "object" ||
    identity.verification !== "server_verified" ||
    !identity.principal ||
    typeof identity.principal !== "object" ||
    !Array.isArray(identity.memberships)
  ) {
    return { ok: false, code: "identity_not_verified" };
  }

  const { principal } = identity;
  if (
    !nonBlank(principal.principalId) ||
    !isPrincipalKind(principal.kind) ||
    principal.status !== "active"
  ) {
    return { ok: false, code: "principal_inactive" };
  }

  if (!nonBlank(requestedOrganizationId)) {
    return { ok: false, code: "invalid_organization" };
  }

  const matches = identity.memberships.filter(
    (membership) =>
      membership &&
      membership.principalId === principal.principalId &&
      membership.organizationId === requestedOrganizationId &&
      membership.status === "active",
  );

  if (matches.length === 0) {
    return { ok: false, code: "membership_missing" };
  }
  if (matches.length !== 1) {
    return { ok: false, code: "membership_ambiguous" };
  }

  return {
    ok: true,
    context: {
      principalId: principal.principalId,
      principalKind: principal.kind,
      organizationId: requestedOrganizationId,
    },
  };
}

function nonBlank(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function isPrincipalKind(value: unknown): value is PrincipalKind {
  return (
    value === "human" ||
    value === "agent" ||
    value === "service" ||
    value === "runtime_worker"
  );
}
