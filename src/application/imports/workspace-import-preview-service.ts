import type { OrganizationContext } from "../identity/organization-context.ts";
import type { ProjectService } from "../projects/project-service.ts";
import type { TaskService } from "../tasks/task-service.ts";
import type { ImportPrincipalDirectoryReader } from "./import-principal-directory.ts";
import type { LocalImportPerson, ReviewedPrincipalMapping, ImportPrincipalMappingResult } from "../../domain/import-principal-mapping.ts";
import { resolveImportPrincipalMappings } from "../../domain/import-principal-mapping.ts";
import { buildMigrationPreview, type MigrationPreview } from "../../domain/migration-preview.ts";
import { validateSourceRecordIdentity } from "../../domain/source-import-identity.ts";
import type { ApprovalAuthorizationPort } from "../approvals/approval-service.ts";

const PAGE_SIZE = 100;
const MAX_INVENTORY = 5000;

export interface LocalWorkspaceImportSource {
  readonly workspaceId: string;
  readonly projects: readonly (Record<string, unknown> & { readonly id: string; readonly key: string; readonly name: string; readonly status?: string })[];
  readonly tasks: readonly (Record<string, unknown> & { readonly id: string; readonly projectId: string; readonly title: string })[];
  readonly people: readonly LocalImportPerson[];
  readonly decisions?: readonly unknown[];
  readonly plans?: readonly unknown[];
}
export interface PrepareWorkspaceImportPreviewCommand {
  readonly sourceWorkspace: LocalWorkspaceImportSource;
  readonly principalMappings: readonly ReviewedPrincipalMapping[];
}
export interface WorkspaceImportPreviewResult {
  readonly ok: true;
  readonly preview: MigrationPreview;
  readonly principalMappings: ImportPrincipalMappingResult;
  readonly sourceRecords: {
    readonly projects: readonly Record<string, unknown>[];
    readonly tasks: readonly Record<string, unknown>[];
    readonly people: readonly LocalImportPerson[];
  };
  readonly localOnlyCollections: {
    readonly people: number;
    readonly decisions: number;
    readonly plans: number;
  };
}
export type WorkspaceImportPreviewFailureCode = "forbidden" | "invalid_source" | "inventory_unavailable" | "inventory_inconsistent" | "directory_unavailable";
export type WorkspaceImportPreviewServiceResult = WorkspaceImportPreviewResult | {
  readonly ok: false;
  readonly code: WorkspaceImportPreviewFailureCode;
  readonly message: string;
};
export interface WorkspaceImportPreviewClock { now(): string; }

export class WorkspaceImportPreviewService {
  private readonly authorization: ApprovalAuthorizationPort;
  private readonly projects: Pick<ProjectService, "list">;
  private readonly tasks: Pick<TaskService, "list">;
  private readonly principals: ImportPrincipalDirectoryReader;
  private readonly clock: WorkspaceImportPreviewClock;

  constructor(dependencies: {
    readonly authorization: ApprovalAuthorizationPort;
    readonly projects: Pick<ProjectService, "list">;
    readonly tasks: Pick<TaskService, "list">;
    readonly principals: ImportPrincipalDirectoryReader;
    readonly clock: WorkspaceImportPreviewClock;
  }) {
    this.authorization = dependencies.authorization;
    this.projects = dependencies.projects;
    this.tasks = dependencies.tasks;
    this.principals = dependencies.principals;
    this.clock = dependencies.clock;
  }

