import type { ActiveOrganizationPrincipal } from "../../domain/import-principal-mapping.ts";

/** Reads active principal IDs only from the authenticated tenant's authoritative directory. */
export interface ImportPrincipalDirectoryReader {
  listActive(organizationId: string): Promise<readonly ActiveOrganizationPrincipal[]>;
}
