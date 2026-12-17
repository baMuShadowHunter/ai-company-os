export interface CompanyOsRuntimeConfig {
  readonly databaseUrl?: string;
  readonly geminiApiKey?: string;
  readonly geminiModel?: string;
  readonly founderWorkspaceId?: string;
  readonly founderPrincipalId?: string;
}

export class InvalidCompanyOsRuntimeConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "InvalidCompanyOsRuntimeConfigError";
  }
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function readCompanyOsRuntimeConfig(
  env: Readonly<Record<string, string | undefined>>,
): CompanyOsRuntimeConfig | null {
  const deferredLoginVariables = [
    "OWNER_EMAIL",
    "OWNER_PASSWORD_HASH",
    "OWNER_WORKSPACE_ID",
    "OWNER_PRINCIPAL_ID",
    "SESSION_TTL_HOURS",
    "SUPABASE_URL",
    "SUPABASE_PUBLISHABLE_KEY",
  ];
  if (deferredLoginVariables.some((key) => Boolean(env[key]?.trim()))) {
    throw new InvalidCompanyOsRuntimeConfigError(
      "Company OS app-login and Supabase browser-auth variables are deferred in no-app-login mode. Remove them from this runtime configuration.",
    );
  }

  const databaseUrl = env.DATABASE_URL?.trim();
  const geminiApiKey = env.GEMINI_API_KEY?.trim();
  const geminiModel = env.GEMINI_MODEL?.trim();
  const founderWorkspaceId = env.FOUNDER_WORKSPACE_ID?.trim();
  const founderPrincipalId = env.FOUNDER_PRINCIPAL_ID?.trim();

  if (Boolean(geminiApiKey) !== Boolean(geminiModel)) {
    throw new InvalidCompanyOsRuntimeConfigError(
      "GEMINI_API_KEY and GEMINI_MODEL must be configured together.",
    );
  }

  if (Boolean(founderWorkspaceId) !== Boolean(founderPrincipalId)) {
    throw new InvalidCompanyOsRuntimeConfigError(
      "FOUNDER_WORKSPACE_ID and FOUNDER_PRINCIPAL_ID must be configured together.",
    );
  }

  if (founderWorkspaceId && !UUID.test(founderWorkspaceId)) {
    throw new InvalidCompanyOsRuntimeConfigError("FOUNDER_WORKSPACE_ID must be a UUID.");
  }
  if (founderPrincipalId && !UUID.test(founderPrincipalId)) {
    throw new InvalidCompanyOsRuntimeConfigError("FOUNDER_PRINCIPAL_ID must be a UUID.");
  }

  if (databaseUrl) {
    let parsed: URL;
    try {
      parsed = new URL(databaseUrl);
    } catch {
      throw new InvalidCompanyOsRuntimeConfigError("DATABASE_URL must be a valid PostgreSQL connection URL.");
    }
    if (parsed.protocol !== "postgres:" && parsed.protocol !== "postgresql:") {
      throw new InvalidCompanyOsRuntimeConfigError("DATABASE_URL must use the PostgreSQL protocol.");
    }
    let username: string;
    try {
      username = decodeURIComponent(parsed.username);
    } catch {
      throw new InvalidCompanyOsRuntimeConfigError("DATABASE_URL has an invalid username.");
    }
    if (username !== "company_os_backend" && !username.startsWith("company_os_backend.")) {
      throw new InvalidCompanyOsRuntimeConfigError(
        "DATABASE_URL must use the restricted company_os_backend role, never postgres or service_role.",
      );
    }
    const local = ["localhost", "127.0.0.1", "::1", "[::1]"].includes(parsed.hostname);
    if (!local && !["require", "verify-ca", "verify-full"].includes(parsed.searchParams.get("sslmode") ?? "")) {
      throw new InvalidCompanyOsRuntimeConfigError(
        "Remote DATABASE_URL connections must require TLS with sslmode=require or stronger.",
      );
    }
  }

  if (!databaseUrl && !geminiApiKey && !founderWorkspaceId) return null;

  return {
    ...(databaseUrl ? { databaseUrl } : {}),
    ...(geminiApiKey && geminiModel ? { geminiApiKey, geminiModel } : {}),
    ...(founderWorkspaceId && founderPrincipalId ? { founderWorkspaceId, founderPrincipalId } : {}),
  };
}
