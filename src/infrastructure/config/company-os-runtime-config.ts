export interface CompanyOsRuntimeConfig { readonly databaseUrl?: string; readonly supabaseUrl?: string; readonly supabasePublishableKey?: string; readonly geminiApiKey?: string; readonly geminiModel?: string; }
export class InvalidCompanyOsRuntimeConfigError extends Error { constructor(message: string) { super(message); this.name = "InvalidCompanyOsRuntimeConfigError"; } }
export function readCompanyOsRuntimeConfig(env: Readonly<Record<string, string | undefined>>): CompanyOsRuntimeConfig | null {
 const databaseUrl=env.DATABASE_URL?.trim(),supabaseUrl=env.SUPABASE_URL?.trim(),supabasePublishableKey=env.SUPABASE_PUBLISHABLE_KEY?.trim(),geminiApiKey=env.GEMINI_API_KEY?.trim(),geminiModel=env.GEMINI_MODEL?.trim();
 if(!!supabaseUrl!==!!supabasePublishableKey)throw new InvalidCompanyOsRuntimeConfigError("SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY must be configured together.");
 if(databaseUrl&&(!supabaseUrl||!supabasePublishableKey))throw new InvalidCompanyOsRuntimeConfigError("DATABASE_URL requires SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY so the server can verify identities.");
 if(!!geminiApiKey!==!!geminiModel)throw new InvalidCompanyOsRuntimeConfigError("GEMINI_API_KEY and GEMINI_MODEL must be configured together.");
 if(!databaseUrl&&!supabaseUrl&&!geminiApiKey)return null;
 if(databaseUrl){let parsed:URL;try{parsed=new URL(databaseUrl);}catch{throw new InvalidCompanyOsRuntimeConfigError("DATABASE_URL must be a valid PostgreSQL connection URL.");}
  if(parsed.protocol!=="postgres:"&&parsed.protocol!=="postgresql:")throw new InvalidCompanyOsRuntimeConfigError("DATABASE_URL must use the PostgreSQL protocol.");
  let username:string;try{username=decodeURIComponent(parsed.username);}catch{throw new InvalidCompanyOsRuntimeConfigError("DATABASE_URL has an invalid username.");}
  if(username!=="company_os_backend"&&!username.startsWith("company_os_backend."))throw new InvalidCompanyOsRuntimeConfigError("DATABASE_URL must use the restricted company_os_backend role, never postgres or service_role.");
  const local=["localhost","127.0.0.1","::1","[::1]"].includes(parsed.hostname);
  if(!local&&!["require","verify-ca","verify-full"].includes(parsed.searchParams.get("sslmode")??""))throw new InvalidCompanyOsRuntimeConfigError("Remote DATABASE_URL connections must require TLS with sslmode=require or stronger.");
 }
 if(supabaseUrl){let auth:URL;try{auth=new URL(supabaseUrl);}catch{throw new InvalidCompanyOsRuntimeConfigError("SUPABASE_URL must be a valid HTTPS URL.");}
  const local=["localhost","127.0.0.1","::1","[::1]"].includes(auth.hostname);
  if(auth.protocol!=="https:"&&!(local&&auth.protocol==="http:"))throw new InvalidCompanyOsRuntimeConfigError("SUPABASE_URL must use HTTPS.");
  if(!supabasePublishableKey||supabasePublishableKey.length>4096)throw new InvalidCompanyOsRuntimeConfigError("SUPABASE_PUBLISHABLE_KEY is invalid.");
 }
 if(geminiApiKey&&(geminiApiKey.length>4096||!/^[A-Za-z0-9._-]{1,100}$/.test(geminiModel!)))throw new InvalidCompanyOsRuntimeConfigError("Gemini provider configuration is invalid.");
 return{...(databaseUrl?{databaseUrl}:{}),...(supabaseUrl&&supabasePublishableKey?{supabaseUrl,supabasePublishableKey}:{}),...(geminiApiKey&&geminiModel?{geminiApiKey,geminiModel}:{})};
}
