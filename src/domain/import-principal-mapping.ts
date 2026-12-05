import { validateSourceRecordIdentity } from "./source-import-identity.ts";

export interface LocalImportPerson {
  readonly id: string;
  readonly name: string;
}
export interface ActiveOrganizationPrincipal {
  readonly id: string;
  readonly status: "active" | "inactive" | "suspended";
}
export interface ReviewedPrincipalMapping {
  readonly localPersonId: string;
  readonly principalId: string;
}
export interface ImportPrincipalMappingIssue {
  readonly code: "invalid_person" | "duplicate_person" | "invalid_mapping" | "duplicate_mapping" | "unknown_local_person" | "unknown_or_inactive_principal" | "unresolved_reference" | "ambiguous_reference";
  readonly recordKind: "project" | "task" | "mapping";
  readonly recordId: string;
  readonly field: string;
  readonly message: string;
}
export interface ImportPrincipalMappingResult {
  readonly safeToCommit: boolean;
  readonly projectOwnerPrincipalIds: Readonly<Record<string, string>>;
  readonly taskAccountableOwnerPrincipalIds: Readonly<Record<string, string>>;
  readonly issues: readonly ImportPrincipalMappingIssue[];
  readonly preservedLocalOnlyReferences: readonly {
    readonly recordKind: "project" | "task";
    readonly recordId: string;
    readonly field: "managerProfileId" | "assignee";
    readonly localReference: string;
    readonly reason: string;
  }[];
}
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
function nonBlank(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}
function records(value: unknown, label: string): Record<string, unknown>[] {
  if (!Array.isArray(value)) throw new TypeError(`${label} must be an array.`);
  return value.map((item) => {
    if (!item || typeof item !== "object" || Array.isArray(item)) throw new TypeError(`${label} contains an invalid record.`);
    return item as Record<string, unknown>;
  });
}

/**
 * Resolve local owner references only through an explicit human-reviewed mapping
 * to an active principal in the authenticated organization directory.
 * This function performs no lookup, authorization, persistence, or cloud writes.
 */
