export type ApprovalState =
  | "draft"
  | "requested"
  | "approved"
  | "rejected"
  | "changes_requested"
  | "expired"
  | "revoked"
  | "consumed";

export interface ApprovalTarget {
  readonly resourceType: string;
  readonly resourceId: string;
}

export interface ApprovalDecision {
  readonly outcome: "approved" | "rejected" | "changes_requested";
  readonly decidedByPrincipalId: string;
  readonly decidedAt: string;
  readonly payloadHash: string;
  readonly reason: string | null;
  readonly findings: readonly string[];
}

export interface ApprovalRequest {
  readonly id: string;
  readonly organizationId: string;
  readonly requesterPrincipalId: string;
  readonly state: ApprovalState;
  readonly version: number;
  readonly actionType: string | null;
  readonly target: ApprovalTarget | null;
  readonly payloadHash: string | null;
  readonly policyVersion: string | null;
  readonly expiresAt: string | null;
  readonly decision: ApprovalDecision | null;
  readonly revokedByPrincipalId: string | null;
  readonly revocationReason: string | null;
  readonly expiredAt: string | null;
  readonly consumedByPrincipalId: string | null;
  readonly consumedAt: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface NewDraftApproval {
  readonly id: string;
  readonly organizationId: string;
  readonly requesterPrincipalId: string;
  readonly createdAt: string;
}

export interface ApprovalTransitionContext {
  readonly actorPrincipalId: string;
  readonly expectedVersion: number;
  readonly occurredAt: string;
}

export type ApprovalCommand =
  | {
      readonly type: "request";
      readonly actionType: string;
      readonly target: ApprovalTarget;
      readonly payloadHash: string;
      readonly policyVersion: string;
      readonly expiresAt: string;
    }
  | {
      readonly type: "decide";
      readonly outcome: "approved" | "rejected" | "changes_requested";
      readonly reason: string | null;
      readonly findings: readonly string[];
    }
  | {
      readonly type: "consume";
      readonly actionType: string;
      readonly target: ApprovalTarget;
      readonly payloadHash: string;
    }
  | { readonly type: "revoke"; readonly reason: string }
  | { readonly type: "expire" };

export type ApprovalTransitionErrorCode =
  | "invalid_context"
  | "invalid_transition"
  | "version_conflict"
  | "invalid_requester"
  | "invalid_approval_payload"
  | "invalid_expiry"
  | "approval_expired"
  | "requester_cannot_approve"
  | "invalid_decision"
  | "missing_decision_reason"
  | "missing_review_findings"
  | "payload_mismatch"
  | "missing_reason"
  | "not_expired";

export interface ApprovalTransitionEvent {
  readonly type: "approval.transitioned";
  readonly approvalRequestId: string;
  readonly organizationId: string;
  readonly from: ApprovalState;
  readonly to: ApprovalState;
  readonly actorPrincipalId: string;
  readonly occurredAt: string;
  readonly previousVersion: number;
  readonly newVersion: number;
  readonly reason: string;
}

export type ApprovalTransitionResult =
  | {
      readonly ok: true;
      readonly approval: ApprovalRequest;
      readonly event: ApprovalTransitionEvent;
    }
  | {
      readonly ok: false;
      readonly code: ApprovalTransitionErrorCode;
      readonly message: string;
    };

function nonBlank(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function validTimestamp(value: unknown): value is string {
  return nonBlank(value) && Number.isFinite(Date.parse(value));
}

function failure(
  code: ApprovalTransitionErrorCode,
  message: string,
): ApprovalTransitionResult {
  return { ok: false, code, message };
}

function sameTarget(left: ApprovalTarget | null, right: unknown): boolean {
  if (!left || !right || typeof right !== "object") return false;
  const candidate = right as Partial<ApprovalTarget>;
  return (
    nonBlank(candidate.resourceType) &&
    nonBlank(candidate.resourceId) &&
    left.resourceType === candidate.resourceType &&
    left.resourceId === candidate.resourceId
  );
}

function invalidTransition(
  approval: ApprovalRequest,
  command: ApprovalCommand,
): ApprovalTransitionResult {
  return failure(
    "invalid_transition",
    `Command ${command.type} is not valid while approval is ${approval.state}.`,
  );
}

export function createDraftApproval(input: NewDraftApproval): ApprovalRequest {
  if (
    !input ||
    typeof input !== "object" ||
    !nonBlank(input.id) ||
    !nonBlank(input.organizationId) ||
    !nonBlank(input.requesterPrincipalId) ||
    !validTimestamp(input.createdAt)
  ) {
    throw new TypeError("Approval ID, organization, requester and valid creation timestamp are required.");
  }

  return {
    id: input.id,
    organizationId: input.organizationId,
    requesterPrincipalId: input.requesterPrincipalId,
    state: "draft",
    version: 0,
    actionType: null,
    target: null,
    payloadHash: null,
    policyVersion: null,
    expiresAt: null,
    decision: null,
    revokedByPrincipalId: null,
    revocationReason: null,
    expiredAt: null,
    consumedByPrincipalId: null,
    consumedAt: null,
    createdAt: input.createdAt,
    updatedAt: input.createdAt,
  };
}

/**
 * Applies a deterministic approval lifecycle transition.
 *
 * This module does not authenticate or authorize actors, canonicalize action
 * payloads, calculate payload hashes, execute provider actions, or persist state.
 * The application must verify approver eligibility and current grants. The
 * authorized executor must call consume only after the exact approved action
 * has been committed or reconciled within its governing transaction.
 */
export function transitionApproval(
  approval: ApprovalRequest,
  command: ApprovalCommand,
  context: ApprovalTransitionContext,
): ApprovalTransitionResult {
  if (!approval || typeof approval !== "object") {
    return failure("invalid_context", "A valid approval aggregate is required.");
  }
  if (!command || typeof command !== "object" || !nonBlank((command as { type?: unknown }).type)) {
    return failure("invalid_transition", "A recognized approval command is required.");
  }
  if (!context || typeof context !== "object") {
    return failure("invalid_context", "A verified transition context is required.");
  }
  if (
    !nonBlank(context.actorPrincipalId) ||
    !Number.isInteger(context.expectedVersion) ||
    context.expectedVersion < 0 ||
    !validTimestamp(context.occurredAt)
  ) {
    return failure("invalid_context", "Actor, expected version and valid timestamp are required.");
  }

  if (context.expectedVersion !== approval.version) {
    return failure(
      "version_conflict",
      `Expected version ${context.expectedVersion}; current version is ${approval.version}.`,
    );
  }

  let patch: Partial<ApprovalRequest> = {};
  let reason: string = command.type;

  switch (command.type) {
    case "request": {
      if (approval.state !== "draft") return invalidTransition(approval, command);
      if (context.actorPrincipalId !== approval.requesterPrincipalId) {
        return failure("invalid_requester", "Only the recorded requester may submit this approval request.");
      }
      if (
        !nonBlank(command.actionType) ||
        !command.target ||
        !nonBlank(command.target.resourceType) ||
        !nonBlank(command.target.resourceId) ||
        !nonBlank(command.payloadHash) ||
        !nonBlank(command.policyVersion)
      ) {
        return failure(
          "invalid_approval_payload",
          "Action, exact target, payload hash and policy version are required.",
        );
      }
      if (
        !validTimestamp(command.expiresAt) ||
        Date.parse(command.expiresAt) <= Date.parse(context.occurredAt)
      ) {
        return failure("invalid_expiry", "Approval expiry must be a valid future timestamp.");
      }
      patch = {
        state: "requested",
        actionType: command.actionType,
        target: { ...command.target },
        payloadHash: command.payloadHash,
        policyVersion: command.policyVersion,
        expiresAt: command.expiresAt,
      };
      reason = "Approval requested for an immutable action payload.";
      break;
    }

    case "decide": {
      if (approval.state !== "requested") return invalidTransition(approval, command);
      if (!approval.expiresAt || Date.parse(context.occurredAt) >= Date.parse(approval.expiresAt)) {
        return failure("approval_expired", "An expired request cannot be decided.");
      }
      if (context.actorPrincipalId === approval.requesterPrincipalId) {
        return failure("requester_cannot_approve", "The requester cannot decide their own approval.");
      }
      if (
        command.outcome !== "approved" &&
        command.outcome !== "rejected" &&
        command.outcome !== "changes_requested"
      ) {
        return failure("invalid_decision", "A supported approval decision is required.");
      }
      if (
        (command.outcome === "rejected" || command.outcome === "changes_requested") &&
        !nonBlank(command.reason)
      ) {
        return failure("missing_decision_reason", "A reason is required for rejection or requested changes.");
      }
      if (
        command.outcome === "changes_requested" &&
        (!Array.isArray(command.findings) ||
          command.findings.length === 0 ||
          command.findings.some((finding) => !nonBlank(finding)))
      ) {
        return failure("missing_review_findings", "Actionable findings are required when requesting changes.");
      }
      if (
        command.reason !== null &&
        command.reason !== undefined &&
        typeof command.reason !== "string"
      ) {
        return failure("invalid_decision", "Decision reason must be text or null.");
      }
      if (
        !Array.isArray(command.findings) ||
        command.findings.some((finding) => !nonBlank(finding))
      ) {
        return failure("invalid_decision", "Decision findings must be an array of non-empty text values.");
      }

      const decision: ApprovalDecision = {
        outcome: command.outcome,
        decidedByPrincipalId: context.actorPrincipalId,
        decidedAt: context.occurredAt,
        payloadHash: approval.payloadHash ?? "",
        reason: command.reason ?? null,
        findings: [...command.findings],
      };
      patch = {
        state:
          command.outcome === "approved"
            ? "approved"
            : command.outcome === "rejected"
              ? "rejected"
              : "changes_requested",
        decision,
      };
      reason = command.reason ?? `Approval ${command.outcome}.`;
      break;
    }

    case "consume": {
      if (approval.state !== "approved") return invalidTransition(approval, command);
      if (!approval.expiresAt || Date.parse(context.occurredAt) >= Date.parse(approval.expiresAt)) {
        return failure("approval_expired", "An expired approval cannot authorize execution.");
      }
      if (
        command.actionType !== approval.actionType ||
        command.payloadHash !== approval.payloadHash ||
        !sameTarget(approval.target, command.target)
      ) {
        return failure("payload_mismatch", "Action type, target and payload hash must exactly match the approval.");
      }
      patch = {
        state: "consumed",
        consumedByPrincipalId: context.actorPrincipalId,
        consumedAt: context.occurredAt,
      };
      reason = "The authorized executor committed the exact approved action.";
      break;
    }

    case "revoke": {
      if (approval.state !== "requested" && approval.state !== "approved") {
        return invalidTransition(approval, command);
      }
      if (!approval.expiresAt || Date.parse(context.occurredAt) >= Date.parse(approval.expiresAt)) {
        return failure("approval_expired", "An expired approval cannot be revoked as active.");
      }
      if (!nonBlank(command.reason)) {
        return failure("missing_reason", "A revocation reason is required.");
      }
      patch = {
        state: "revoked",
        revokedByPrincipalId: context.actorPrincipalId,
        revocationReason: command.reason,
      };
      reason = command.reason;
      break;
    }

    case "expire": {
      if (approval.state !== "requested" && approval.state !== "approved") {
        return invalidTransition(approval, command);
      }
      if (!approval.expiresAt || Date.parse(context.occurredAt) < Date.parse(approval.expiresAt)) {
        return failure("not_expired", "Approval cannot expire before its recorded expiry time.");
      }
      patch = { state: "expired", expiredAt: context.occurredAt };
      reason = "Approval expiry reached.";
      break;
    }

    default:
      return failure("invalid_transition", "Unknown approval command type.");
  }

  const nextApproval: ApprovalRequest = {
    ...approval,
    ...patch,
    version: approval.version + 1,
    updatedAt: context.occurredAt,
  };

  const event: ApprovalTransitionEvent = {
    type: "approval.transitioned",
    approvalRequestId: approval.id,
    organizationId: approval.organizationId,
    from: approval.state,
    to: nextApproval.state,
    actorPrincipalId: context.actorPrincipalId,
    occurredAt: context.occurredAt,
    previousVersion: approval.version,
    newVersion: nextApproval.version,
    reason,
  };

  return { ok: true, approval: nextApproval, event };
}
