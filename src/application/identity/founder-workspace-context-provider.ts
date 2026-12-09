import type { FounderWorkspaceContext } from "../../domain/founder-workspace.ts";

export interface FounderWorkspaceContextProviderPort {
  /**
   * Resolves the one active Founder context through a server-only bootstrap.
   * Implementations must never accept workspace or actor IDs from clients.
   */
  load(): Promise<FounderWorkspaceContext>;
}
