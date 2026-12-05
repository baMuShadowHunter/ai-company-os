import type { OrganizationContext } from "../identity/organization-context.ts";
import type { ApprovalRequest, ApprovalTransitionResult } from "../../domain/approval.ts";
import { ApprovalForbiddenError, type ApprovalPayloadSnapshot, type ApprovalService } from "../approvals/approval-service.ts";
import { createImportApprovalBinding, type ReviewedImportDecision } from "../../domain/import-approval-binding.ts";
import type { ReviewedPrincipalMapping } from "../../domain/import-principal-mapping.ts";
import type {
  WorkspaceImportPreviewService,
  LocalWorkspaceImportSource,
} from "./workspace-import-preview-service.ts";

export interface WorkspaceImportApprovalPolicy {
  resolve(input: {
    readonly context: OrganizationContext;
    readonly requestedAt: string;
  }): Promise<{ readonly policyVersion: string; readonly expiresAt: string }>;
}
export interface WorkspaceImportApprovalClock { now(): string; }
export interface SubmitWorkspaceImportApprovalCommand {
  readonly sourceWorkspace: LocalWorkspaceImportSource;
  readonly principalMappings: readonly ReviewedPrincipalMapping[];
  readonly decisions: readonly ReviewedImportDecision[];
}
export type SubmitWorkspaceImportApprovalResult =
  | {
      readonly ok: true;
      readonly approval: ApprovalRequest;
      readonly preview: import("../../domain/migration-preview.ts").MigrationPreview;
      readonly payloadHash: string;
      readonly previewHash: string;
    }
  | {
      readonly ok: false;
      readonly code: "forbidden" | "invalid_preview" | "unresolved_principal_mapping" |
        "invalid_reviewed_decisions" | "policy_unavailable" | "approval_submission_failed";
      readonly message: string;
      readonly approvalDraftId?: string;
      readonly preview?: import("../../domain/migration-preview.ts").MigrationPreview;
    };

/**
 * Builds the approval payload exclusively from the server-generated preview,
 * server-resolved tenant directory mappings and complete source records.
 * This service submits a request for human review; it never writes projects/tasks.
 */
export class WorkspaceImportApprovalService {
  private readonly previews: WorkspaceImportPreviewService;
  private readonly approvals: ApprovalService;
  private readonly policy: WorkspaceImportApprovalPolicy;
  private readonly clock: WorkspaceImportApprovalClock;
  private readonly mappingContractVersion: string;

  constructor(input: {
    readonly previews: WorkspaceImportPreviewService;
    readonly approvals: ApprovalService;
    readonly policy: WorkspaceImportApprovalPolicy;
    readonly clock: WorkspaceImportApprovalClock;
    readonly mappingContractVersion: string;
  }) {
    if (!input.mappingContractVersion.trim() || input.mappingContractVersion.length > 200) {
      throw new TypeError("A bounded server-owned import mapping contract version is required.");
    }
    this.previews = input.previews;
    this.approvals = input.approvals;
    this.policy = input.policy;
    this.clock = input.clock;
    this.mappingContractVersion = input.mappingContractVersion;
  }

  async submit(
    context: OrganizationContext,
    command: SubmitWorkspaceImportApprovalCommand,
  ): Promise<SubmitWorkspaceImportApprovalResult> {
    const prepared = await this.previews.prepare(context, {
      sourceWorkspace: command.sourceWorkspace,
      principalMappings: command.principalMappings,
    });
    if (!prepared.ok) {
      return {
        ok: false,
        code: prepared.code === "forbidden" ? "forbidden" : "invalid_preview",
        message: prepared.message,
      };
    }
    if (!prepared.principalMappings.safeToCommit) {
      return {
        ok: false,
        code: "unresolved_principal_mapping",
        message: "Every required project owner and supplied accountable owner must resolve to an active principal in this organization before approval can be requested.",
        preview: prepared.preview,
      };
    }

    let binding;
    try {
      binding = createImportApprovalBinding({
        organizationId: context.organizationId,
        sourceWorkspaceId: command.sourceWorkspace.workspaceId,
        mappingContractVersion: this.mappingContractVersion,
        preview: prepared.preview,
        decisions: command.decisions,
        sourceRecords: prepared.sourceRecords,
        reviewedPrincipalMappings: command.principalMappings,
        principalMappingResolution: prepared.principalMappings,
      });
    } catch (error) {
      return {
        ok: false,
        code: "invalid_reviewed_decisions",
        message: error instanceof Error ? error.message : "The reviewed import decisions could not be bound safely.",
        preview: prepared.preview,
      };
    }

    const requestedAt = this.clock.now();
    let policy: { readonly policyVersion: string; readonly expiresAt: string };
    try {
      policy = await this.policy.resolve({ context, requestedAt });
      if (!Number.isFinite(Date.parse(requestedAt)) || !policy || typeof policy.policyVersion !== "string" || !policy.policyVersion.trim() ||
          policy.policyVersion.length > 200 || typeof policy.expiresAt !== "string" ||
          !Number.isFinite(Date.parse(policy.expiresAt)) || Date.parse(policy.expiresAt) <= Date.parse(requestedAt)) {
        throw new TypeError("The approval policy returned an invalid version or expiry.");
      }
    } catch {
      return {
        ok: false,
        code: "policy_unavailable",
        message: "A valid server-side approval policy and expiry could not be established. No approval request was created.",
        preview: prepared.preview,
      };
    }

    const snapshot: ApprovalPayloadSnapshot = {
      actionType: binding.actionType,
      target: binding.target,
      payloadHash: binding.payloadHash,
      previewHash: binding.previewHash,
      payloadSnapshot: binding.immutableSnapshot,
    };
    let transition: ApprovalTransitionResult;
    try {
      transition = await this.approvals.createRequest(
        context,
        {
          type: "request",
          actionType: binding.actionType,
          target: binding.target,
          payloadHash: binding.payloadHash,
          policyVersion: policy.policyVersion,
          expiresAt: policy.expiresAt,
        },
        snapshot,
      );
    } catch (error) {
      if (error instanceof ApprovalForbiddenError) {
        return {
          ok: false,
          code: "forbidden",
          message: "Approval request permission is no longer active for this principal. Refresh the workspace and review permissions before retrying.",
          preview: prepared.preview,
        };
      }
      return {
        ok: false,
        code: "approval_submission_failed",
        message: "The atomic approval request could not be persisted. The database transaction rolled back; no import writes were performed.",
        preview: prepared.preview,
      };
    }
    if (!transition?.ok) {
      return {
        ok: false,
        code: "approval_submission_failed",
        message: transition?.message ?? "The atomic approval request could not be persisted.",
        preview: prepared.preview,
      };
    }
    return {
      ok: true,
      approval: transition.approval,
      preview: prepared.preview,
      payloadHash: binding.payloadHash,
      previewHash: binding.previewHash,
    };
  }
}