export function resolveImportPrincipalMappings(input: {
  readonly organizationId: string;
  readonly sourceWorkspaceId: string;
  readonly people: readonly LocalImportPerson[];
  readonly projects: readonly Record<string, unknown>[];
  readonly tasks: readonly Record<string, unknown>[];
  readonly directory: readonly ActiveOrganizationPrincipal[];
  readonly mappings: readonly ReviewedPrincipalMapping[];
}): ImportPrincipalMappingResult {
  const identity = validateSourceRecordIdentity({
    organizationId: input.organizationId,
    sourceWorkspaceId: input.sourceWorkspaceId,
    sourceRecordKind: "project",
    sourceRecordId: "principal-mapping-validation",
  });
  const issues: ImportPrincipalMappingIssue[] = [];
  const localPeople = new Map<string, LocalImportPerson>();
  const names = new Map<string, string[]>();
  for (const person of input.people) {
    if (!nonBlank(person?.id) || !nonBlank(person?.name)) {
      issues.push({ code: "invalid_person", recordKind: "mapping", recordId: String(person?.id ?? ""), field: "people", message: "Every local person needs a stable ID and non-empty name." });
      continue;
    }
    if (localPeople.has(person.id)) {
      issues.push({ code: "duplicate_person", recordKind: "mapping", recordId: person.id, field: "people.id", message: "Local person IDs must be unique." });
      continue;
    }
    localPeople.set(person.id, person);
    names.set(person.name.trim().toLocaleLowerCase("en-US"), [...(names.get(person.name.trim().toLocaleLowerCase("en-US")) ?? []), person.id]);
  }
  const principals = new Map<string, ActiveOrganizationPrincipal>();
  for (const principal of input.directory) {
    if (!nonBlank(principal?.id) || !UUID.test(principal.id) || principals.has(principal.id)) {
      throw new TypeError("The authenticated organization directory contains an invalid or duplicate principal ID.");
    }
    principals.set(principal.id, principal);
  }
  const mappings = new Map<string, string>();
  const mappedPrincipalIds = new Set<string>();
  for (const mapping of input.mappings) {
    if (!nonBlank(mapping?.localPersonId) || !nonBlank(mapping?.principalId) || !UUID.test(mapping.principalId)) {
      issues.push({ code: "invalid_mapping", recordKind: "mapping", recordId: String(mapping?.localPersonId ?? ""), field: "mapping", message: "A mapping requires a local person ID and a valid organization principal UUID." });
      continue;
    }
    if (mappings.has(mapping.localPersonId)) {
      issues.push({ code: "duplicate_mapping", recordKind: "mapping", recordId: mapping.localPersonId, field: "mapping.localPersonId", message: "A local person may have only one reviewed principal mapping." });
      continue;
    }
    if (!localPeople.has(mapping.localPersonId)) {
      issues.push({ code: "unknown_local_person", recordKind: "mapping", recordId: mapping.localPersonId, field: "mapping.localPersonId", message: "The mapping refers to a person absent from the approved source workspace." });
      continue;
    }
    const principal = principals.get(mapping.principalId);
    if (!principal || principal.status !== "active") {
      issues.push({ code: "unknown_or_inactive_principal", recordKind: "mapping", recordId: mapping.localPersonId, field: "mapping.principalId", message: "The mapped principal is not an active member in the authenticated organization directory." });
      continue;
    }
    if (mappedPrincipalIds.has(mapping.principalId)) {
      issues.push({ code: "duplicate_mapping", recordKind: "mapping", recordId: mapping.localPersonId, field: "mapping.principalId", message: "Multiple local people cannot be collapsed onto one cloud principal by this mapping contract." });
      continue;
    }
    mappings.set(mapping.localPersonId, mapping.principalId);
    mappedPrincipalIds.add(mapping.principalId);
  }
  function resolveReference(reference: unknown, kind: "project" | "task", recordId: string, field: string, required: boolean): string | null {
    if (!nonBlank(reference)) {
      if (required) issues.push({ code: "unresolved_reference", recordKind: kind, recordId, field, message: "Cloud project creation requires an explicit owner mapped to an active organization principal." });
      return null;
    }
    let localPersonId: string | null = localPeople.has(reference) ? reference : null;
    if (!localPersonId) {
      const matches = names.get(reference.trim().toLocaleLowerCase("en-US")) ?? [];
      if (matches.length > 1) {
        issues.push({ code: "ambiguous_reference", recordKind: kind, recordId, field, message: "The local person name matches multiple profiles; use an explicit stable local person ID in the source record." });
        return null;
      }
      localPersonId = matches[0] ?? null;
    }
    if (!localPersonId) {
      issues.push({ code: "unresolved_reference", recordKind: kind, recordId, field, message: "The local reference does not identify exactly one person in the approved source workspace." });
      return null;
    }
    const principalId = mappings.get(localPersonId);
    if (!principalId) {
      issues.push({ code: "unresolved_reference", recordKind: kind, recordId, field, message: "The referenced local person has no reviewed mapping to an active organization principal." });
      return null;
    }
    return principalId;
  }
  const projectOwnerPrincipalIds: Record<string, string> = {};
  for (const project of input.projects) {
    if (!nonBlank(project?.id)) throw new TypeError("Every source project must have a stable local ID.");
    const owner = resolveReference(project.owner, "project", project.id, "owner", true);
    if (owner) projectOwnerPrincipalIds[project.id] = owner;
  }
  const taskAccountableOwnerPrincipalIds: Record<string, string> = {};
  const preservedLocalOnlyReferences: ImportPrincipalMappingResult["preservedLocalOnlyReferences"][number][] = [];
  for (const task of input.tasks) {
    if (!nonBlank(task?.id)) throw new TypeError("Every source task must have a stable local ID.");
    if (nonBlank(task.accountableManagerProfileId)) {
      const owner = resolveReference(task.accountableManagerProfileId, "task", task.id, "accountableManagerProfileId", false);
      if (owner) taskAccountableOwnerPrincipalIds[task.id] = owner;
    }
    if (nonBlank(task.assignee)) preservedLocalOnlyReferences.push({
      recordKind: "task", recordId: task.id, field: "assignee", localReference: task.assignee,
      reason: "Imported cloud tasks begin in draft state; assignee text is preserved in the approved source snapshot and is not converted into an assignment.",
    });
  }
  for (const project of input.projects) {
    if (nonBlank(project.managerProfileId)) preservedLocalOnlyReferences.push({
      recordKind: "project", recordId: String(project.id), field: "managerProfileId", localReference: project.managerProfileId,
      reason: "The current cloud project schema has an owner but no separate manager field; this reference remains in the approved source snapshot.",
    });
  }
  return Object.freeze({
    safeToCommit: issues.length === 0,
    projectOwnerPrincipalIds: Object.freeze(projectOwnerPrincipalIds),
    taskAccountableOwnerPrincipalIds: Object.freeze(taskAccountableOwnerPrincipalIds),
    issues: Object.freeze(issues),
    preservedLocalOnlyReferences: Object.freeze(preservedLocalOnlyReferences),
  });
}
