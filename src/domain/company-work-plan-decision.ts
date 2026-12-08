export type CompanyWorkPlanDecisionOutcome = "approved" | "rejected" | "changes_requested";
export type CompanyWorkPlanReviewState = "awaiting_ceo_review" | CompanyWorkPlanDecisionOutcome;

export interface CompanyWorkPlanDecision {
  readonly outcome: CompanyWorkPlanDecisionOutcome;
  readonly decidedByPrincipalId: string;
  readonly decidedAt: string;
  readonly reason: string;
  readonly findings: readonly string[];
}

export interface CompanyWorkPlanReviewSnapshot {
  readonly id: string;
  readonly organizationId: string;
  readonly proposedByPrincipalId: string;
  readonly state: CompanyWorkPlanReviewState;
  readonly version: number;
  readonly decision: CompanyWorkPlanDecision | null;
}

export interface CompanyWorkPlanDecisionCommand {
  readonly expectedVersion: number;
  readonly outcome: CompanyWorkPlanDecisionOutcome;
  readonly reason: string;
  readonly findings: readonly string[];
}

export interface CompanyWorkPlanDecisionContext {
  readonly actorPrincipalId: string;
  readonly occurredAt: string;
}

export class CompanyWorkPlanVersionConflictError extends Error {
  constructor() { super("The company work plan changed after it was loaded. Refresh before deciding."); this.name = "CompanyWorkPlanVersionConflictError"; }
}
export class CompanyWorkPlanInvalidTransitionError extends Error {
  constructor() { super("Only a proposal awaiting CEO review can receive a decision."); this.name = "CompanyWorkPlanInvalidTransitionError"; }
}
export class CompanyWorkPlanDecisionForbiddenError extends Error {
  constructor() { super("The actor is not an active human executive with the plan-decision permission."); this.name = "CompanyWorkPlanDecisionForbiddenError"; }
}
export class CompanyWorkPlanProposerCannotDecideError extends Error {
  constructor() { super("The proposing principal cannot approve or reject its own plan."); this.name = "CompanyWorkPlanProposerCannotDecideError"; }
}
export class CompanyWorkPlanTaskCreationForbiddenError extends Error {
  constructor() { super("The actor is not an active human executive with workflow.plan.tasks.create permission."); this.name = "CompanyWorkPlanTaskCreationForbiddenError"; }
}
export class CompanyWorkPlanInvalidTaskPlanError extends Error {
  constructor(message = "The approved manager plan no longer contains a valid task contract.") { super(message); this.name = "CompanyWorkPlanInvalidTaskPlanError"; }
}
export class CompanyWorkPlanNotFoundError extends Error {
  constructor() { super("The company work plan was not found in this organization."); this.name = "CompanyWorkPlanNotFoundError"; }
}

export type CompanyWorkPlanDecisionErrorCode =
  | "invalid_command"
  | "version_conflict"
  | "invalid_transition"
  | "proposer_cannot_decide";

export type CompanyWorkPlanDecisionResult =
  | { readonly ok: true; readonly plan: CompanyWorkPlanReviewSnapshot; readonly decision: CompanyWorkPlanDecision }
  | { readonly ok: false; readonly code: CompanyWorkPlanDecisionErrorCode; readonly message: string };

function nonBlank(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

/**
 * Applies the CEO review transition to a persisted manager proposal.
 * Authentication, authorization, transaction locking and persistence remain
 * the responsibility of the application and repository layers.
 */
export function decideCompanyWorkPlan(
  current: CompanyWorkPlanReviewSnapshot,
  command: CompanyWorkPlanDecisionCommand,
  context: CompanyWorkPlanDecisionContext,
): CompanyWorkPlanDecisionResult {
  if (
    !current || typeof current !== "object" ||
    !Number.isInteger(current.version) || current.version < 0 ||
    !nonBlank(current.id) || !nonBlank(current.organizationId) ||
    !nonBlank(current.proposedByPrincipalId) ||
    !context || !nonBlank(context.actorPrincipalId) ||
    !nonBlank(context.occurredAt) || !Number.isFinite(Date.parse(context.occurredAt)) ||
    !command || !Number.isInteger(command.expectedVersion) || command.expectedVersion < 0 ||
    !["approved", "rejected", "changes_requested"].includes(command.outcome) ||
    !nonBlank(command.reason) || command.reason.trim().length > 4000 ||
    !Array.isArray(command.findings) || command.findings.length > 30 ||
    command.findings.some((finding) => !nonBlank(finding) || finding.length > 1000)
  ) {
    return { ok: false, code: "invalid_command", message: "A valid decision, expected version, reason and bounded findings are required." };
  }
  if (command.expectedVersion !== current.version) {
    return { ok: false, code: "version_conflict", message: "The plan changed after it was loaded. Refresh it before deciding." };
  }
  if (current.state !== "awaiting_ceo_review" || current.decision !== null) {
    return { ok: false, code: "invalid_transition", message: "Only a proposal awaiting CEO review can receive a decision." };
  }
  if (context.actorPrincipalId === current.proposedByPrincipalId) {
    return { ok: false, code: "proposer_cannot_decide", message: "The proposing principal cannot approve or reject its own plan." };
  }
  if (command.outcome === "changes_requested" && command.findings.length === 0) {
    return { ok: false, code: "invalid_command", message: "Actionable findings are required when requesting changes." };
  }

  const decision: CompanyWorkPlanDecision = {
    outcome: command.outcome,
    decidedByPrincipalId: context.actorPrincipalId,
    decidedAt: new Date(context.occurredAt).toISOString(),
    reason: command.reason.trim(),
    findings: [...command.findings].map((finding) => finding.trim()),
  };
  return {
    ok: true,
    decision,
    plan: {
      id: current.id,
      organizationId: current.organizationId,
      proposedByPrincipalId: current.proposedByPrincipalId,
      state: command.outcome,
      version: current.version + 1,
      decision,
    },
  };
}