  async prepare(
    context: OrganizationContext,
    command: PrepareWorkspaceImportPreviewCommand,
  ): Promise<WorkspaceImportPreviewServiceResult> {
    const allowed = await this.authorization.isAllowed({
      actorPrincipalId: context.principalId,
      organizationId: context.organizationId,
      permission: "approval.request",
    });
    if (!allowed) return { ok: false, code: "forbidden", message: "The principal cannot prepare an action for human approval." };

    let source: LocalWorkspaceImportSource;
    try {
      source = validateSourceWorkspace(context.organizationId, command?.sourceWorkspace);
    } catch (error) {
      return { ok: false, code: "invalid_source", message: error instanceof Error ? error.message : "The source workspace is invalid." };
    }

    let cloudProjects: Awaited<ReturnType<typeof loadProjectInventory>>;
    let cloudTasks: Awaited<ReturnType<typeof loadTaskInventory>>;
    try {
      cloudProjects = await loadProjectInventory(this.projects, context);
      cloudTasks = await loadTaskInventory(this.tasks, context);
    } catch (error) {
      if (error instanceof InventoryInconsistentError) return { ok: false, code: "inventory_inconsistent", message: error.message };
      if (error instanceof InventoryForbiddenError) return { ok: false, code: "forbidden", message: error.message };
      return { ok: false, code: "inventory_unavailable", message: "The complete cloud project/task inventory could not be verified. Refresh later; no import action was created." };
    }

    let directory;
    try {
      directory = await this.principals.listActive(context.organizationId);
    } catch {
      return { ok: false, code: "directory_unavailable", message: "The authenticated organization's active principal directory is unavailable. No identity mapping was approved." };
    }

    let preview: MigrationPreview;
    let principalMappings: ImportPrincipalMappingResult;
    try {
      preview = buildMigrationPreview(source, { projects: cloudProjects, tasks: cloudTasks }, this.clock.now());
      principalMappings = resolveImportPrincipalMappings({
        people: source.people,
        projects: source.projects,
        tasks: source.tasks,
        directory,
        mappings: command.principalMappings ?? [],
      });
    } catch (error) {
      return { ok: false, code: "invalid_source", message: error instanceof Error ? error.message : "The import preview could not be prepared safely." };
    }

    return {
      ok: true,
      preview,
      principalMappings,
      sourceRecords: { projects: source.projects, tasks: source.tasks, people: source.people },
      localOnlyCollections: {
        people: source.people.length,
        decisions: source.decisions?.length ?? 0,
        plans: source.plans?.length ?? 0,
      },
    };
  }
}

