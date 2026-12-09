export type FounderApprovalState =
  | "draft"
  | "requested"
  | "approved"
  | "rejected"
  | "changes_requested"
  | "expired"
  | "revoked"
  | "consumed";

export type FounderApprovalActorKind = "founder" | "ai_employee" | "system";
export type FounderApprovalOutcome = "approved" | "rejected" | "changes_requested";

export interface FounderApprovalTarget {
  readonly resourceType: string;
  readonly resourceId: string;
}

export interface FounderApprovalPayloadSnapshot {
  readonly actionType: string;
  readonly target: FounderApprovalTarget;
  readonly payloadHash: string;
  readonly previewHash: string | null;
  readonly payloadSnapshot: string;
}

export interface FounderApprovalDecision {
  readonly outcome: FounderApprovalOutcome;
  readonly decidedByActorId: string;
  readonly decidedAt: string;
  readonly payloadHash: string;
  readonly reason: string | null;
  readonly findings: readonly string[];
}

export interface FounderApprovalRequest {
  readonly id: string;
  readonly workspaceId: string;
  readonly requesterActorId: string;
  readonly state: FounderApprovalState;
  readonly version: number;
  readonly actionType: string | null;
  readonly target: FounderApprovalTarget | null;
  readonly payloadHash: string | null;
  readonly policyVersion: string | null;
  readonly expiresAt: string | null;
  readonly decision: FounderApprovalDecision | null;
  readonly revokedByActorId: string | null;
  readonly revocationReason: string | null;
  readonly expiredAt: string | null;
  readonly consumedByActorId: string | null;
  readonly consumedAt: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface FounderApprovalInboxItem {
  readonly approval: FounderApprovalRequest;
  readonly snapshot: FounderApprovalPayloadSnapshot | null;
}

export interface FounderApprovalEventRecord {
  readonly id: string;
  readonly approvalRequestId: string;
  readonly fromState: FounderApprovalState;
  readonly toState: FounderApprovalState;
  readonly actorId: string;
  readonly actorKind: FounderApprovalActorKind;
  readonly previousVersion: number;
  readonly newVersion: number;
  readonly reason: string;
  readonly eventPayload: Record<string, unknown>;
  readonly occurredAt: string;
}

export interface NewFounderApprovalDraft {
  readonly id: string;
  readonly workspaceId: string;
  readonly requesterActorId: string;
  readonly createdAt: string;
}

export interface FounderApprovalTransitionContext {
  readonly workspaceId: string;
  readonly actorId: string;
  readonly actorKind: FounderApprovalActorKind;
  readonly expectedVersion: number;
  readonly occurredAt: string;
}

export type FounderApprovalCommand =
  | {
      readonly type: "request";
      readonly actionType: string;
      readonly target: FounderApprovalTarget;
      readonly payloadHash: string;
      readonly policyVersion: string;
      readonly expiresAt: string;
    }
  | {
      readonly type: "decide";
      readonly outcome: FounderApprovalOutcome;
      readonly reason: string | null;
      readonly findings: readonly string[];
    }
  | {
      readonly type: "consume";
      readonly actionType: string;
      readonly target: FounderApprovalTarget;
      readonly payloadHash: string;
    }
  | { readonly type: "revoke"; readonly reason: string }
  | { readonly type: "expire" };

export interface FounderApprovalTransitionEvent {
  readonly type: "founder_approval.transitioned";
  readonly approvalRequestId: string;
  readonly workspaceId: string;
  readonly from: FounderApprovalState;
  readonly to: FounderApprovalState;
  readonly actorId: string;
  readonly actorKind: FounderApprovalActorKind;
  readonly occurredAt: string;
  readonly previousVersion: number;
  readonly newVersion: number;
  readonly reason: string;
}

export type FounderApprovalTransitionErrorCode =
  | "invalid_context"
  | "invalid_transition"
  | "version_conflict"
  | "invalid_requester"
  | "invalid_approval_payload"
  | "invalid_expiry"
  | "approval_expired"
  | "requester_cannot_approve"
  | "founder_decision_required"
  | "system_actor_required"
  | "invalid_decision"
  | "missing_decision_reason"
  | "missing_review_findings"
  | "payload_mismatch"
  | "missing_reason"
  | "not_expired";

export type FounderApprovalTransitionResult =
  | {
      readonly ok: true;
      readonly approval: FounderApprovalRequest;
      readonly event: FounderApprovalTransitionEvent;
    }
  | {
      readonly ok: false;
      readonly code: FounderApprovalTransitionErrorCode;
      readonly message: string;
    };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SHA256 = /^sha256:[a-f0-9]{64}$/;

function nonBlank(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function validTimestamp(value: unknown): value is string {
  return nonBlank(value) && Number.isFinite(Date.parse(value));
}

function failure(
  code: FounderApprovalTransitionErrorCode,
  message: string,
): FounderApprovalTransitionResult {
  return { ok: false, code, message };
}

function sameTarget(left: FounderApprovalTarget | null, right: unknown): boolean {
  if (!left || !right || typeof right !== "object") return false;
  const target = right as Partial<FounderApprovalTarget>;
  return nonBlank(target.resourceType) &&
    nonBlank(target.resourceId) &&
    left.resourceType === target.resourceType &&
    left.resourceId === target.resourceId;
}

function invalidTransition(
  approval: FounderApprovalRequest,
  command: FounderApprovalCommand,
): FounderApprovalTransitionResult {
  return failure(
    "invalid_transition",
    "Command " + command.type + " is not valid while approval is " + approval.state + ".",
  );
}

export function createFounderApprovalDraft(input: NewFounderApprovalDraft): FounderApprovalRequest {
  if (
    !input ||
    typeof input !== "object" ||
    !UUID.test(input.id) ||
    !UUID.test(input.workspaceId) ||
    !UUID.test(input.requesterActorId) ||
    !validTimestamp(input.createdAt)
  ) {
    throw new TypeError("Approval, workspace, requester actor IDs and a valid creation timestamp are required.");
  }
  return {
    id: input.id,
    workspaceId: input.workspaceId,
    requesterActorId: input.requesterActorId,
    state: "draft",
    version: 0,
    actionType: null,
    target: null,
    payloadHash: null,
    policyVersion: null,
    expiresAt: null,
    decision: null,
    revokedByActorId: null,
    revocationReason: null,
    expiredAt: null,
    consumedByActorId: null,
    consumedAt: null,
    createdAt: input.createdAt,
    updatedAt: input.createdAt,
  };
}

/**
 * Deterministic Founder-only approval lifecycle. Authentication and actor
 * provenance are supplied by trusted server/runtime code. Only a Founder actor
 * may decide/revoke; only a system actor may consume/expire. No RBAC or
 * organization/principal membership model is involved.
 */
export function transitionFounderApproval(
  approval: FounderApprovalRequest,
  command: FounderApprovalCommand,
  context: FounderApprovalTransitionContext,
): FounderApprovalTransitionResult {
  if (!approval || typeof approval !== "object") {
    return failure("invalid_context", "A valid approval aggregate is required.");
  }
  if (!command || typeof command !== "object" || !nonBlank((command as { type?: unknown }).type)) {
    return failure("invalid_transition", "A recognized approval command is required.");
  }
  if (
    !context ||
    typeof context !== "object" ||
    !UUID.test(context.workspaceId) ||
    !UUID.test(context.actorId) ||
    !["founder", "ai_employee", "system"].includes(context.actorKind) ||
    !Number.isInteger(context.expectedVersion) ||
    context.expectedVersion < 0 ||
    !validTimestamp(context.occurredAt)
  ) {
    return failure("invalid_context", "A server-derived workspace/actor, expected version and valid timestamp are required.");
  }
  if (context.workspaceId !== approval.workspaceId) {
    return failure("invalid_context", "Approval and actor must belong to the same Founder workspace.");
  }
  if (context.expectedVersion !== approval.version) {
    return failure(
      "version_conflict",
      "Expected version " + context.expectedVersion + "; current version is " + approval.version + ".",
    );
  }

  let patch: Partial<FounderApprovalRequest> = {};
  let reason: string = command.type;

  switch (command.type) {
    case "request": {
      if (approval.state !== "draft") return invalidTransition(approval, command);
      if (context.actorId !== approval.requesterActorId) {
        return failure("invalid_requester", "Only the recorded requester actor may submit this approval request.");
      }
      if (context.actorKind === "system") {
        return failure("invalid_requester", "A system actor cannot originate an approval request.");
      }
      if (
        !nonBlank(command.actionType) ||
        command.actionType.length > 160 ||
        !command.target ||
        !nonBlank(command.target.resourceType) ||
        command.target.resourceType.length > 120 ||
        !nonBlank(command.target.resourceId) ||
        command.target.resourceId.length > 300 ||
        !SHA256.test(command.payloadHash) ||
        !nonBlank(command.policyVersion) ||
        command.policyVersion.length > 120
      ) {
        return failure(
          "invalid_approval_payload",
          "Action type, exact target, SHA-256 payload hash and policy version are required.",
        );
      }
      if (!validTimestamp(command.expiresAt) || Date.parse(command.expiresAt) <= Date.parse(context.occurredAt)) {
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
      if (context.actorKind !== "founder") {
        return failure("founder_decision_required", "Only the Founder actor may decide an approval.");
      }
      if (context.actorId === approval.requesterActorId) {
        return failure("requester_cannot_approve", "The requester actor cannot decide its own approval.");
      }
      if (!approval.expiresAt || Date.parse(context.occurredAt) >= Date.parse(approval.expiresAt)) {
        return failure("approval_expired", "An expired request cannot be decided.");
      }
      if (!["approved", "rejected", "changes_requested"].includes(command.outcome)) {
        return failure("invalid_decision", "A supported Founder approval decision is required.");
      }
      if (
        (command.outcome === "rejected" || command.outcome === "changes_requested") &&
        !nonBlank(command.reason)
      ) {
        return failure("missing_decision_reason", "A reason is required for rejection or requested changes.");
      }
      if (
        command.outcome === "changes_requested" &&
        (!Array.isArray(command.findings) || command.findings.length === 0 ||
          command.findings.some(finding => !nonBlank(finding)))
      ) {
        return failure("missing_review_findings", "Actionable findings are required when requesting changes.");
      }
      if (
        (command.reason !== null && typeof command.reason !== "string") ||
        !Array.isArray(command.findings) ||
        command.findings.some(finding => !nonBlank(finding))
      ) {
        return failure("invalid_decision", "Decision reason and findings must be valid text values.");
      }
      const decision: FounderApprovalDecision = {
        outcome: command.outcome,
        decidedByActorId: context.actorId,
        decidedAt: context.occurredAt,
        payloadHash: approval.payloadHash ?? "",
        reason: command.reason,
        findings: [...command.findings],
      };
      patch = {
        state: command.outcome,
        decision,
      };
      reason = command.reason ?? "Approval " + command.outcome + ".";
      break;
    }

    case "consume": {
      if (approval.state !== "approved") return invalidTransition(approval, command);
      if (context.actorKind !== "system") {
        return failure("system_actor_required", "Only a trusted system/broker actor may consume an approval after provider confirmation.");
      }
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
      patch = { state: "consumed", consumedByActorId: context.actorId, consumedAt: context.occurredAt };
      reason = "Broker confirmed the exact approved provider action.";
      break;
    }

    case "revoke": {
      if (approval.state !== "requested" && approval.state !== "approved") return invalidTransition(approval, command);
      if (context.actorKind !== "founder") {
        return failure("founder_decision_required", "Only the Founder actor may revoke an approval.");
      }
      if (!approval.expiresAt || Date.parse(context.occurredAt) >= Date.parse(approval.expiresAt)) {
        return failure("approval_expired", "An expired approval cannot be revoked as active.");
      }
      if (!nonBlank(command.reason)) return failure("missing_reason", "A revocation reason is required.");
      patch = { state: "revoked", revokedByActorId: context.actorId, revocationReason: command.reason };
      reason = command.reason;
      break;
    }

    case "expire": {
      if (approval.state !== "requested" && approval.state !== "approved") return invalidTransition(approval, command);
      if (context.actorKind !== "system") {
        return failure("system_actor_required", "Only a trusted system actor may expire approvals.");
      }
      if (!approval.expiresAt || Date.parse(context.occurredAt) < Date.parse(approval.expiresAt)) {
        return failure("not_expired", "Approval cannot expire before its recorded expiry time.");
      }
      patch = { state: "expired", expiredAt: context.occurredAt };
      reason = "Approval expiry reached.";
      break;
    }
  }

  const nextApproval: FounderApprovalRequest = {
    ...approval,
    ...patch,
    version: approval.version + 1,
    updatedAt: context.occurredAt,
  };
  const event: FounderApprovalTransitionEvent = {
    type: "founder_approval.transitioned",
    approvalRequestId: approval.id,
    workspaceId: approval.workspaceId,
    from: approval.state,
    to: nextApproval.state,
    actorId: context.actorId,
    actorKind: context.actorKind,
    occurredAt: context.occurredAt,
    previousVersion: approval.version,
    newVersion: nextApproval.version,
    reason,
  };
  return { ok: true, approval: nextApproval, event };
}
