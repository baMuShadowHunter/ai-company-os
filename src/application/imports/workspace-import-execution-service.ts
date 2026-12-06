import type { OrganizationContext } from "../identity/organization-context.ts";
import type {
  WorkspaceImportExecutionInput,
  WorkspaceImportExecutionResult,
} from "../../domain/workspace-import-execution.ts";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface WorkspaceImportExecutionAuthorizationPort {
  isAllowed(input: {
    readonly actorPrincipalId: string;
    readonly organizationId: string;
    readonly permission: "workspace_import.execute";
  }): Promise<boolean>;
}
export interface WorkspaceImportExecutionRepositoryPort {
  execute(input: WorkspaceImportExecutionInput): Promise<WorkspaceImportExecutionResult>;
}
export interface WorkspaceImportExecutionCommand {
  readonly approvalRequestId: string;
  readonly expectedApprovalVersion: number;
}
export class WorkspaceImportExecutionForbiddenError extends Error {
  constructor() {
    super("This principal is not authorized to execute workspace imports in the selected organization.");
    this.name = "WorkspaceImportExecutionForbiddenError";
  }
}

/**
 * The caller is authorized as a human/agent principal through the organization
 * RBAC policy. The actual database executor is injected from server config and
 * is never accepted from the command or request body.
 */
export class WorkspaceImportExecutionService {
  private readonly authorization: WorkspaceImportExecutionAuthorizationPort;
  private readonly repository: WorkspaceImportExecutionRepositoryPort;
  private readonly executorPrincipalId: string;

  constructor(input: {
    readonly authorization: WorkspaceImportExecutionAuthorizationPort;
    readonly repository: WorkspaceImportExecutionRepositoryPort;
    readonly executorPrincipalId: string;
  }) {
    if (!UUID.test(input.executorPrincipalId)) {
      throw new TypeError("A server-configured workspace import executor principal UUID is required.");
    }
    this.authorization = input.authorization;
    this.repository = input.repository;
    this.executorPrincipalId = input.executorPrincipalId;
  }

  async execute(
    context: OrganizationContext,
    command: WorkspaceImportExecutionCommand,
  ): Promise<WorkspaceImportExecutionResult> {
    if (!context || !UUID.test(context.principalId) || !UUID.test(context.organizationId) ||
        !command || !UUID.test(command.approvalRequestId) ||
        !Number.isSafeInteger(command.expectedApprovalVersion) || command.expectedApprovalVersion < 0) {
      throw new TypeError("Workspace import execution requires a verified organization context and valid approval version.");
    }
    if (context.principalKind !== "human") throw new WorkspaceImportExecutionForbiddenError();
    const allowed = await this.authorization.isAllowed({
      actorPrincipalId: context.principalId,
      organizationId: context.organizationId,
      permission: "workspace_import.execute",
    });
    if (!allowed) throw new WorkspaceImportExecutionForbiddenError();

    return this.repository.execute({
      organizationId: context.organizationId,
      approvalRequestId: command.approvalRequestId,
      expectedApprovalVersion: command.expectedApprovalVersion,
      executorPrincipalId: this.executorPrincipalId,
    });
  }
}
