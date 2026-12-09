import type { FounderWorkspaceContext } from "../../domain/founder-workspace.ts";
import {
  validateFounderWorkspaceState,
  type FounderWorkspaceDocument,
  type FounderWorkspaceState,
} from "../../domain/founder-workspace-document.ts";

export interface FounderWorkspaceDocumentRepositoryPort {
  get(context: FounderWorkspaceContext): Promise<FounderWorkspaceDocument | null>;
  replace(
    context: FounderWorkspaceContext,
    expectedVersion: number,
    state: FounderWorkspaceState,
  ): Promise<FounderWorkspaceDocument | null>;
}

export type FounderWorkspaceDocumentResult =
  | { readonly ok: true; readonly document: FounderWorkspaceDocument | null }
  | {
      readonly ok: false;
      readonly code: "forbidden" | "invalid_input" | "version_conflict";
      readonly message: string;
      readonly currentVersion?: number;
    };

/**
 * The canonical five-collection Founder workspace snapshot.
 * First creation is an explicit client action with expectedVersion=0.
 */
export class FounderWorkspaceDocumentService {
  private readonly repository: FounderWorkspaceDocumentRepositoryPort;

  constructor(dependencies: { readonly repository: FounderWorkspaceDocumentRepositoryPort }) {
    this.repository = dependencies.repository;
  }

  async read(context: FounderWorkspaceContext): Promise<FounderWorkspaceDocumentResult> {
    if (!context || context.actorKind !== "founder") {
      return { ok: false, code: "forbidden", message: "Only the Founder can access the workspace document." };
    }
    return { ok: true, document: await this.repository.get(context) };
  }

  async replace(
    context: FounderWorkspaceContext,
    expectedVersion: number,
    input: unknown,
  ): Promise<FounderWorkspaceDocumentResult> {
    if (!context || context.actorKind !== "founder") {
      return { ok: false, code: "forbidden", message: "Only the Founder can update the workspace document." };
    }
    if (!Number.isInteger(expectedVersion) || expectedVersion < 0) {
      return { ok: false, code: "invalid_input", message: "A non-negative expected version is required." };
    }

    const validation = validateFounderWorkspaceState(input);
    if (!validation.ok) {
      return { ok: false, code: "invalid_input", message: validation.message };
    }

    const saved = await this.repository.replace(context, expectedVersion, validation.state);
    if (saved) return { ok: true, document: saved };

    const current = await this.repository.get(context);
    return {
      ok: false,
      code: "version_conflict",
      message: "The cloud workspace changed on another device. The newer version was not overwritten; reload it and review your local copy before trying again.",
      currentVersion: current?.version ?? 0,
    };
  }
}
