import {
  evaluateWorkerCredentialBinding,
  TOOL_BROKER_AUDIENCE,
  type WorkerAttemptSnapshot,
  type WorkerCredentialRecord,
  type WorkerInstance,
} from "./worker-instance.ts";

export type PrincipalKind = "human" | "agent" | "service";
export type PrincipalStatus = "active" | "suspended" | "revoked" | "archived";
export type MembershipStatus = "active" | "suspended" | "revoked";

export interface PrincipalSnapshot {
  readonly id: string;
  readonly organizationId: string;
  readonly kind: PrincipalKind;
  readonly status: PrincipalStatus;
}

export interface MembershipSnapshot {
  readonly principalId: string;
  readonly organizationId: string;
  readonly status: MembershipStatus;
  readonly validFrom: string;
  readonly validUntil: string | null;
  readonly revokedAt: string | null;
}

export interface ResourceGrantSnapshot {
  readonly id: string;
  readonly granteePrincipalId: string;
  readonly organizationId: string;
  readonly permission: string;
  readonly resourceType: string;
  readonly resourceId: string;
  readonly environment: string;
  readonly validFrom: string;
  readonly validUntil: string | null;
  readonly revokedAt: string | null;
  readonly canDelegate: boolean;
  readonly maxCost: number;
}

export interface DelegationSnapshot {
  readonly id: string;
  readonly parentDelegationId: string | null;
  readonly delegatorPrincipalId: string;
  readonly delegateePrincipalId: string;
  readonly organizationId: string;
  readonly permission: string;
  readonly resourceType: string;
  readonly resourceId: string;
  readonly environment: string;
  readonly validFrom: string;
  readonly validUntil: string;
  readonly revokedAt: string | null;
  readonly canSubdelegate: boolean;
  readonly maxCost: number;
}

export interface ManifestCapability {
  readonly permission: string;
  readonly resourceType: string;
  readonly resourceId: string;
  readonly environment: string;
}

export interface ApprovalDecisionSnapshot {
  readonly id: string;
  readonly organizationId: string;
  readonly requesterPrincipalId: string;
  readonly approverPrincipalId: string;
  readonly permission: string;
  readonly resourceType: string;
  readonly resourceId: string;
  readonly environment: string;
  readonly payloadHash: string;
  readonly policyVersion: string;
  readonly status: "approved" | "rejected" | "pending" | "revoked" | "consumed";
  readonly expiresAt: string;
  readonly revokedAt: string | null;
  readonly consumedAt: string | null;
}

export interface ApprovalAuthoritySnapshot {
  readonly principal: PrincipalSnapshot;
  readonly membership: MembershipSnapshot;
  readonly grant: ResourceGrantSnapshot;
}

export interface ToolActionRequest {
  readonly organizationId: string;
  readonly permission: string;
  readonly resourceType: string;
  readonly resourceId: string;
  readonly environment: string;
  readonly payloadHash: string;
  readonly estimatedCost: number;
}

export interface ActionBudgetSnapshot {
  readonly spent: number;
  readonly reserved: number;
}

export interface ActionPolicySnapshot {
  readonly version: string;
  readonly requiresHumanApproval: boolean;
  readonly maxDelegationDepth: number;
}

export interface WorkerActionAuthorizationInput {
  readonly request: ToolActionRequest;
  readonly actor: PrincipalSnapshot;
  readonly membership: MembershipSnapshot;
  readonly grant: ResourceGrantSnapshot | null;
  readonly delegationChain: readonly DelegationSnapshot[];
  readonly workerCredential: WorkerCredentialRecord;
  readonly worker: WorkerInstance;
  readonly attempt: WorkerAttemptSnapshot;
  readonly manifestCapabilities: readonly ManifestCapability[];
  readonly budget: ActionBudgetSnapshot;
  readonly policy: ActionPolicySnapshot;
  readonly approval: ApprovalDecisionSnapshot | null;
  readonly approvalAuthority: ApprovalAuthoritySnapshot | null;
  readonly evaluatedAt: string;
}

export type AuthorizationReasonCode =
  | "invalid_context"
  | "worker_credential_invalid"
  | "attempt_actor_mismatch"
  | "actor_inactive"
  | "membership_inactive"
  | "permission_missing"
  | "delegation_invalid"
  | "manifest_scope_missing"
  | "budget_exceeded"
  | "approval_required"
  | "approval_invalid"
  | "approver_not_authorized";

