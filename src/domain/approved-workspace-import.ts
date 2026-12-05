import type { ApprovalRequest } from "./approval.ts";
import {
  canonicalizeSourcePayload,
  fingerprintSourceRecord,
} from "./source-import-identity.ts";
import {
  createImportApprovalBinding,
  type ReviewedImportDecision,
} from "./import-approval-binding.ts";
import type {
  ImportPrincipalMappingResult,
  ReviewedPrincipalMapping,
  LocalImportPerson,
} from "./import-principal-mapping.ts";

export interface ApprovedWorkspaceImportSnapshot {
  readonly actionType: string;
  readonly target: { readonly resourceType: string; readonly resourceId: string };
  readonly payloadHash: string;
  readonly previewHash: string | null;
  readonly payloadSnapshot: string;
}
export interface VerifiedWorkspaceImportApproval {
  readonly approval: ApprovalRequest;
  readonly binding: ReturnType<typeof createImportApprovalBinding>;
  readonly snapshot: {
    readonly mappingContractVersion: string;
    readonly preview: Record<string, unknown>;
    readonly sourceRecords: {
      readonly projects: readonly Record<string, unknown>[];
      readonly tasks: readonly Record<string, unknown>[];
      readonly people: readonly LocalImportPerson[];
    };
    readonly principalMappings: {
      readonly reviewed: readonly ReviewedPrincipalMapping[];
      readonly resolved: ImportPrincipalMappingResult;
    };
    readonly decisions: readonly ReviewedImportDecision[];
  };
}

function deepFreeze<T>(value: T): T {
  if (value && typeof value === "object" && !Object.isFrozen(value)) {
    for (const child of Object.values(value as Record<string, unknown>)) deepFreeze(child);
    Object.freeze(value);
  }
  return value;
}

/**
 * Verifies the exact human-approved import envelope before any writer starts.
 * This is a pure preflight; active memberships and target versions must still
 * be revalidated under locks inside the eventual commit transaction.
 */
