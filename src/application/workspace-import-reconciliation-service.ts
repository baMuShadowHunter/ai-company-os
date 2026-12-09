import type { OrganizationContext } from "./identity/organization-context.ts";
import { decideImportReplay, fingerprintSourceRecord, validateSourceRecordIdentity, type ImportReplayDecision, type SourceRecordIdentity } from "../domain/source-import-identity.ts";


export interface WorkspaceImportReconciliationInput {
  readonly sourceWorkspaceId: string;
  readonly sourceRecordKind: "project" | "task";
  readonly sourceRecordId: string;
  readonly idempotencyKey: string;
  readonly mappingContractVersion: string;
  readonly sourcePayload: unknown;
}
export interface ImportLedgerMatches { readonly existingByIdentity: import("../domain/source-import-identity.ts").ExistingImportRecord | null; readonly existingByIdempotencyKey: import("../domain/source-import-identity.ts").ExistingImportRecord | null; }
export interface WorkspaceImportReconciliationRepository {
  findMatches(input: { readonly organizationId: string; readonly identity: SourceRecordIdentity; readonly idempotencyKey: string }): Promise<ImportLedgerMatches>;
}
export interface WorkspaceImportReconciliationAuthorization {
  isAllowed(input: { readonly actorPrincipalId: string; readonly organizationId: string; readonly permission: "approval.read" }): Promise<boolean>;
}
export class ImportReconciliationForbiddenError extends Error {
  constructor() { super("The principal is not authorized to inspect workspace import reconciliation."); this.name = "ImportReconciliationForbiddenError"; }
}
export class WorkspaceImportReconciliationService {
  private readonly authorization: WorkspaceImportReconciliationAuthorization;
  private readonly repository: WorkspaceImportReconciliationRepository;
  constructor(input: { authorization: WorkspaceImportReconciliationAuthorization; repository: WorkspaceImportReconciliationRepository }) {
    this.authorization = input.authorization; this.repository = input.repository;
  }
  async reconcile(context: OrganizationContext, input: WorkspaceImportReconciliationInput): Promise<{ readonly sourceFingerprint: string; readonly decision: ImportReplayDecision }> {
    const allowed = await this.authorization.isAllowed({
      actorPrincipalId: context.principalId, organizationId: context.organizationId, permission: "approval.read",
    });
    if (!allowed) throw new ImportReconciliationForbiddenError();
    const identity = validateSourceRecordIdentity({
      organizationId: context.organizationId, sourceWorkspaceId: input.sourceWorkspaceId,
      sourceRecordKind: input.sourceRecordKind, sourceRecordId: input.sourceRecordId,
    });
    const sourceFingerprint = fingerprintSourceRecord(input.mappingContractVersion, input.sourcePayload);
    const matches = await this.repository.findMatches({
      organizationId: context.organizationId, identity, idempotencyKey: input.idempotencyKey,
    });
    const decision = decideImportReplay({
      identity, sourceFingerprint, idempotencyKey: input.idempotencyKey,
      existingByIdentity: matches.existingByIdentity, existingByIdempotencyKey: matches.existingByIdempotencyKey,
    });
    return { sourceFingerprint, decision };
  }
}
