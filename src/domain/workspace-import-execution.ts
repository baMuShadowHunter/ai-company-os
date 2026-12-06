export interface WorkspaceImportExecutionInput {
  readonly organizationId: string;
  readonly approvalRequestId: string;
  readonly expectedApprovalVersion: number;
  /** Resolved from trusted server configuration; never accept this from HTTP input. */
  readonly executorPrincipalId: string;
}
export interface WorkspaceImportExecutionRecord {
  readonly kind: "project" | "task";
  readonly sourceRecordId: string;
  readonly outcome: "created" | "reused" | "skipped";
  readonly targetId: string | null;
}
export interface WorkspaceImportExecutionResult {
  readonly status: "executed" | "replayed" | "reconciled";
  readonly organizationId: string;
  readonly approvalRequestId: string;
  readonly approvalVersion: number;
  readonly records: readonly WorkspaceImportExecutionRecord[];
}