export function verifyApprovedWorkspaceImport(input: {
  readonly organizationId: string;
  readonly sourceWorkspaceId: string;
  readonly approval: ApprovalRequest;
  readonly snapshot: ApprovedWorkspaceImportSnapshot;
  readonly now: string;
}): VerifiedWorkspaceImportApproval {
  if (!input || typeof input !== "object" ||
      typeof input.organizationId !== "string" || !input.organizationId.trim() ||
      typeof input.sourceWorkspaceId !== "string" || !input.sourceWorkspaceId.trim()) {
    throw new TypeError("A verified organization and source workspace identity are required.");
  }
  const now = Date.parse(input.now);
  if (!Number.isFinite(now)) throw new TypeError("A valid server timestamp is required for approval verification.");
  const approval = input.approval;
  if (!approval || approval.state !== "approved" ||
      approval.actionType !== "company.workspace_import.commit" ||
      !approval.target || approval.target.resourceType !== "company_workspace_import" ||
      approval.target.resourceId !== `${input.organizationId}:${input.sourceWorkspaceId}`) {
    throw new TypeError("The approval is not an approved workspace-import action for this exact organization and source workspace.");
  }
  if (!approval.payloadHash || !/^sha256:[a-f0-9]{64}$/.test(approval.payloadHash) ||
      !approval.decision || approval.decision.outcome !== "approved" ||
      approval.decision.payloadHash !== approval.payloadHash ||
      !approval.policyVersion || !approval.expiresAt || !Number.isFinite(Date.parse(approval.expiresAt)) ||
      Date.parse(approval.expiresAt) <= now) {
    throw new TypeError("The approved decision, payload digest, policy version or expiry is invalid.");
  }
  const snapshot = input.snapshot;
  if (!snapshot || snapshot.actionType !== approval.actionType ||
      snapshot.target?.resourceType !== approval.target.resourceType ||
      snapshot.target?.resourceId !== approval.target.resourceId ||
      snapshot.payloadHash !== approval.payloadHash ||
      !/^sha256:[a-f0-9]{64}$/.test(snapshot.payloadHash) ||
      !/^sha256:[a-f0-9]{64}$/.test(snapshot.previewHash ?? "") ||
      typeof snapshot.payloadSnapshot !== "string" || snapshot.payloadSnapshot.length < 2 ||
      snapshot.payloadSnapshot.length > 2_000_000) {
    throw new TypeError("The immutable import snapshot does not match the approved action, target and digest.");
  }
  let parsed: unknown;
  try { parsed = JSON.parse(snapshot.payloadSnapshot); }
  catch { throw new TypeError("The approved import snapshot is not valid JSON."); }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed) ||
      canonicalizeSourcePayload(parsed) !== snapshot.payloadSnapshot) {
    throw new TypeError("The approved import snapshot must be canonical JSON.");
  }
  const value = parsed as Record<string, unknown>;
  if (typeof value.mappingContractVersion !== "string" ||
      !value.preview || typeof value.preview !== "object" || Array.isArray(value.preview) ||
      !value.sourceRecords || typeof value.sourceRecords !== "object" || Array.isArray(value.sourceRecords) ||
      !value.principalMappings || typeof value.principalMappings !== "object" || Array.isArray(value.principalMappings) ||
      !Array.isArray(value.decisions)) {
    throw new TypeError("The approved import snapshot is missing required source, mapping or decision evidence.");
  }
  const sourceRecords = value.sourceRecords as Record<string, unknown>;
  const principalMappings = value.principalMappings as Record<string, unknown>;
  const reviewed = principalMappings.reviewed;
  const resolved = principalMappings.resolved;
  if (!Array.isArray(sourceRecords.projects) || !Array.isArray(sourceRecords.tasks) ||
      !Array.isArray(sourceRecords.people) || !Array.isArray(reviewed) ||
      !resolved || typeof resolved !== "object" || Array.isArray(resolved)) {
    throw new TypeError("The approved import snapshot contains incomplete source or principal mapping evidence.");
  }
  const binding = createImportApprovalBinding({
    organizationId: input.organizationId,
    sourceWorkspaceId: input.sourceWorkspaceId,
    mappingContractVersion: value.mappingContractVersion,
    preview: value.preview,
    decisions: value.decisions as ReviewedImportDecision[],
    sourceRecords: {
      projects: sourceRecords.projects as Record<string, unknown>[],
      tasks: sourceRecords.tasks as Record<string, unknown>[],
      people: sourceRecords.people as LocalImportPerson[],
    },
    reviewedPrincipalMappings: reviewed as ReviewedPrincipalMapping[],
    principalMappingResolution: resolved as ImportPrincipalMappingResult,
  });
  const expectedPayloadHash = fingerprintSourceRecord("company-import-approval-payload-v1", {
    actionType: binding.actionType,
    target: binding.target,
    previewHash: binding.previewHash,
    immutableSnapshot: binding.immutableSnapshot,
  });
  if (binding.immutableSnapshot !== snapshot.payloadSnapshot ||
      binding.previewHash !== snapshot.previewHash ||
      binding.payloadHash !== snapshot.payloadHash ||
      expectedPayloadHash !== approval.payloadHash) {
    throw new TypeError("The approved import snapshot or recomputed payload digest does not match the human-approved decision.");
  }
  const frozenSourceRecords = deepFreeze({
    projects: sourceRecords.projects as Record<string, unknown>[],
    tasks: sourceRecords.tasks as Record<string, unknown>[],
    people: sourceRecords.people as LocalImportPerson[],
  });
  const frozenPrincipalMappings = deepFreeze({
    reviewed: reviewed as ReviewedPrincipalMapping[],
    resolved: resolved as ImportPrincipalMappingResult,
  });
  const frozenPreview = deepFreeze(value.preview as Record<string, unknown>);
  const frozenDecisions = deepFreeze(value.decisions as ReviewedImportDecision[]);
  return Object.freeze({
    approval,
    binding,
    snapshot: Object.freeze({
      mappingContractVersion: value.mappingContractVersion,
      preview: frozenPreview,
      sourceRecords: frozenSourceRecords,
      principalMappings: frozenPrincipalMappings,
      decisions: frozenDecisions,
    }),
  });
}
