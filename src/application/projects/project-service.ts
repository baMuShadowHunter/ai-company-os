import type { OrganizationContext } from "../identity/organization-context.ts";
import {
  createProject,
  type NewProject,
  type Project,
} from "../../domain/project.ts";

export interface PageRequest { readonly limit: number; readonly offset: number; }
export interface PageResult<T> { readonly items: readonly T[]; readonly total: number; readonly limit: number; readonly offset: number; }
function validPage(page: PageRequest): boolean { return Number.isInteger(page.limit) && page.limit >= 1 && page.limit <= 100 && Number.isInteger(page.offset) && page.offset >= 0 && page.offset <= 1000000; }

export type ProjectPermission = "project.create" | "project.read";

export interface ProjectAuthorizationPort {
  isAllowed(input: {
    readonly actorPrincipalId: string;
    readonly organizationId: string;
    readonly permission: ProjectPermission;
    readonly resourceId?: string;
  }): Promise<boolean>;
}

export interface ProjectRepositoryPort {
  create(project: Project): Promise<Project>;
  findById(organizationId: string, projectId: string): Promise<Project | null>;
  list(organizationId: string, page: PageRequest): Promise<PageResult<Project>>;
}

export interface ProjectIdGenerator {
  next(): string;
}

export interface ProjectClock {
  now(): string;
}

export interface CreateProjectCommand {
  readonly key: string;
  readonly name: string;
  readonly ownerPrincipalId: string;
}

export type ProjectServiceErrorCode =
  | "forbidden"
  | "not_found"
  | "invalid_input"
  | "conflict"
  | "owner_not_active_member";

export type ProjectServiceResult =
  | { readonly ok: true; readonly project: Project }
  | {
      readonly ok: false;
      readonly code: ProjectServiceErrorCode;
      readonly message: string;
    };

export class ProjectConflictError extends Error {
  constructor() {
    super("A project with this key or identity already exists in the organization.");
    this.name = "ProjectConflictError";
  }
}

export class ProjectPrincipalNotActiveMemberError extends Error {
  constructor() {
    super("Project owner and creator must be active members of the organization.");
    this.name = "ProjectPrincipalNotActiveMemberError";
  }
}

export interface ProjectServiceDependencies {
  readonly authorization: ProjectAuthorizationPort;
  readonly repository: ProjectRepositoryPort;
  readonly ids: ProjectIdGenerator;
  readonly clock: ProjectClock;
}

/**
 * Application use cases for the first project slice.
 *
 * The OrganizationContext must be supplied by the authenticated HTTP boundary.
 * Authorization is checked here; tenant ownership is independently enforced by
 * the repository's PostgreSQL transaction and constraints.
 */
export class ProjectService {
  private readonly dependencies: ProjectServiceDependencies;

  constructor(dependencies: ProjectServiceDependencies) {
    this.dependencies = dependencies;
  }

  async create(
    context: OrganizationContext,
    command: CreateProjectCommand,
  ): Promise<ProjectServiceResult> {
    const allowed = await this.dependencies.authorization.isAllowed({
      actorPrincipalId: context.principalId,
      organizationId: context.organizationId,
      permission: "project.create",
    });
    if (!allowed) {
      return {
        ok: false,
        code: "forbidden",
        message: "The principal cannot create projects in this organization.",
      };
    }

    let project: Project;
    try {
      const input: NewProject = {
        id: this.dependencies.ids.next(),
        organizationId: context.organizationId,
        key: command.key,
        name: command.name,
        ownerPrincipalId: command.ownerPrincipalId,
        createdByPrincipalId: context.principalId,
        createdAt: this.dependencies.clock.now(),
      };
      project = createProject(input);
    } catch (error) {
      if (error instanceof TypeError) {
        return {
          ok: false,
          code: "invalid_input",
          message: error.message,
        };
      }
      throw error;
    }

    try {
      return {
        ok: true,
        project: await this.dependencies.repository.create(project),
      };
    } catch (error) {
      if (error instanceof ProjectConflictError) {
        return {
          ok: false,
          code: "conflict",
          message: "A project with this key already exists in this organization.",
        };
      }
      if (error instanceof ProjectPrincipalNotActiveMemberError) {
        return {
          ok: false,
          code: "owner_not_active_member",
          message: "The selected project owner must be an active organization member.",
        };
      }
      throw error;
    }
  }

  async list(context: OrganizationContext, page: PageRequest): Promise<{ readonly ok: true; readonly page: PageResult<Project> } | { readonly ok: false; readonly code: "forbidden" | "invalid_input"; readonly message: string }> {
    if (!validPage(page)) return { ok: false, code: "invalid_input", message: "Page limit must be 1–100 and offset must be between 0 and 1,000,000." };
    const allowed = await this.dependencies.authorization.isAllowed({ actorPrincipalId: context.principalId, organizationId: context.organizationId, permission: "project.read" });
    if (!allowed) return { ok: false, code: "forbidden", message: "The principal cannot list projects in this organization." };
    return { ok: true, page: await this.dependencies.repository.list(context.organizationId, page) };
  }

  async get(
    context: OrganizationContext,
    projectId: string,
  ): Promise<ProjectServiceResult> {
    if (typeof projectId !== "string" || projectId.trim().length === 0) {
      return {
        ok: false,
        code: "invalid_input",
        message: "A project ID is required.",
      };
    }

    const allowed = await this.dependencies.authorization.isAllowed({
      actorPrincipalId: context.principalId,
      organizationId: context.organizationId,
      permission: "project.read",
      resourceId: projectId,
    });
    if (!allowed) {
      return {
        ok: false,
        code: "forbidden",
        message: "The principal cannot read this project.",
      };
    }

    const project = await this.dependencies.repository.findById(
      context.organizationId,
      projectId,
    );
    if (!project) {
      return {
        ok: false,
        code: "not_found",
        message: "The requested project was not found.",
      };
    }
    return { ok: true, project };
  }
}