export interface PolicyDecision {
  readonly decision: "allow" | "deny";
  readonly reasonCode: AuthorizationReasonCode | "authorized";
  readonly organizationId: string;
  readonly actorPrincipalId: string;
  readonly workerInstanceId: string;
  readonly executionAttemptId: string;
  readonly generation: number;
  readonly permission: string;
  readonly resourceType: string;
  readonly resourceId: string;
  readonly policyVersion: string;
  readonly matchedGrantId: string | null;
  readonly delegationIds: readonly string[];
  readonly approvalId: string | null;
  readonly evaluatedAt: string;
}

function nonBlank(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function validTimestamp(value: unknown): value is string {
  return nonBlank(value) && Number.isFinite(Date.parse(value));
}

function activeWindow(
  validFrom: string,
  validUntil: string | null,
  revokedAt: string | null,
  now: string,
): boolean {
  return (
    validTimestamp(validFrom) &&
    (validUntil === null || validTimestamp(validUntil)) &&
    (revokedAt === null || validTimestamp(revokedAt)) &&
    Date.parse(validFrom) <= Date.parse(now) &&
    (validUntil === null || Date.parse(now) < Date.parse(validUntil)) &&
    revokedAt === null
  );
}

function grantMatches(
  grant: ResourceGrantSnapshot,
  principalId: string,
  request: ToolActionRequest,
  now: string,
): boolean {
  return (
    nonBlank(grant.id) &&
    grant.granteePrincipalId === principalId &&
    grant.organizationId === request.organizationId &&
    grant.permission === request.permission &&
    grant.resourceType === request.resourceType &&
    grant.resourceId === request.resourceId &&
    grant.environment === request.environment &&
    Number.isFinite(grant.maxCost) &&
    grant.maxCost >= 0 &&
    activeWindow(grant.validFrom, grant.validUntil, grant.revokedAt, now)
  );
}

function membershipMatches(
  membership: MembershipSnapshot,
  principalId: string,
  organizationId: string,
  now: string,
): boolean {
  return (
    membership.principalId === principalId &&
    membership.organizationId === organizationId &&
    membership.status === "active" &&
    activeWindow(membership.validFrom, membership.validUntil, membership.revokedAt, now)
  );
}

function invalidContextDecision(evaluatedAt: unknown): PolicyDecision {
  return {
    decision: "deny",
    reasonCode: "invalid_context",
    organizationId: "",
    actorPrincipalId: "",
    workerInstanceId: "",
    executionAttemptId: "",
    generation: 0,
    permission: "",
    resourceType: "",
    resourceId: "",
    policyVersion: "",
    matchedGrantId: null,
    delegationIds: [],
    approvalId: null,
    evaluatedAt: validTimestamp(evaluatedAt) ? evaluatedAt : "",
  };
}

function deny(
  input: WorkerActionAuthorizationInput,
  reasonCode: AuthorizationReasonCode,
  matchedGrantId: string | null = null,
  delegationIds: readonly string[] = [],
  approvalId: string | null = null,
): PolicyDecision {
  return {
    decision: "deny",
    reasonCode,
    organizationId: input.request.organizationId,
    actorPrincipalId: nonBlank(input.attempt?.agentPrincipalId) ? input.attempt.agentPrincipalId : "",
    workerInstanceId: nonBlank(input.worker?.id) ? input.worker.id : "",
    executionAttemptId: nonBlank(input.attempt?.id) ? input.attempt.id : "",
    generation: Number.isInteger(input.attempt?.generation) ? input.attempt.generation : 0,
    permission: input.request.permission,
    resourceType: input.request.resourceType,
    resourceId: input.request.resourceId,
    policyVersion: input.policy.version,
    matchedGrantId,
    delegationIds: [...delegationIds],
    approvalId,
    evaluatedAt: input.evaluatedAt,
  };
}

function allow(
  input: WorkerActionAuthorizationInput,
  grantId: string,
  delegationIds: readonly string[],
  approvalId: string | null,
): PolicyDecision {
  return {
    decision: "allow",
    reasonCode: "authorized",
    organizationId: input.request.organizationId,
    actorPrincipalId: input.attempt.agentPrincipalId,
    workerInstanceId: input.worker.id,
    executionAttemptId: input.attempt.id,
    generation: input.attempt.generation,
    permission: input.request.permission,
    resourceType: input.request.resourceType,
    resourceId: input.request.resourceId,
    policyVersion: input.policy.version,
    matchedGrantId: grantId,
    delegationIds: [...delegationIds],
    approvalId,
    evaluatedAt: input.evaluatedAt,
  };
}

function delegationMatches(
  delegation: DelegationSnapshot,
  delegatorPrincipalId: string,
  request: ToolActionRequest,
  now: string,
  parentValidFrom: string,
  parentExpiry: string | null,
  parentMaxCost: number,
): boolean {
  return (
    nonBlank(delegation.id) &&
    delegation.delegatorPrincipalId === delegatorPrincipalId &&
    delegation.organizationId === request.organizationId &&
    delegation.permission === request.permission &&
    delegation.resourceType === request.resourceType &&
    delegation.resourceId === request.resourceId &&
    delegation.environment === request.environment &&
    validTimestamp(delegation.validFrom) &&
    validTimestamp(delegation.validUntil) &&
    activeWindow(delegation.validFrom, delegation.validUntil, delegation.revokedAt, now) &&
    Date.parse(delegation.validFrom) >= Date.parse(parentValidFrom) &&
    (parentExpiry === null || Date.parse(delegation.validUntil) <= Date.parse(parentExpiry)) &&
    Number.isFinite(delegation.maxCost) &&
    delegation.maxCost >= 0 &&
    delegation.maxCost <= parentMaxCost
  );
}

function hasManifestCapability(
  capabilities: readonly ManifestCapability[],
  request: ToolActionRequest,
): boolean {
  return capabilities.some(
    (capability) =>
      !!capability &&
      typeof capability === "object" &&
      capability.permission === request.permission &&
      capability.resourceType === request.resourceType &&
      capability.resourceId === request.resourceId &&
      capability.environment === request.environment,
  );
}

function validateApproval(
  input: WorkerActionAuthorizationInput,
): "approval_required" | "approval_invalid" | "approver_not_authorized" | null {
  const { approval, approvalAuthority, request, policy, evaluatedAt } = input;
  if (!policy.requiresHumanApproval) return null;
  if (!approval) return "approval_required";
  if (!approvalAuthority) return "approver_not_authorized";

  if (
    !approvalAuthority.principal ||
    !approvalAuthority.membership ||
    !approvalAuthority.grant
  ) {
    return "approver_not_authorized";
  }

  const approver = approvalAuthority.principal;
  const membership = approvalAuthority.membership;
  const grant = approvalAuthority.grant;

  if (
    !nonBlank(approval.id) ||
    !nonBlank(approval.requesterPrincipalId) ||
    !nonBlank(approval.approverPrincipalId) ||
    approval.status !== "approved" ||
    approval.revokedAt !== null ||
    approval.consumedAt !== null ||
    !validTimestamp(approval.expiresAt) ||
    Date.parse(evaluatedAt) >= Date.parse(approval.expiresAt) ||
    approval.organizationId !== request.organizationId ||
    approval.permission !== request.permission ||
    approval.resourceType !== request.resourceType ||
    approval.resourceId !== request.resourceId ||
    approval.environment !== request.environment ||
    approval.payloadHash !== request.payloadHash ||
    approval.policyVersion !== policy.version ||
    approval.approverPrincipalId !== approver.id ||
    approval.requesterPrincipalId === approval.approverPrincipalId ||
    approval.approverPrincipalId === input.attempt.agentPrincipalId
  ) {
    return "approval_invalid";
  }

  if (
    !nonBlank(approver.id) ||
    approver.kind !== "human" ||
    approver.status !== "active" ||
    approver.organizationId !== request.organizationId ||
    !membershipMatches(membership, approver.id, request.organizationId, evaluatedAt) ||
    !grantMatches(grant, approver.id, {
      ...request,
      permission: "approval.decide",
    }, evaluatedAt)
  ) {
    return "approver_not_authorized";
  }

  return null;
}

/**
 * Pure deny-by-default policy evaluator for a worker-originated tool action.
 *
 * All snapshots must be loaded and verified by trusted application services.
 * This function does not authenticate users, verify a credential secret/signature,
 * query repositories, persist decisions, reserve budget, or execute side effects.
 * Resource scope is exact-match only; no implicit parent/child inheritance exists.
 */
export function evaluateWorkerToolAction(
  input: WorkerActionAuthorizationInput,
): PolicyDecision {
  if (
    !input ||
    typeof input !== "object" ||
    !input.request ||
    !input.actor ||
    !input.membership ||
    !input.worker ||
    !input.attempt ||
    !input.budget ||
    !input.policy ||
    !validTimestamp(input.evaluatedAt) ||
    !nonBlank(input.request.organizationId) ||
    !nonBlank(input.request.permission) ||
    !nonBlank(input.request.resourceType) ||
    !nonBlank(input.request.resourceId) ||
    !nonBlank(input.request.environment) ||
    !nonBlank(input.request.payloadHash) ||
    !nonBlank(input.policy.version) ||
    !Number.isFinite(input.request.estimatedCost) ||
    input.request.estimatedCost < 0 ||
    !Number.isFinite(input.budget.spent) ||
    input.budget.spent < 0 ||
    !Number.isFinite(input.budget.reserved) ||
    input.budget.reserved < 0 ||
    typeof input.policy.requiresHumanApproval !== "boolean" ||
    !Number.isInteger(input.policy.maxDelegationDepth) ||
    input.policy.maxDelegationDepth < 0 ||
    !input.workerCredential ||
    !Array.isArray(input.delegationChain) ||
    !Array.isArray(input.manifestCapabilities)
  ) {
    return invalidContextDecision(input?.evaluatedAt);
  }

  const actorId = input.attempt.agentPrincipalId;
  const orgId = input.request.organizationId;

  if (
    !nonBlank(actorId) ||
    input.actor.id !== actorId ||
    input.actor.kind !== "agent" ||
    input.actor.status !== "active" ||
    input.actor.organizationId !== orgId ||
    input.attempt.organizationId !== orgId
  ) {
    return deny(input, "attempt_actor_mismatch");
  }

  if (
    !membershipMatches(input.membership, actorId, orgId, input.evaluatedAt)
  ) {
    return deny(input, "membership_inactive");
  }

  const credential = evaluateWorkerCredentialBinding(
    input.workerCredential,
    input.worker,
    input.attempt,
    input.evaluatedAt,
    TOOL_BROKER_AUDIENCE,
  );
  if (!credential.ok) {
    return deny(input, "worker_credential_invalid");
  }

  if (!hasManifestCapability(input.manifestCapabilities, input.request)) {
    return deny(input, "manifest_scope_missing");
  }

  const firstDelegation = input.delegationChain[0];
  if (
    input.delegationChain.length > 0 &&
    (!firstDelegation || !nonBlank(firstDelegation.delegatorPrincipalId))
  ) {
    return deny(input, "delegation_invalid");
  }
  const grantHolderPrincipalId =
    input.delegationChain.length > 0
      ? firstDelegation?.delegatorPrincipalId ?? ""
      : actorId;

  if (
    !input.grant ||
    !nonBlank(grantHolderPrincipalId) ||
    !grantMatches(input.grant, grantHolderPrincipalId, input.request, input.evaluatedAt)
  ) {
    return deny(input, input.delegationChain.length > 0 ? "delegation_invalid" : "permission_missing");
  }

  let effectiveMaxCost = input.grant.maxCost;
  let previousHolder = input.grant.granteePrincipalId;
  let previousValidFrom = input.grant.validFrom;
  let previousExpiry = input.grant.validUntil;
  let previousDelegationId: string | null = null;
  const delegationIds: string[] = [];
  const seenDelegationIds = new Set<string>();
  const seenPrincipals = new Set<string>([previousHolder]);

  if (
    input.delegationChain.length > input.policy.maxDelegationDepth ||
    (input.delegationChain.length > 0 && !input.grant.canDelegate)
  ) {
    return deny(input, "delegation_invalid", input.grant.id);
  }

  for (let index = 0; index < input.delegationChain.length; index += 1) {
    const delegation = input.delegationChain[index];
    if (
      !delegation ||
      !delegationMatches(
        delegation,
        previousHolder,
        input.request,
        input.evaluatedAt,
        previousValidFrom,
        previousExpiry,
        effectiveMaxCost,
      ) ||
      delegation.parentDelegationId !== previousDelegationId ||
      seenDelegationIds.has(delegation.id) ||
      seenPrincipals.has(delegation.delegateePrincipalId) ||
      (index > 0 && !input.delegationChain[index - 1].canSubdelegate)
    ) {
      return deny(input, "delegation_invalid", input.grant.id, delegationIds);
    }
    seenDelegationIds.add(delegation.id);
    seenPrincipals.add(delegation.delegateePrincipalId);
    delegationIds.push(delegation.id);
    previousHolder = delegation.delegateePrincipalId;
    previousDelegationId = delegation.id;
    previousValidFrom = delegation.validFrom;
    previousExpiry = delegation.validUntil;
    effectiveMaxCost = Math.min(effectiveMaxCost, delegation.maxCost);
  }

  if (previousHolder !== actorId) {
    return deny(input, "delegation_invalid", input.grant.id, delegationIds);
  }

  if (
    input.budget.spent +
      input.budget.reserved +
      input.request.estimatedCost >
    effectiveMaxCost
  ) {
    return deny(input, "budget_exceeded", input.grant.id, delegationIds);
  }

  const approvalError = validateApproval(input);
  if (approvalError) {
    return deny(
      input,
      approvalError,
      input.grant.id,
      delegationIds,
      input.approval?.id ?? null,
    );
  }

  return allow(
    input,
    input.grant.id,
    delegationIds,
    input.policy.requiresHumanApproval ? input.approval?.id ?? null : null,
  );
}
