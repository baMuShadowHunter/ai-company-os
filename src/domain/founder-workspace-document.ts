import type { FounderWorkspaceContext } from "./founder-workspace.ts";

export interface FounderWorkspaceState {
  readonly workspaceId: string;
  readonly projects: readonly Record<string, unknown>[];
  readonly tasks: readonly Record<string, unknown>[];
  readonly people: readonly Record<string, unknown>[];
  readonly decisions: readonly Record<string, unknown>[];
  readonly plans: readonly Record<string, unknown>[];
  readonly [key: string]: unknown;
}

export interface FounderWorkspaceDocument {
  readonly state: FounderWorkspaceState;
  readonly version: number;
  readonly updatedAt: string | null;
}

export interface FounderWorkspaceDocumentRecord {
  readonly context: FounderWorkspaceContext;
  readonly state: FounderWorkspaceState;
}

const COLLECTIONS = ["projects", "tasks", "people", "decisions", "plans"] as const;
const MAX_RECORDS_PER_COLLECTION = 10000;
const MAX_WORKSPACE_BYTES = 8 * 1024 * 1024;

export type FounderWorkspaceStateValidation =
  | { readonly ok: true; readonly state: FounderWorkspaceState; readonly serialized: string }
  | { readonly ok: false; readonly message: string };

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

/**
 * Validates the outer workspace structure and stable record IDs, but deliberately
 * keeps each record payload lossless. Unrecognized fields and historical values
 * must survive cloud round trips until their semantics are explicitly mapped.
 */
export function validateFounderWorkspaceState(
  value: unknown,
): FounderWorkspaceStateValidation {
  if (!isPlainRecord(value)) {
    return { ok: false, message: "Workspace state must be a JSON object." };
  }
  if (
    typeof value.workspaceId !== "string" ||
    value.workspaceId.trim().length === 0 ||
    value.workspaceId.length > 200
  ) {
    return { ok: false, message: "A source workspace identity is required for migration provenance." };
  }

  let totalRecords = 0;
  for (const collection of COLLECTIONS) {
    const rows = value[collection];
    if (!Array.isArray(rows) || rows.length > MAX_RECORDS_PER_COLLECTION) {
      return { ok: false, message: 'The "' + collection + '" collection is missing or exceeds its supported size.' };
    }
    totalRecords += rows.length;
    const ids = new Set<string>();
    for (let index = 0; index < rows.length; index += 1) {
      const row = rows[index];
      if (!isPlainRecord(row) || typeof row.id !== "string" || !row.id.trim() || row.id.length > 200) {
        return {
          ok: false,
          message: 'The "' + collection + '" collection contains an invalid record at row ' + (index + 1) + ".",
        };
      }
      if (ids.has(row.id)) {
        return {
          ok: false,
          message: 'The "' + collection + '" collection contains duplicate record ID "' + row.id + '".',
        };
      }
      ids.add(row.id);
    }
  }
  if (totalRecords > 30000) {
    return { ok: false, message: "The workspace contains more than 30,000 records." };
  }

  let serialized: string;
  try {
    serialized = JSON.stringify(value);
  } catch {
    return { ok: false, message: "Workspace state could not be serialized as JSON." };
  }
  if (typeof serialized !== "string") {
    return { ok: false, message: "Workspace state could not be serialized as JSON." };
  }
  if (Buffer.byteLength(serialized, "utf8") > MAX_WORKSPACE_BYTES) {
    return { ok: false, message: "Workspace state exceeds the 8 MiB storage limit." };
  }

  return {
    ok: true,
    state: value as unknown as FounderWorkspaceState,
    serialized,
  };
}
