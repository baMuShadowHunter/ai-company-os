import type { Pool, PoolClient } from "pg";
import type { AuthenticationCredential, IdentityAuthenticationPort } from "../../application/identity/organization-context-service.ts";
import type { VerifiedPrincipal } from "../../application/identity/organization-context.ts";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
interface PrincipalRow { readonly principalId: string; readonly principalType: string; readonly status: string; }
export interface SupabaseAuthIdentityVerifierOptions {
 readonly supabaseUrl: string; readonly publishableKey: string; readonly pool: Pick<Pool,"connect">; readonly fetchImplementation?: typeof fetch;
}
export class InvalidSupabaseAuthConfigurationError extends Error {
 constructor(){ super("Invalid Supabase Auth configuration: URL and publishable key are required."); this.name="InvalidSupabaseAuthConfigurationError"; }
}
function baseUrl(value:string):URL {
 let url:URL; try{url=new URL(value);}catch{throw new InvalidSupabaseAuthConfigurationError();}
 const local=url.hostname==="localhost"||url.hostname==="127.0.0.1";
 if(url.protocol!=="https:"&&!(local&&url.protocol==="http:")) throw new InvalidSupabaseAuthConfigurationError();
 return url;
}
function kind(value:string):VerifiedPrincipal["kind"]|null {
 return value==="human"||value==="agent"||value==="service"||value==="runtime_worker"?value:null;
}
function status(value:string):VerifiedPrincipal["status"]|null {
 return value==="active"||value==="suspended"||value==="revoked"||value==="archived"?value:null;
}
/** Server-only: Supabase validates the bearer token; PostgreSQL resolves the explicit canonical mapping. */
export class SupabaseAuthIdentityVerifier implements IdentityAuthenticationPort {
 private readonly endpoint:URL; private readonly key:string; private readonly pool:Pick<Pool,"connect">; private readonly fetcher:typeof fetch;
 constructor(options:SupabaseAuthIdentityVerifierOptions){
  if(!options||typeof options.supabaseUrl!=="string"||typeof options.publishableKey!=="string"||!options.publishableKey.trim()||!options.pool||typeof options.pool.connect!=="function") throw new InvalidSupabaseAuthConfigurationError();
  this.endpoint=new URL("/auth/v1/user",baseUrl(options.supabaseUrl)); this.key=options.publishableKey; this.pool=options.pool; this.fetcher=options.fetchImplementation??fetch;
 }
 async verifyCredential(credential:AuthenticationCredential):Promise<VerifiedPrincipal|null>{
  if(!credential||credential.mechanism!=="bearer"||typeof credential.value!=="string"||!credential.value.trim()) return null;
  const response=await this.fetcher(this.endpoint,{method:"GET",headers:{apikey:this.key,authorization:`Bearer ${credential.value}`,accept:"application/json"},redirect:"error"});
  if(response.status===401||response.status===403) return null;
  if(!response.ok) throw new Error("Supabase Auth identity verification is temporarily unavailable.");
  let body:{id?:unknown}; try{body=await response.json() as {id?:unknown};}catch{throw new Error("Supabase Auth returned an invalid identity response.");}
  if(typeof body.id!=="string"||!UUID.test(body.id)) return null;
  return this.findPrincipal(body.id);
 }
 private async findPrincipal(authUserId:string):Promise<VerifiedPrincipal|null>{
  const client:PoolClient=await this.pool.connect(); let open=false; let phase:"begin"|"lookup"|"commit"="begin"; let releaseError:Error|undefined;
  try{
   await client.query("BEGIN READ ONLY"); open=true;
   await client.query("SET LOCAL ROLE company_identity_reader");
   await client.query("SELECT set_config('app.verified_auth_user_id',$1,true)",[authUserId]);
   phase="lookup";
   const result=await client.query<PrincipalRow>(`SELECT p.id AS "principalId",p.principal_type AS "principalType",p.status
    FROM public.human_users h JOIN public.principals p ON p.id=h.principal_id
    WHERE h.auth_user_id=$1::uuid AND p.principal_type='human'`,[authUserId]);
   if(result.rows.length>1) throw new Error("The Auth identity maps to multiple canonical principals.");
   phase="commit"; await client.query("COMMIT"); open=false;
   if(!result.rows.length) return null;
   const row=result.rows[0]; const principalKind=kind(row.principalType); const principalStatus=status(row.status);
   if(!principalKind||!principalStatus||!UUID.test(row.principalId)) throw new Error("The canonical principal record is invalid.");
   return {principalId:row.principalId,kind:principalKind,status:principalStatus};
  }catch(error){
   if(phase==="commit"){releaseError=error instanceof Error?error:new Error(String(error));throw new Error("The canonical identity lookup commit outcome is unknown.");}
   if(open){try{await client.query("ROLLBACK");open=false;}catch(rollbackError){releaseError=rollbackError instanceof Error?rollbackError:new Error(String(rollbackError));throw new Error("The canonical identity lookup and rollback both failed.");}}
   throw error;
  }finally{client.release(releaseError);}
 }
}
