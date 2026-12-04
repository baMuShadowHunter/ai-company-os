import pg from "pg";
import { PostgresOrganizationMembershipReader } from "../../infrastructure/postgres/organization-membership-reader.ts";
import { SupabaseAuthIdentityVerifier } from "../../infrastructure/supabase/supabase-auth-identity-verifier.ts";
import { readCompanyOsRuntimeConfig } from "../../infrastructure/config/company-os-runtime-config.ts";
import { buildApiApp } from "./app.ts";

const {Pool}=pg;
const port=Number(process.env.PORT??4317);
const host=process.env.HOST??"127.0.0.1";
if(!Number.isInteger(port)||port<1||port>65535)throw new TypeError("PORT must be a valid TCP port.");
if(host!=="127.0.0.1"&&host!=="::1"&&host!=="localhost")throw new Error("The local-first server only binds to loopback addresses.");

const runtimeConfig=readCompanyOsRuntimeConfig(process.env);
const pool=runtimeConfig?new Pool({connectionString:runtimeConfig.databaseUrl,max:5,connectionTimeoutMillis:5000,idleTimeoutMillis:30000,keepAlive:true}):null;
const organizationContext=runtimeConfig&&pool?{
 authentication:new SupabaseAuthIdentityVerifier({supabaseUrl:runtimeConfig.supabaseUrl,publishableKey:runtimeConfig.supabasePublishableKey,pool}),
 memberships:new PostgresOrganizationMembershipReader(pool),
}:undefined;
const app=buildApiApp({
 checkReadiness:async()=>{if(!pool)return true;const result=await pool.query("SELECT 1");return result.rowCount===1;},
 ...(organizationContext?{organizationContext}:{}),
});
await app.listen({port,host});
process.stdout.write(`Company OS is available at http://${host}:${port} (${runtimeConfig?"Supabase identity configured":"local-only mode"})\n`);
let shuttingDown=false;
async function shutdown(){if(shuttingDown)return;shuttingDown=true;await app.close();await pool?.end();}
process.once("SIGINT",()=>{void shutdown();});
process.once("SIGTERM",()=>{void shutdown();});
