export interface CompanyOsRuntimeConfig {
  readonly databaseUrl: string;
  readonly supabaseUrl: string;
  readonly supabasePublishableKey: string;
  readonly geminiApiKey?: string;
  readonly geminiModel?: string;
}
export class InvalidCompanyOsRuntimeConfigError extends Error {
  constructor(message: string) { super(message); this.name = "InvalidCompanyOsRuntimeConfigError"; }
}
export function readCompanyOsRuntimeConfig(env: Readonly<Record<string, string | undefined>>): CompanyOsRuntimeConfig | null {
  const keys = ["DATABASE_URL", "SUPABASE_URL", "SUPABASE_PUBLISHABLE_KEY"] as const;
  const present = keys.filter((key) => typeof env[key] === "string" && env[key]!.trim().length > 0);
  if (present.length === 0) return null;
  if (present.length !== keys.length) throw new InvalidCompanyOsRuntimeConfigError("DATABASE_URL, SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY must be configured together.");
  const databaseUrl = env.DATABASE_URL!.trim();
  const supabaseUrl = env.SUPABASE_URL!.trim();
  const supabasePublishableKey = env.SUPABASE_PUBLISHABLE_KEY!.trim();
  let parsed: URL;
  try { parsed = new URL(databaseUrl); } catch { throw new InvalidCompanyOsRuntimeConfigError("DATABASE_URL must be a valid PostgreSQL connection URL."); }
  if (parsed.protocol !== "postgres:" && parsed.protocol !== "postgresql:") throw new InvalidCompanyOsRuntimeConfigError("DATABASE_URL must use the PostgreSQL protocol.");
  let username: string;
  try { username = decodeURIComponent(parsed.username); } catch { throw new InvalidCompanyOsRuntimeConfigError("DATABASE_URL has an invalid username."); }
  if (username !== "company_os_backend" && !username.startsWith("company_os_backend.")) throw new InvalidCompanyOsRuntimeConfigError("DATABASE_URL must use the restricted company_os_backend role, never postgres or service_role.");
  const local = ["localhost", "127.0.0.1", "::1", "[::1]"].includes(parsed.hostname);
  if (!local && !["require", "verify-ca", "verify-full"].includes(parsed.searchParams.get("sslmode") ?? "")) throw new InvalidCompanyOsRuntimeConfigError("Remote DATABASE_URL connections must require TLS with sslmode=require or stronger.");
  let auth: URL;
  try { auth = new URL(supabaseUrl); } catch { throw new InvalidCompanyOsRuntimeConfigError("SUPABASE_URL must be a valid HTTPS URL."); }
  if (auth.protocol !== "https:" && !(local && auth.protocol === "http:")) throw new InvalidCompanyOsRuntimeConfigError("SUPABASE_URL must use HTTPS.");
  if (!supabasePublishableKey || supabasePublishableKey.length > 4096) throw new InvalidCompanyOsRuntimeConfigError("SUPABASE_PUBLISHABLE_KEY is invalid.");
  const geminiApiKey = env.GEMINI_API_KEY?.trim();
  const geminiModel = env.GEMINI_MODEL?.trim();
  if (!!geminiApiKey !== !!geminiModel) throw new InvalidCompanyOsRuntimeConfigError("GEMINI_API_KEY and GEMINI_MODEL must be configured together.");
  if (geminiApiKey && (geminiApiKey.length > 4096 || !/^[A-Za-z0-9._-]{1,100}$/.test(geminiModel!))) throw new InvalidCompanyOsRuntimeConfigError("Gemini provider configuration is invalid.");
  return { databaseUrl, supabaseUrl, supabasePublishableKey, ...(geminiApiKey && geminiModel ? { geminiApiKey, geminiModel } : {}) };
}
