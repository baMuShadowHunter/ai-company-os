import { canonicalizeSourcePayload, fingerprintSourceRecord, validateSourceRecordIdentity, type SourceRecordKind } from "./source-import-identity.ts";
import type { LocalImportPerson, ReviewedPrincipalMapping, ImportPrincipalMappingResult } from "./import-principal-mapping.ts";
export type ImportDecisionAction = "create" | "reuse" | "skip";
export interface ReviewedImportDecision {
  readonly sourceRecordKind: SourceRecordKind;
  readonly sourceRecordId: string;
  readonly sourceFingerprint: string;
  readonly action: ImportDecisionAction;
  readonly targetRecordId: string | null;
  readonly expectedTargetVersion: number | null;
  readonly statusDecision: string | null;
}
export interface ImportSourceRecords { readonly projects: readonly Record<string, unknown>[]; readonly tasks: readonly Record<string, unknown>[]; readonly people: readonly LocalImportPerson[]; }
export interface ImportApprovalBinding {
  readonly actionType: "company.workspace_import.commit";
  readonly target: { readonly resourceType: "company_workspace_import"; readonly resourceId: string };
  readonly previewHash: string;
  readonly payloadHash: string;
  readonly immutableSnapshot: string;
}
function recordArray(value: unknown, label: string): Record<string, unknown>[] {
  if (!Array.isArray(value)) throw new TypeError(`Import preview ${label} must be an array.`);
  return value.map((item) => {
    if (!item || typeof item !== "object" || Array.isArray(item)) throw new TypeError(`Import preview ${label} contains an invalid record.`);
    return item as Record<string, unknown>;
  });
}
function readVersionInventory(preview: Record<string, unknown>): Map<SourceRecordKind, Map<string, number>> {
  const raw = preview.cloudVersions;
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw new TypeError("Import preview must include its cloud version inventory.");
  const inventory = raw as Record<string, unknown>;
  const result = new Map<SourceRecordKind, Map<string, number>>();
  for (const kind of ["project", "task"] as const) {
    const records = recordArray(inventory[kind === "project" ? "projects" : "tasks"], `${kind} versions`);
    const versions = new Map<string, number>();
    for (const record of records) {
      if (typeof record.id !== "string" || !record.id.trim() || !Number.isSafeInteger(record.version) || (record.version as number) < 0) throw new TypeError(`Import preview contains invalid cloud ${kind} version evidence.`);
      if (versions.has(record.id)) throw new TypeError(`Import preview contains duplicate cloud ${kind} version evidence.`);
      versions.set(record.id, record.version as number);
    }
    result.set(kind, versions);
  }
  return result;
}
/** Bind explicit human-reviewed decisions to the exact read-only preview and captured cloud versions. */
export function createImportApprovalBinding(input: {
  readonly organizationId: string;
  readonly sourceWorkspaceId: string;
  readonly mappingContractVersion: string;
  readonly preview: unknown;
  readonly decisions: readonly ReviewedImportDecision[];
  readonly sourceRecords: ImportSourceRecords;
  readonly reviewedPrincipalMappings: readonly ReviewedPrincipalMapping[];
  readonly principalMappingResolution: ImportPrincipalMappingResult;
}): ImportApprovalBinding {
  const identity = validateSourceRecordIdentity({ organizationId: input.organizationId, sourceWorkspaceId: input.sourceWorkspaceId, sourceRecordKind: "project", sourceRecordId: "approval-binding" });
  if (typeof input.mappingContractVersion !== "string" || !input.mappingContractVersion.trim() || input.mappingContractVersion.length > 200) throw new TypeError("A bounded mapping contract version is required.");
  if (!input.preview || typeof input.preview !== "object" || Array.isArray(input.preview)) throw new TypeError("A complete import preview object is required.");
  const preview = input.preview as Record<string, unknown>;
  if (preview.workspaceId !== identity.sourceWorkspaceId) throw new TypeError("Import preview workspace identity does not match the approved source workspace.");
  if (preview.writesEnabled !== false) throw new TypeError("Only a read-only import preview can be submitted for approval.");
  const projects = recordArray(preview.projects, "projects");
  const tasks = recordArray(preview.tasks, "tasks");
  const expected = new Map<string, Record<string, unknown>>();
  for (const [kind, records, idField] of [["project", projects, "localProjectId"], ["task", tasks, "localTaskId"]] as const) {
    for (const record of records) {
      if (typeof record[idField] !== "string" || !record[idField].trim()) throw new TypeError("Import preview contains a project/task without a source ID.");
      const key = `${kind}:${record[idField] as string}`;
      if (expected.has(key)) throw new TypeError("Import preview contains duplicate source record identities.");
      expected.set(key, record);
    }
  }
  if (!Array.isArray(input.decisions) || input.decisions.length !== expected.size) throw new TypeError("Every preview source record must be represented exactly once by an explicit reviewed decision.");
  const sourceProjects = recordArray(input.sourceRecords?.projects, "source projects");
  const sourceTasks = recordArray(input.sourceRecords?.tasks, "source tasks");
  const sourceByIdentity = new Map<string, Record<string, unknown>>();
  for (const [kind, records] of [["project", sourceProjects], ["task", sourceTasks]] as const) {
    for (const record of records) {
      if (typeof record.id !== "string" || !record.id.trim()) throw new TypeError("Every source record must have a stable local ID.");
      const key = `${kind}:${record.id}`;
      if (sourceByIdentity.has(key)) throw new TypeError("Source records contain duplicate stable identities.");
      sourceByIdentity.set(key, record);
    }
  }
  if (sourceByIdentity.size !== expected.size || [...expected.keys()].some(key => !sourceByIdentity.has(key))) {
    throw new TypeError("Complete source project/task records must match every preview identity exactly once.");
  }
  if (sourceProjects.length !== projects.length || sourceTasks.length !== tasks.length) {
    throw new TypeError("Source record collections must match the preview project/task collections.");
  }
  const sourcePeople = recordArray(input.sourceRecords?.people, "source people");
  if (sourcePeople.length !== Number((preview.sourceCounts as Record<string, unknown> | undefined)?.people ?? -1)) {
    throw new TypeError("Complete source people records must match the preview people count exactly.");
  }
  const personIds = new Set<string>();
  for (const person of sourcePeople) {
    if (typeof person.id !== "string" || !person.id.trim() || typeof person.name !== "string" || !person.name.trim() || personIds.has(person.id)) {
      throw new TypeError("Source people must contain unique stable IDs and non-empty names.");
    }
    personIds.add(person.id);
  }
  if (!Array.isArray(input.reviewedPrincipalMappings)) throw new TypeError("Explicit reviewed principal mappings are required.");
  const reviewedPrincipalMappings = input.reviewedPrincipalMappings.map(mapping => {
    if (!mapping || typeof mapping.localPersonId !== "string" || !personIds.has(mapping.localPersonId) ||
        typeof mapping.principalId !== "string" || !mapping.principalId.trim()) {
      throw new TypeError("Every reviewed principal mapping must reference a source person and a non-empty principal ID.");
    }
    return { localPersonId: mapping.localPersonId, principalId: mapping.principalId };
  }).sort((left, right) => left.localPersonId.localeCompare(right.localPersonId));
  if (new Set(reviewedPrincipalMappings.map(mapping => mapping.localPersonId)).size !== reviewedPrincipalMappings.length) {
    throw new TypeError("A source person may have only one reviewed principal mapping.");
  }
  const principalMappingResolution = input.principalMappingResolution;
  if (!principalMappingResolution || principalMappingResolution.safeToCommit !== true ||
      !Array.isArray(principalMappingResolution.issues) || principalMappingResolution.issues.length !== 0 ||
      !principalMappingResolution.projectOwnerPrincipalIds || typeof principalMappingResolution.projectOwnerPrincipalIds !== "object" ||
      !principalMappingResolution.taskAccountableOwnerPrincipalIds || typeof principalMappingResolution.taskAccountableOwnerPrincipalIds !== "object" ||
      !Array.isArray(principalMappingResolution.preservedLocalOnlyReferences)) {
    throw new TypeError("Only a server-resolved, issue-free principal mapping result can be bound to CEO approval.");
  }
  const versions = readVersionInventory(preview);
  const seen = new Set<string>();
  const decisions = input.decisions.map((decision) => {
    const source = validateSourceRecordIdentity({ organizationId: identity.organizationId, sourceWorkspaceId: identity.sourceWorkspaceId, sourceRecordKind: decision.sourceRecordKind, sourceRecordId: decision.sourceRecordId });
    const key = `${source.sourceRecordKind}:${source.sourceRecordId}`;
    const previewRecord = expected.get(key);
    if (!previewRecord || seen.has(key)) throw new TypeError("Reviewed decisions must map each preview source record exactly once.");
    seen.add(key);
    const sourcePayload = sourceByIdentity.get(key);
    if (!sourcePayload) throw new TypeError("A reviewed source record payload is missing.");
    const serverFingerprint = fingerprintSourceRecord(input.mappingContractVersion, sourcePayload);
    if (decision.sourceFingerprint !== serverFingerprint) throw new TypeError("Reviewed source fingerprint does not match the server-computed source record payload.");
    if (decision.action !== "create" && decision.action !== "reuse" && decision.action !== "skip") throw new TypeError("A supported explicit import decision is required.");
    if (decision.action === "reuse") {
      if (typeof decision.targetRecordId !== "string" || !decision.targetRecordId.trim() || !Number.isSafeInteger(decision.expectedTargetVersion) || (decision.expectedTargetVersion as number) < 0) throw new TypeError("Reusing a cloud record requires its exact ID and version.");
      const currentVersion = versions.get(source.sourceRecordKind)?.get(decision.targetRecordId);
      if (currentVersion === undefined || currentVersion !== decision.expectedTargetVersion) throw new TypeError("Reviewed target version does not match the captured cloud inventory.");
    } else if (decision.targetRecordId !== null || decision.expectedTargetVersion !== null) {
      throw new TypeError("Create and skip decisions must not claim an existing cloud target or version.");
    }
    if (source.sourceRecordKind === "project") {
      if (decision.action === "create" && previewRecord.status !== "candidate_create") {
        throw new TypeError("A project can be created only when the approved preview classifies it as candidate_create.");
      }
      if (decision.action === "reuse" && previewRecord.status !== "candidate_match_review") {
        throw new TypeError("A project can be reused only when the approved preview contains one unambiguous candidate match.");
      }
      if (decision.statusDecision !== null) {
        if (decision.action !== "create" || previewRecord.cloudStatusMapping !== "requires_review") {
          throw new TypeError("A project status override is allowed only for a create decision whose preview explicitly requires status review.");
        }
        if (decision.statusDecision !== "active" && decision.statusDecision !== "archived") {
          throw new TypeError("A reviewed cloud project status must be active or archived.");
        }
      }
      if (decision.action === "create" && previewRecord.cloudStatusMapping === "requires_review" && !decision.statusDecision) {
        throw new TypeError("This project's local status requires an explicit reviewed cloud status decision.");
      }
    } else {
      if (previewRecord.status === "blocked_unmapped_project" && decision.action !== "skip") {
        throw new TypeError("A task with an unmapped or ambiguous parent project must remain local or be skipped.");
      }
      if (decision.action !== "skip" && previewRecord.status !== "manual_identity_review") {
        throw new TypeError("A task can be created or reused only after its parent project is safely mapped.");
      }
      if (decision.statusDecision !== null) throw new TypeError("Task status decisions are not supported by this mapping contract; imported tasks begin as drafts.");
    }
    return { sourceRecordKind: source.sourceRecordKind, sourceRecordId: source.sourceRecordId, sourceFingerprint: decision.sourceFingerprint, action: decision.action, targetRecordId: decision.targetRecordId, expectedTargetVersion: decision.expectedTargetVersion, statusDecision: decision.statusDecision };
  }).sort((left, right) => left.sourceRecordKind.localeCompare(right.sourceRecordKind) || left.sourceRecordId.localeCompare(right.sourceRecordId));
  const decisionByIdentity = new Map(decisions.map(decision => [`${decision.sourceRecordKind}:${decision.sourceRecordId}`, decision]));
  for (const decision of decisions) {
    if (decision.sourceRecordKind !== "task" || decision.action === "skip") continue;
    const taskPayload = sourceByIdentity.get(`task:${decision.sourceRecordId}`);
    const parentId = taskPayload?.projectId;
    if (typeof parentId !== "string" || !parentId.trim()) throw new TypeError("A task create/reuse decision requires its stable local parent project identity.");
    const parentDecision = decisionByIdentity.get(`project:${parentId}`);
    if (!parentDecision || parentDecision.action === "skip") {
      throw new TypeError("A task cannot be created or reused when its parent project is missing or skipped.");
    }
  }
  const actionType = "company.workspace_import.commit" as const;
  const target = { resourceType: "company_workspace_import" as const, resourceId: `${identity.organizationId}:${identity.sourceWorkspaceId}` };
  const previewHash = fingerprintSourceRecord(input.mappingContractVersion, preview);
  const immutableSnapshot = canonicalizeSourcePayload({
    mappingContractVersion: input.mappingContractVersion, preview,
    sourceRecords: { projects: sourceProjects, tasks: sourceTasks, people: sourcePeople },
    principalMappings: { reviewed: reviewedPrincipalMappings, resolved: principalMappingResolution },
    decisions, previewHash,
  });
  if (immutableSnapshot.length > 2_000_000) throw new TypeError("The complete approved import snapshot exceeds the durable approval payload limit.");
  const payloadHash = fingerprintSourceRecord("company-import-approval-payload-v1", { actionType, target, previewHash, immutableSnapshot });
  return Object.freeze({ actionType, target: Object.freeze(target), previewHash, payloadHash, immutableSnapshot });
}