class InventoryForbiddenError extends Error { constructor(message: string) { super(message); this.name = "InventoryForbiddenError"; } }
class InventoryInconsistentError extends Error {
  constructor(message: string) { super(message); this.name = "InventoryInconsistentError"; }
}
async function loadProjectInventory(service: Pick<ProjectService, "list">, context: OrganizationContext) {
  return loadPages(async offset => {
    const result = await service.list(context, { limit: PAGE_SIZE, offset });
    if (!result.ok) { if (result.code === "forbidden") throw new InventoryForbiddenError("Project inventory access is not authorized."); throw new InventoryInconsistentError("Project inventory pagination request was invalid."); }
    return {
      items: result.page.items.map(project => ({
        id: project.id, key: project.key, name: project.name, status: project.status, version: project.version,
      })),
      total: result.page.total, limit: result.page.limit, offset: result.page.offset,
    };
  }, "project");
}
async function loadTaskInventory(service: Pick<TaskService, "list">, context: OrganizationContext) {
  return loadPages(async offset => {
    const result = await service.list(context, { limit: PAGE_SIZE, offset });
    if (!result.ok) { if (result.code === "forbidden") throw new InventoryForbiddenError("Task inventory access is not authorized."); throw new InventoryInconsistentError("Task inventory pagination request was invalid."); }
    return {
      items: result.page.items.map(task => ({
        id: task.id, projectId: task.projectId, title: task.title, state: task.state, version: task.version,
      })),
      total: result.page.total, limit: result.page.limit, offset: result.page.offset,
    };
  }, "task");
}
async function loadPages<T extends { readonly id: string }>(
  fetchPage: (offset: number) => Promise<{ readonly items: readonly T[]; readonly total: number; readonly limit: number; readonly offset: number }>,
  label: string,
): Promise<T[]> {
  const records: T[] = [];
  const identities = new Set<string>();
  let expectedTotal: number | null = null;
  let offset = 0;
  while (expectedTotal === null || offset < expectedTotal) {
    const page = await fetchPage(offset);
    if (!Number.isSafeInteger(page.total) || page.total < 0 || page.total > MAX_INVENTORY ||
        page.limit !== PAGE_SIZE || page.offset !== offset || !Array.isArray(page.items)) {
      throw new InventoryInconsistentError(`The cloud ${label} inventory returned invalid pagination evidence.`);
    }
    if (expectedTotal === null) expectedTotal = page.total;
    else if (page.total !== expectedTotal) throw new InventoryInconsistentError(`The cloud ${label} inventory changed while pages were being read. Generate a fresh preview.`);
    const expectedPageSize = Math.min(PAGE_SIZE, expectedTotal - offset);
    if (page.items.length !== expectedPageSize) throw new InventoryInconsistentError(`The cloud ${label} inventory page was incomplete or unexpectedly empty.`);
    for (const record of page.items) {
      if (!record || typeof record.id !== "string" || !record.id.trim() || identities.has(record.id)) {
        throw new InventoryInconsistentError(`The cloud ${label} inventory contains invalid or duplicate identities.`);
      }
      identities.add(record.id);
      records.push(record);
    }
    offset += page.items.length;
    if (expectedTotal === 0) break;
  }
  if (records.length !== expectedTotal) throw new InventoryInconsistentError(`The cloud ${label} inventory count does not match its reported total.`);
  return records;
}
function validateSourceWorkspace(organizationId: string, value: unknown): LocalWorkspaceImportSource {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new TypeError("A complete local workspace source object is required.");
  const source = value as Record<string, unknown>;
  if (!Array.isArray(source.projects) || !Array.isArray(source.tasks) || !Array.isArray(source.people)) {
    throw new TypeError("The source workspace must include project, task and people arrays.");
  }
  validateSourceRecordIdentity({ organizationId, sourceWorkspaceId: source.workspaceId as string, sourceRecordKind: "project", sourceRecordId: "workspace-validation" });
  const projectIds = new Set<string>();
  for (const [index, item] of source.projects.entries()) {
    if (!item || typeof item !== "object" || Array.isArray(item)) throw new TypeError(`Source project ${index + 1} is invalid.`);
    const project = item as Record<string, unknown>;
    if (typeof project.id !== "string" || typeof project.key !== "string" || typeof project.name !== "string" ||
        !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(project.key) || project.key.length > 48 ||
        !project.name.trim() || project.name.trim().length > 120 ||
        (project.status !== undefined && typeof project.status !== "string")) throw new TypeError(`Source project ${index + 1} requires a stable ID, valid cloud-compatible key, bounded name and optional text status.`);
    validateSourceRecordIdentity({ organizationId, sourceWorkspaceId: source.workspaceId as string, sourceRecordKind: "project", sourceRecordId: project.id });
    if (projectIds.has(project.id)) throw new TypeError("Source workspace contains duplicate project IDs.");
    projectIds.add(project.id);
  }
  const taskIds = new Set<string>();
  for (const [index, item] of source.tasks.entries()) {
    if (!item || typeof item !== "object" || Array.isArray(item)) throw new TypeError(`Source task ${index + 1} is invalid.`);
    const task = item as Record<string, unknown>;
    if (typeof task.id !== "string" || typeof task.title !== "string" || typeof task.projectId !== "string" ||
        !task.title.trim() || task.title.trim().length > 200 || !task.projectId.trim() ||
        (task.description !== undefined && (typeof task.description !== "string" || task.description.length > 20000))) throw new TypeError(`Source task ${index + 1} requires a stable ID, bounded title, parent project ID and bounded optional description.`);
    validateSourceRecordIdentity({ organizationId, sourceWorkspaceId: source.workspaceId as string, sourceRecordKind: "task", sourceRecordId: task.id });
    if (taskIds.has(task.id)) throw new TypeError("Source workspace contains duplicate task IDs.");
    taskIds.add(task.id);
  }
  if (source.decisions !== undefined && !Array.isArray(source.decisions)) throw new TypeError("Source decisions must be an array when supplied.");
  if (source.plans !== undefined && !Array.isArray(source.plans)) throw new TypeError("Source plans must be an array when supplied.");
  return source as unknown as LocalWorkspaceImportSource;
}
