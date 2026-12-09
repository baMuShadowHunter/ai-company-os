const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const PERMISSION=/^[a-z][a-z0-9]*(?:[._-][a-z0-9]+)*$/;

export interface FounderWorkspaceAuthorizationOptions {
  readonly workspaceId:string;
  readonly ownerPrincipalId:string;
}

/**
 * Current-phase authorization boundary: one configured human owner in one
 * configured personal workspace. It intentionally has no role catalog,
 * membership lookup, policy matrix or client-selected workspace.
 *
 * Domain-level controls (for example approval lifecycle/self-review rules and
 * execution admission) remain in their own services. This adapter only proves
 * that an HTTP service call belongs to the configured owner/workspace pair.
 */
export class FounderWorkspaceAuthorization {
  private readonly workspaceId:string;
  private readonly ownerPrincipalId:string;

  constructor(options:FounderWorkspaceAuthorizationOptions) {
    if(!options||!UUID.test(options.workspaceId)||!UUID.test(options.ownerPrincipalId)) {
      throw new TypeError("A valid personal workspace and owner principal are required.");
    }
    this.workspaceId=options.workspaceId;
    this.ownerPrincipalId=options.ownerPrincipalId;
  }

  async isAllowed(input:{
    readonly actorPrincipalId:string;
    readonly organizationId:string;
    readonly permission:string;
    readonly resourceId?:string;
  }):Promise<boolean> {
    if(!input||!UUID.test(input.actorPrincipalId)||!UUID.test(input.organizationId)||
       !PERMISSION.test(input.permission)||
       (input.resourceId!==undefined&&!UUID.test(input.resourceId))) return false;
    return input.actorPrincipalId===this.ownerPrincipalId&&input.organizationId===this.workspaceId;
  }
}
