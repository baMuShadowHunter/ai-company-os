export type ControlPlanePrincipalKind = "human" | "agent" | "service" | "runtime_worker";
export type ControlPlanePrincipalStatus = "active" | "suspended" | "revoked" | "archived";

export interface ControlPlanePrincipal {
  readonly id: string;
  readonly organizationId: string;
  readonly kind: ControlPlanePrincipalKind;
  readonly status: ControlPlanePrincipalStatus;
}

export interface ControlPlaneMembership {
  readonly principalId: string;
  readonly organizationId: string;
  readonly status: "active" | "suspended" | "revoked";
  readonly validFrom: string;
  readonly validUntil: string | null;
  readonly revokedAt: string | null;
}

export interface ControlPlaneGrant {
  readonly id: string;
  readonly organizationId: string;
  readonly principalId: string;
  readonly permission: string;
  readonly resourceType: string;
  readonly resourceId: string;
  readonly environment: string;
  readonly validFrom: string;
  readonly validUntil: string | null;
  readonly revokedAt: string | null;
}

export interface ControlPlaneAction {
  readonly organizationId: string;
  readonly permission: string;
  readonly resourceType: string;
  readonly resourceId: string;
  readonly environment: string;
}

export type ControlPlaneAuthorizationReason =
  | "authorized"
  | "invalid_context"
  | "principal_inactive"
  | "principal_kind_not_supported"
  | "membership_inactive"
  | "grant_missing";

export interface ControlPlaneAuthorizationDecision {
  readonly decision: "allow" | "deny";
  readonly reason: ControlPlaneAuthorizationReason;
  readonly principalId: string;
  readonly organizationId: string;
  readonly permission: string;
  readonly resourceType: string;
  readonly resourceId: string;
  readonly environment: string;
  readonly matchedGrantId: string | null;
  readonly evaluatedAt: string;
}

function nonBlank(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function validTime(value: unknown): value is string {
  return nonBlank(value) && Number.isFinite(Date.parse(value));
}

function activeWindow(
  validFrom: string,
  validUntil: string | null,
  revokedAt: string | null,
  now: string,
): boolean {
  if (!validTime(validFrom) || !validTime(now)) return false;
  if (validUntil !== null && !validTime(validUntil)) return false;
  if (revokedAt !== null && !validTime(revokedAt)) return false;
  const instant = Date.parse(now);
  return Date.parse(validFrom) <= instant &&
    (validUntil === null || instant < Date.parse(validUntil)) &&
    revokedAt === null;
}

/**
 * Evaluates one direct, exact-scope control-plane grant.
 *
 * This pure policy function is deliberately deny-by-default. It does not load
 * identity/grant records, authorize approvals, evaluate delegation, or persist
 * audit events. Callers must supply snapshots from trusted server-side sources.
 * Runtime workers use the separate attempt-fenced worker authorization path.
 */
export function evaluateControlPlaneAction(input: {
  readonly principal: ControlPlanePrincipal;
  readonly membership: ControlPlaneMembership | null;
  readonly grants: readonly ControlPlaneGrant[];
  readonly action: ControlPlaneAction;
  readonly evaluatedAt: string;
}): ControlPlaneAuthorizationDecision {
  const { principal, membership, grants, action, evaluatedAt } = input ?? {};
  const valid =
    !!principal && !!action && Array.isArray(grants) &&
    nonBlank(principal.id) && nonBlank(principal.organizationId) &&
    nonBlank(action.organizationId) && nonBlank(action.permission) &&
    nonBlank(action.resourceType) && nonBlank(action.resourceId) &&
    nonBlank(action.environment) && validTime(evaluatedAt);

  const base = {
    principalId: principal?.id ?? "",
    organizationId: action?.organizationId ?? "",
    permission: action?.permission ?? "",
    resourceType: action?.resourceType ?? "",
    resourceId: action?.resourceId ?? "",
    environment: action?.environment ?? "",
    evaluatedAt: validTime(evaluatedAt) ? evaluatedAt : "",
  };

  const deny = (reason: Exclude<ControlPlaneAuthorizationReason, "authorized">): ControlPlaneAuthorizationDecision => ({
    ...base, decision: "deny", reason, matchedGrantId: null,
  });

  if (!valid) return deny("invalid_context");
  if (principal.organizationId !== action.organizationId) return deny("invalid_context");
  if (principal.status !== "active") return deny("principal_inactive");
  if (principal.kind === "runtime_worker") return deny("principal_kind_not_supported");
  if (!membership ||
      membership.principalId !== principal.id ||
      membership.organizationId !== action.organizationId ||
      membership.status !== "active" ||
      !activeWindow(membership.validFrom, membership.validUntil, membership.revokedAt, evaluatedAt)) {
    return deny("membership_inactive");
  }

  const matching = grants.filter((grant) =>
    grant.id.trim().length > 0 &&
    grant.organizationId === action.organizationId &&
    grant.principalId === principal.id &&
    grant.permission === action.permission &&
    grant.resourceType === action.resourceType &&
    grant.resourceId === action.resourceId &&
    grant.environment === action.environment &&
    activeWindow(grant.validFrom, grant.validUntil, grant.revokedAt, evaluatedAt),
  );

  if (matching.length !== 1) return deny("grant_missing");
  return { ...base, decision: "allow", reason: "authorized", matchedGrantId: matching[0].id };
}
