export type FounderActorKind = "founder" | "ai_employee" | "system";

/**
 * Server-derived workspace and actor identity for the single Founder workspace.
 * These identifiers are not login credentials and must never be selected by
 * browser request data.
 */
export interface FounderWorkspaceContext {
  readonly workspaceId: string;
  readonly actorId: string;
  readonly actorKind: FounderActorKind;
}
