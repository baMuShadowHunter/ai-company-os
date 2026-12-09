import { readCompanyOsRuntimeConfig, InvalidCompanyOsRuntimeConfigError } from "./company-os-runtime-config.ts";

export interface FounderWorkspaceRuntimeConfig {
  readonly databaseUrl: string;
}

/**
 * Runtime settings for the Founder-only persistence model.
 * Workspace and actor IDs are always resolved from the private DB bootstrap
 * function; legacy environment aliases are deliberately rejected.
 */
export function readFounderWorkspaceRuntimeConfig(
  env: Readonly<Record<string, string | undefined>>,
): FounderWorkspaceRuntimeConfig | null {
  if (env.FOUNDER_WORKSPACE_ID?.trim() || env.FOUNDER_PRINCIPAL_ID?.trim()) {
    throw new InvalidCompanyOsRuntimeConfigError(
      "Founder workspace and actor IDs must come from company_os.bootstrap_founder_context(), not legacy environment variables.",
    );
  }

  const config = readCompanyOsRuntimeConfig(env);
  if (!config?.databaseUrl) return null;
  return { databaseUrl: config.databaseUrl };
}
