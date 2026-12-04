import { useEffect,useState,type FormEvent } from "react";
import { createClient,type Session,type SupabaseClient } from "@supabase/supabase-js";
interface PublicClientConfig{authConfigured:boolean;supabaseUrl?:string;supabasePublishableKey?:string;}
interface Organization{organizationId:string;slug:string;displayName:string;status:"active";}
interface OrganizationContext{principalId:string;principalKind:string;organizationId:string;}
interface CloudProject{id:string;key:string;name:string;status:string;}
interface CloudTask{id:string;projectId:string;title:string;state:string;}
interface CloudPage<T>{ok:true;page:{items:T[];total:number;limit:number;offset:number;}}
interface CloudSnapshot{projects:CloudProject[];tasks:CloudTask[];projectTotal:number;taskTotal:number;}
async function responseError(response:Response):Promise<string>{try{const body=await response.json() as{error?:{message?:string}};return body.error?.message||"The Company OS API request failed.";}catch{return"The Company OS API returned an unreadable response.";}}
export function CloudAccountPanel({onClose}:{onClose:()=>void}){
 const[config,setConfig]=useState<PublicClientConfig|null>(null),[configLoading,setConfigLoading]=useState(true),[client,setClient]=useState<SupabaseClient|null>(null),[session,setSession]=useState<Session|null>(null);
 const[organizations,setOrganizations]=useState<Organization[]>([]),[selectedOrganizationId,setSelectedOrganizationId]=useState(""),[verifiedContext,setVerifiedContext]=useState<OrganizationContext|null>(null);
 const[cloudData,setCloudData]=useState<CloudSnapshot|null>(null),[cloudDataLoading,setCloudDataLoading]=useState(false),[cloudDataError,setCloudDataError]=useState(""),[refreshKey,setRefreshKey]=useState(0);
 const[email,setEmail]=useState(""),[password,setPassword]=useState(""),[busy,setBusy]=useState(false),[message,setMessage]=useState(""),[messageKind,setMessageKind]=useState<"info"|"error"|"success">("info");
 useEffect(()=>{let active=true;fetch("/api/v1/client-config",{headers:{accept:"application/json"}}).then(async r=>{if(!r.ok)throw new Error(await responseError(r));return await r.json() as PublicClientConfig;}).then(v=>{if(active)setConfig(v);}).catch(()=>{if(active)setMessage("The local API is not reachable. Start the Company OS API server to configure cloud sign-in; your local workspace remains available.");}).finally(()=>{if(active)setConfigLoading(false);});return()=>{active=false;};},[]);
 useEffect(()=>{if(!config?.authConfigured||!config.supabaseUrl||!config.supabasePublishableKey)return;const authClient=createClient(config.supabaseUrl,config.supabasePublishableKey);setClient(authClient);let active=true;
  const{data:{subscription}}=authClient.auth.onAuthStateChange((_event,nextSession)=>{setSession(nextSession);if(!nextSession){setOrganizations([]);setSelectedOrganizationId("");setVerifiedContext(null);}});
  authClient.auth.getSession().then(({data,error})=>{if(!active)return;if(error)setMessage("Could not restore the saved sign-in session. Please sign in again.");setSession(data.session);}).catch(()=>{if(active)setMessage("Could not restore the saved sign-in session. Please sign in again.");});
  return()=>{active=false;subscription.unsubscribe();};
 },[config]);
 useEffect(()=>{if(!session){setOrganizations([]);setSelectedOrganizationId("");setVerifiedContext(null);return;}let active=true;setMessage("Signed in. Checking your current organization memberships…");
  fetch("/api/v1/identity/organizations",{headers:{authorization:"Bearer "+session.access_token,accept:"application/json"}}).then(async r=>{if(r.status===503)throw new Error("Sign-in succeeded, but the authenticated database API is not connected. Configure the restricted DATABASE_URL on the server. No local records have been uploaded.");if(!r.ok)throw new Error(await responseError(r));return await r.json() as{organizations:Organization[]};})
   .then(result=>{if(!active)return;setOrganizations(result.organizations);setSelectedOrganizationId(result.organizations[0]?.organizationId??"");if(!result.organizations.length)setMessage("Your account is signed in, but no active Company OS organization membership was found.");else setMessage("Account verified. Select the organization whose membership you want to verify.");})
   .catch(error=>{if(active){setOrganizations([]);setMessage(error instanceof Error?error.message:"Could not load organization memberships.");setMessageKind("error");}});
  return()=>{active=false;};
 },[session]);
 useEffect(()=>{if(!session||!selectedOrganizationId){setVerifiedContext(null);return;}let active=true;setVerifiedContext(null);
  fetch("/api/v1/identity/context",{headers:{authorization:"Bearer "+session.access_token,"x-organization-id":selectedOrganizationId,accept:"application/json"}}).then(async r=>{if(!r.ok)throw new Error(await responseError(r));return await r.json() as OrganizationContext;})
   .then(context=>{if(active){setVerifiedContext(context);setMessage("Organization membership verified. Your browser-local projects and tasks remain separate from cloud data.");setMessageKind("success");}})
   .catch(error=>{if(active){setVerifiedContext(null);setMessage(error instanceof Error?error.message:"Organization membership could not be verified.");setMessageKind("error");}});
  return()=>{active=false;};
 },[session,selectedOrganizationId]);
 useEffect(()=>{
  if(!session||!verifiedContext){setCloudData(null);setCloudDataError("");setCloudDataLoading(false);return;}
  let active=true;setCloudDataLoading(true);setCloudDataError("");
  const headers={authorization:"Bearer "+session.access_token,"x-organization-id":verifiedContext.organizationId,accept:"application/json"};
  Promise.all([
   fetch("/api/v1/projects?limit=50",{headers,cache:"no-store"}),
   fetch("/api/v1/tasks?limit=50",{headers,cache:"no-store"})
  ]).then(async([projectResponse,taskResponse])=>{
   if(!projectResponse.ok)throw new Error(await responseError(projectResponse));
   if(!taskResponse.ok)throw new Error(await responseError(taskResponse));
   return await Promise.all([projectResponse.json() as Promise<CloudPage<CloudProject>>,taskResponse.json() as Promise<CloudPage<CloudTask>>]);
  }).then(([projects,tasks])=>{if(active)setCloudData({projects:projects.page.items,tasks:tasks.page.items,projectTotal:projects.page.total,taskTotal:tasks.page.total});})
   .catch(error=>{if(active){setCloudData(null);setCloudDataError(error instanceof Error?error.message:"Cloud records could not be loaded.");}})
   .finally(()=>{if(active)setCloudDataLoading(false);});
  return()=>{active=false;};
 },[session,verifiedContext,refreshKey]);
 const signIn=async(event:FormEvent<HTMLFormElement>)=>{
  event.preventDefault();if(!client)return;setBusy(true);setMessage("");setMessageKind("info");
  try{const{error}=await client.auth.signInWithPassword({email:email.trim(),password});
   if(error){setMessage("Sign-in failed. Check your email and password, then try again.");setMessageKind("error");return;}
   setPassword("");
  }catch{setMessage("The Supabase sign-in service could not be reached. Try again.");setMessageKind("error");}
  finally{setBusy(false);}
 };
 const signOut=async()=>{
  if(!client)return;setBusy(true);
  try{const{error}=await client.auth.signOut();
   if(error){setMessage("Sign-out could not be completed. Your current session may still be active.");setMessageKind("error");return;}
   setMessage("You are signed out. Your browser-local workspace data was not changed.");setMessageKind("success");
  }catch{setMessage("The Supabase sign-out service could not be reached. Your session may still be active.");setMessageKind("error");}
  finally{setBusy(false);}
 };
 return <section className="panel auth-panel" aria-labelledby="cloud-account-title">
  <div className="panel-heading"><div><span className="eyebrow">ACCOUNT CONNECTION</span><h2 id="cloud-account-title">Cloud account</h2><p>Sign-in verifies your identity; it does not synchronize your workspace.</p></div><button className="button secondary compact" type="button" onClick={onClose} aria-label="Close cloud account panel">Close</button></div>
  <p className="auth-boundary">Your projects, tasks, decisions and backups remain in this browser. Nothing is uploaded, merged or replaced by signing in.</p>
  {configLoading&&<p role="status">Checking sign-in configuration…</p>}
  {!configLoading&&config?.authConfigured===false&&<p className="auth-message" role="status">Supabase sign-in is not configured. Add SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY to .env, then restart the API server.</p>}
  {!configLoading&&config===null&&<p className="auth-message error" role="alert">{message||"The Company OS API is not reachable."}</p>}
  {config?.authConfigured&&!session&&<form className="auth-form" onSubmit={signIn}><label>Email address<input type="email" autoComplete="username" required value={email} onChange={e=>setEmail(e.target.value)}/></label><label>Password<input type="password" autoComplete="current-password" required value={password} onChange={e=>setPassword(e.target.value)}/></label><button className="button primary" type="submit" disabled={busy||!client}>{busy?"Signing in…":"Sign in"}</button></form>}
  {session&&<div className="auth-session"><p><strong>Signed in as</strong> {session.user.email??"Authenticated user"}</p>{organizations.length>0&&<label>Organization<select value={selectedOrganizationId} onChange={e=>setSelectedOrganizationId(e.target.value)}>{organizations.map(org=><option key={org.organizationId} value={org.organizationId}>{org.displayName} · {org.slug}</option>)}</select></label>}
   {verifiedContext&&<p className="auth-verified" role="status">Organization membership verified for {organizations.find(x=>x.organizationId===verifiedContext.organizationId)?.displayName??"selected organization"}.</p>}
   <button className="button secondary" type="button" onClick={signOut} disabled={busy}>{busy?"Signing out…":"Sign out"}</button></div>}
  {verifiedContext&&<section className="cloud-data-panel" aria-labelledby="cloud-data-title">
   <div className="cloud-data-heading"><div><h3 id="cloud-data-title">Cloud workspace · read-only</h3><p>Separate from browser-local records. No cloud writes or synchronization.</p></div>
    <button className="button secondary compact" type="button" onClick={()=>setRefreshKey(value=>value+1)} disabled={cloudDataLoading}>Refresh</button></div>
   {cloudDataLoading&&<p role="status">Loading cloud projects and tasks…</p>}
   {cloudDataError&&<p className="auth-message error" role="alert">{cloudDataError}</p>}
   {cloudData&&<div className="cloud-data-grid">
    <div><h4>Projects ({cloudData.projectTotal})</h4>{cloudData.projects.length?<ul>{cloudData.projects.map(project=><li key={project.id}><strong>{project.name}</strong><span>{project.key} · {project.status}</span></li>)}</ul>:<p>No cloud projects yet.</p>}</div>
    <div><h4>Tasks ({cloudData.taskTotal})</h4>{cloudData.tasks.length?<ul>{cloudData.tasks.map(task=><li key={task.id}><strong>{task.title}</strong><span>{task.state} · project {task.projectId}</span></li>)}</ul>:<p>No cloud tasks yet.</p>}</div>
   </div>}
   {cloudData&&<p className="cloud-data-footnote">Showing up to 50 records per list. This view is read-only; local records are not merged.</p>}
  </section>}
  {message&&<p className={"auth-message "+messageKind} role={messageKind==="error"?"alert":"status"}>{message}</p>}
 </section>;
}
