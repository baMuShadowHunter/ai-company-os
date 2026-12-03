import {
  resolveOrganizationContext,
  type OrganizationContextResult,
  type VerifiedMembership,
  type VerifiedPrincipal,
} from "./organization-context.ts";

/**
 * A credential extracted by the HTTP adapter. The value is sensitive:
 * implementations and callers must never log or persist it.
 */
export interface AuthenticationCredential {
  readonly mechanism: "bearer" | "session";
  readonly value: string;
}

/**
 * Implemented only by a trusted infrastructure adapter. It must validate the
 * credential with its configured authority and resolve the canonical principal
 * from server-side data. It must never trust principal IDs from the request.
 */
export interface IdentityAuthenticationPort {
  verifyCredential(
    credential: AuthenticationCredential,
  ): Promise<VerifiedPrincipal | null>;
}

/**
 * Reads current organization memberships from the authoritative store.
 * Implementations must not accept an organization ID supplied by the client
 * as proof of membership.
 */
export interface OrganizationMembershipReader {
  findForPrincipalInOrganization(
    principalId: string,
    organizationId: string,
  ): Promise<readonly VerifiedMembership[]>;
}

export type CredentialContextError =
  | "identity_not_verified"
  | "authentication_required"
  | "principal_inactive"
  | "invalid_organization"
  | "membership_missing"
  | "membership_ambiguous";

export type CredentialContextResult =
  | {
      readonly ok: true;
      readonly context: Extract<OrganizationContextResult, { ok: true }>["context"];
    }
  | { readonly ok: false; readonly code: CredentialContextError };

export interface OrganizationContextDependencies {
  readonly authentication: IdentityAuthenticationPort;
  readonly memberships: OrganizationMembershipReader;
}

/**
 * Provider-neutral application boundary:
 * credential verification -> canonical principal -> current membership lookup
 * -> organization context. No provider SDK or SQL belongs in this module.
 *
 * Infrastructure failures are allowed to propagate so the HTTP boundary can
 * fail closed with a generic server error; they are not converted to "not
 * authenticated", which would hide outages and produce misleading audit data.
 */
export async function resolveCredentialOrganizationContext(
  credential: AuthenticationCredential | null,
  requestedOrganizationId: string,
  dependencies: OrganizationContextDependencies,
): Promise<CredentialContextResult> {
  if (
    !credential ||
    (credential.mechanism !== "bearer" && credential.mechanism !== "session") ||
    typeof credential.value !== "string" ||
    credential.value.trim().length === 0
  ) {
    return { ok: false, code: "authentication_required" };
  }

  const principal = await dependencies.authentication.verifyCredential(credential);
  if (!principal) {
    return { ok: false, code: "authentication_required" };
  }

  if (principal.status !== "active") {
    return { ok: false, code: "principal_inactive" };
  }

  const memberships = await dependencies.memberships.findForPrincipalInOrganization(
    principal.principalId,
    requestedOrganizationId,
  );

  return resolveOrganizationContext(
    {
      verification: "server_verified",
      principal,
      memberships,
    },
    requestedOrganizationId,
  );
}
