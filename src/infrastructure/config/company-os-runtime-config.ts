export interface CompanyOsRuntimeConfig {
 readonly databaseUrl?:string;
 readonly supabaseUrl?:string;
 readonly supabasePublishableKey?:string;
 readonly geminiApiKey?:string;
 readonly geminiModel?:string;
 readonly ownerEmail?:string;
 readonly ownerPasswordHash?:string;
 readonly ownerWorkspaceId?:string;
 readonly ownerPrincipalId?:string;
 readonly sessionTtlHours:number;
}
export class InvalidCompanyOsRuntimeConfigError extends Error {
 constructor(message:string){super(message);this.name="InvalidCompanyOsRuntimeConfigError";}
}
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const EMAIL=/^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const ARGON2ID=/^\$argon2id\$v=19\$m=\d+,t=\d+,p=\d+\$[A-Za-z0-9+/]+\$[A-Za-z0-9+/]+$/;
export function readCompanyOsRuntimeConfig(env:Readonly<Record<string,string|undefined>>):CompanyOsRuntimeConfig|null{
 const databaseUrl=env.DATABASE_URL?.trim();
 const supabaseUrl=env.SUPABASE_URL?.trim();
 const supabasePublishableKey=env.SUPABASE_PUBLISHABLE_KEY?.trim();
 const geminiApiKey=env.GEMINI_API_KEY?.trim();
 const geminiModel=env.GEMINI_MODEL?.trim();
 const ownerEmail=env.OWNER_EMAIL?.trim().toLowerCase();
 const ownerPasswordHash=env.OWNER_PASSWORD_HASH?.trim();
 const ownerWorkspaceId=env.OWNER_WORKSPACE_ID?.trim();
 const ownerPrincipalId=env.OWNER_PRINCIPAL_ID?.trim();
 const ttlRaw=env.SESSION_TTL_HOURS?.trim();
 const sessionTtlHours=ttlRaw?Number(ttlRaw):168;
 if(!!supabaseUrl!==!!supabasePublishableKey)throw new InvalidCompanyOsRuntimeConfigError("SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY must be configured together.");
 if(!!geminiApiKey!==!!geminiModel)throw new InvalidCompanyOsRuntimeConfigError("GEMINI_API_KEY and GEMINI_MODEL must be configured together.");
 if(databaseUrl){
  let parsed:URL;
  try{parsed=new URL(databaseUrl);}catch{throw new InvalidCompanyOsRuntimeConfigError("DATABASE_URL must be a valid PostgreSQL connection URL.");}
  if(parsed.protocol!=="postgres:"&&parsed.protocol!=="postgresql:")throw new InvalidCompanyOsRuntimeConfigError("DATABASE_URL must use the PostgreSQL protocol.");
  let username:string;
  try{username=decodeURIComponent(parsed.username);}catch{throw new InvalidCompanyOsRuntimeConfigError("DATABASE_URL has an invalid username.");}
  if(username!=="company_os_backend"&&!username.startsWith("company_os_backend."))throw new InvalidCompanyOsRuntimeConfigError("DATABASE_URL must use the restricted company_os_backend role, never postgres or service_role.");
  const local=["localhost","127.0.0.1","::1","[::1]"].includes(parsed.hostname);
  if(!local&&![ "require","verify-ca","verify-full" ].includes(parsed.searchParams.get("sslmode")??""))throw new InvalidCompanyOsRuntimeConfigError("Remote DATABASE_URL connections must require TLS with sslmode=require or stronger.");
 }
 if(supabaseUrl){
  let auth:URL;
  try{auth=new URL(supabaseUrl);}catch{throw new InvalidCompanyOsRuntimeConfigError("SUPABASE_URL must be a valid HTTPS URL.");}
  const local=["localhost","127.0.0.1","::1","[::1]"].includes(auth.hostname);
  if(auth.protocol!=="https:"&&!(local&&auth.protocol==="http:"))throw new InvalidCompanyOsRuntimeConfigError("SUPABASE_URL must use HTTPS.");
  if(!supabasePublishableKey||supabasePublishableKey.length>4096)throw new InvalidCompanyOsRuntimeConfigError("SUPABASE_PUBLISHABLE_KEY is invalid.");
 }
 const ownerValues=[ownerEmail,ownerPasswordHash,ownerWorkspaceId,ownerPrincipalId];
 const ownerConfigured=ownerValues.some(Boolean);
 if(ownerConfigured){
  if(ownerValues.some(value=>!value))throw new InvalidCompanyOsRuntimeConfigError("OWNER_EMAIL, OWNER_PASSWORD_HASH, OWNER_WORKSPACE_ID and OWNER_PRINCIPAL_ID must be configured together.");
  if(!EMAIL.test(ownerEmail!)||ownerEmail!.length>254)throw new InvalidCompanyOsRuntimeConfigError("OWNER_EMAIL must be a valid email address.");
  if(!ARGON2ID.test(ownerPasswordHash!)||ownerPasswordHash!.length>1024)throw new InvalidCompanyOsRuntimeConfigError("OWNER_PASSWORD_HASH must be a valid Argon2id PHC string.");
  if(!UUID.test(ownerWorkspaceId!)||!UUID.test(ownerPrincipalId!))throw new InvalidCompanyOsRuntimeConfigError("OWNER_WORKSPACE_ID and OWNER_PRINCIPAL_ID must be UUID values from the configured personal workspace.");
 }
 if(!Number.isInteger(sessionTtlHours)||sessionTtlHours<1||sessionTtlHours>720)throw new InvalidCompanyOsRuntimeConfigError("SESSION_TTL_HOURS must be between 1 and 720.");
 if(!databaseUrl&&!supabaseUrl&&!geminiApiKey&&!ownerConfigured)return null;
 return {
  ...(databaseUrl?{databaseUrl}:{}),
  ...(supabaseUrl&&supabasePublishableKey?{supabaseUrl,supabasePublishableKey}:{}),
  ...(geminiApiKey&&geminiModel?{geminiApiKey,geminiModel}:{}),
  ...(ownerConfigured?{ownerEmail,ownerPasswordHash,ownerWorkspaceId,ownerPrincipalId}:{}),
  sessionTtlHours,
 };
}
