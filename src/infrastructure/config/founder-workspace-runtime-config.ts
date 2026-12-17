export interface FounderWorkspaceRuntimeConfig {
  readonly databaseUrl: string;
}

export class InvalidFounderWorkspaceRuntimeConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "InvalidFounderWorkspaceRuntimeConfigError";
  }
}

const DEFERRED_LOGIN_VARIABLES = [
  "OWNER_EMAIL",
  "OWNER_PASSWORD_HASH",
  "OWNER_WORKSPACE_ID",
  "OWNER_PRINCIPAL_ID",
  "SESSION_TTL_HOURS",
  "FOUNDER_WORKSPACE_ID",
  "FOUNDER_PRINCIPAL_ID",
  "SUPABASE_URL",
  "SUPABASE_PUBLISHABLE_KEY",
] as const;

/**
 * Reads only the private PostgreSQL connection needed by the single Founder
 * workspace runtime. The workspace and actor IDs always come from the private
 * database bootstrap function; no legacy IDs or browser-auth configuration
 * are accepted here.
 */
export function readFounderWorkspaceRuntimeConfig(
  env: Readonly<Record<string, string | undefined>>,
): FounderWorkspaceRuntimeConfig | null {
  if (DEFERRED_LOGIN_VARIABLES.some(key => Boolean(env[key]?.trim()))) {
    throw new InvalidFounderWorkspaceRuntimeConfigError(
      "Company OS login, Supabase browser authentication, and legacy Founder ID aliases are not part of the current runtime.",
    );
  }

  const databaseUrl = env.DATABASE_URL?.trim();
  if (!databaseUrl) return null;

  let parsed: URL;
  try {
    parsed = new URL(databaseUrl);
  } catch {
    throw new InvalidFounderWorkspaceRuntimeConfigError("DATABASE_URL must be a valid PostgreSQL connection URL.");
  }
  if (parsed.protocol !== "postgres:" && parsed.protocol !== "postgresql:") {
    throw new InvalidFounderWorkspaceRuntimeConfigError("DATABASE_URL must use the PostgreSQL protocol.");
  }

  let username: string;
  try {
    username = decodeURIComponent(parsed.username);
  } catch {
    throw new InvalidFounderWorkspaceRuntimeConfigError("DATABASE_URL has an invalid username.");
  }
  if (username !== "company_os_backend" && !username.startsWith("company_os_backend.")) {
    throw new InvalidFounderWorkspaceRuntimeConfigError(
      "DATABASE_URL must use the restricted company_os_backend role, never postgres or service_role.",
    );
  }

  const local = ["localhost", "127.0.0.1", "::1", "[::1]"].includes(parsed.hostname);
  if (!local && !["require", "verify-ca", "verify-full"].includes(parsed.searchParams.get("sslmode") ?? "")) {
    throw new InvalidFounderWorkspaceRuntimeConfigError(
      "Remote DATABASE_URL connections must require TLS with sslmode=require or stronger.",
    );
  }

  return { databaseUrl };
}
