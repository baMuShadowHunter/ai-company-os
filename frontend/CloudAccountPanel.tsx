import { useEffect,useState,type FormEvent } from "react";
import { createClient,type Session,type SupabaseClient } from "@supabase/supabase-js";
import { useMemo } from "react";
import { buildMigrationPreview } from "./migration-preview";
import { ApprovalInbox } from "./ApprovalInbox";
import { ManagerPlanPanel } from "./ManagerPlanPanel";
import type { WorkspaceState } from "./workspace";
interface PublicClientConfig{authConfigured:boolean;supabaseUrl?:string;supabasePublishableKey?:string;workspaceImportExecutionConfigured?:boolean;geminiConfigured?:boolean;managerPlanningAvailable?:boolean;taskReadinessApprovalAvailable?:boolean;}
interface Organization{organizationId:string;slug:string;displayName:string;status:"active";}
interface OrganizationContext{principalId:string;principalKind:string;organizationId:string;}
interface CloudProject{id:string;key:string;name:string;status:string;version:number;}
interface CloudTask{id:string;projectId:string;title:string;state:string;version:number;accountableOwnerPrincipalId?:string|null;requiresCeoApproval?:boolean;readinessApprovalId?:string|null;readinessApprovalState?:string|null;readinessApprovalPayloadHash?:string|null;}
interface CloudPage<T>{ok:true;page:{items:T[];total:number;limit:number;offset:number;}}
interface CloudSnapshot{projects:CloudProject[];tasks:CloudTask[];projectTotal:number;taskTotal:number;snapshotAt:string;}
const CLOUD_PAGE_SIZE=50;
const CLOUD_INVENTORY_LIMIT=5000;
async function responseError(response:Response):Promise<string>{try{const body=await response.json() as{error?:{message?:string}};return body.error?.message||"The Company OS API request failed.";}catch{return"The Company OS API returned an unreadable response.";}}
async function fetchCompleteCloudInventory<T>(resource:"projects"|"tasks",headers:Record<string,string>):Promise<{items:T[];total:number}>{
 const items:T[]=[];let expectedTotal:number|undefined;let offset=0;
 while(true){
  const response=await fetch(`/api/v1/${resource}?limit=${CLOUD_PAGE_SIZE}&offset=${offset}`,{headers,cache:"no-store"});
  if(!response.ok)throw new Error(await responseError(response));
  const result=await response.json() as CloudPage<T>;
  if(expectedTotal===undefined)expectedTotal=result.page.total;
  else if(result.page.total!==expectedTotal)throw new Error(`The cloud ${resource} count changed while it was being read. Refresh the inventory to obtain a consistent count; no local or cloud records were changed.`);
  if(result.page.offset!==offset||result.page.limit!==CLOUD_PAGE_SIZE||result.page.items.length>CLOUD_PAGE_SIZE)throw new Error(`The cloud ${resource} API returned an unexpected page. The inventory is incomplete; no records were changed.`);
  if(expectedTotal>CLOUD_INVENTORY_LIMIT)throw new Error(`The cloud ${resource} inventory contains ${expectedTotal} records, above the safe display limit of ${CLOUD_INVENTORY_LIMIT}. No partial inventory is being presented as complete.`);
  items.push(...result.page.items);
  if(items.length>=expectedTotal)break;
  if(result.page.items.length===0)throw new Error(`The cloud ${resource} inventory ended before its reported total. Refresh and try again; no records were changed.`);
  offset+=result.page.items.length;
 }
 if(items.length!==expectedTotal)throw new Error(`The cloud ${resource} inventory is incomplete (${items.length} of ${expectedTotal}). No records were changed.`);
 return{items,total:expectedTotal??0};
}
export function CloudAccountPanel({onClose,localWorkspace}:{onClose:()=>void;localWorkspace:WorkspaceState}){
 const[config,setConfig]=useState<PublicClientConfig|null>(null),[configLoading,setConfigLoading]=useState(true),[client,setClient]=useState<SupabaseClient|null>(null),[session,setSession]=useState<Session|null>(null);
 const[organizations,setOrganizations]=useState<Organization[]>([]),[selectedOrganizationId,setSelectedOrganizationId]=useState(""),[verifiedContext,setVerifiedContext]=useState<OrganizationContext|null>(null);
 const[cloudData,setCloudData]=useState<CloudSnapshot|null>(null),[cloudDataLoading,setCloudDataLoading]=useState(false),[cloudDataError,setCloudDataError]=useState(""),[refreshKey,setRefreshKey]=useState(0);
 const[email,setEmail]=useState(""),[password,setPassword]=useState(""),[busy,setBusy]=useState(false),[message,setMessage]=useState(""),[messageKind,setMessageKind]=useState<"info"|"error"|"success">("info"),[taskApprovalBusyId,setTaskApprovalBusyId]=useState(""),[taskApprovalMessage,setTaskApprovalMessage]=useState("");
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
   fetchCompleteCloudInventory<CloudProject>("projects",headers),
   fetchCompleteCloudInventory<CloudTask>("tasks",headers)
  ]).then(([projects,tasks])=>{if(active)setCloudData({projects:projects.items,tasks:tasks.items,projectTotal:projects.total,taskTotal:tasks.total,snapshotAt:new Date().toISOString()});})
   .catch(error=>{if(active){setCloudData(null);setCloudDataError(error instanceof Error?error.message:"Cloud records could not be loaded.");}})
   .finally(()=>{if(active)setCloudDataLoading(false);});
  return()=>{active=false;};
 },[session,verifiedContext,refreshKey]);
 const migrationPreview=useMemo(()=>cloudData?buildMigrationPreview(localWorkspace,{projects:cloudData.projects,tasks:cloudData.tasks},cloudData.snapshotAt):null,[localWorkspace,cloudData]);
 const signIn=async(event:FormEvent<HTMLFormElement>)=>{
  event.preventDefault();if(!client)return;setBusy(true);setMessage("");setMessageKind("info");
  try{const{error}=await client.auth.signInWithPassword({email:email.trim(),password});
   if(error){setMessage("Sign-in failed. Check your email and password, then try again.");setMessageKind("error");return;}
   setPassword("");
  }catch{setMessage("The Supabase sign-in service could not be reached. Try again.");setMessageKind("error");}
  finally{setBusy(false);}
 };
 const requestTaskReadinessApproval=async(task:CloudTask)=>{
  if(!session||!verifiedContext||!config?.taskReadinessApprovalAvailable||taskApprovalBusyId)return;
  setTaskApprovalBusyId(task.id);setTaskApprovalMessage("");
  try{
   const response=await fetch(`/api/v1/tasks/${task.id}/readiness-approval`,{method:"POST",headers:{authorization:"Bearer "+session.access_token,"x-organization-id":verifiedContext.organizationId,"content-type":"application/json",accept:"application/json"},body:JSON.stringify({expectedTaskVersion:task.version})});
   if(!response.ok)throw new Error(await responseError(response));
   const result=await response.json() as {alreadyRequested?:boolean};
   setTaskApprovalMessage(result.alreadyRequested?"This task is already awaiting a CEO readiness decision.":"CEO readiness approval requested. The task remains Draft until the CEO approves it.");
   setRefreshKey(value=>value+1);
  }catch(error){setTaskApprovalMessage(error instanceof Error?error.message:"The task readiness approval request could not be submitted.");}
  finally{setTaskApprovalBusyId("");}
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
   <div className="cloud-data-heading"><div><h3 id="cloud-data-title">Cloud workspace · read-only</h3><p>Cloud inventory remains read-only. Approved imports require a separate explicit execution action and server-side authorization.</p></div>
    <button className="button secondary compact" type="button" onClick={()=>setRefreshKey(value=>value+1)} disabled={cloudDataLoading}>Refresh</button></div>
   {cloudDataLoading&&<p role="status">Loading cloud projects and tasks…</p>}
   {cloudDataError&&<p className="auth-message error" role="alert">{cloudDataError}</p>}
   {cloudData&&migrationPreview&&<section className="migration-preview" aria-labelledby="migration-preview-title">
    <div className="migration-preview-heading"><div><span className="eyebrow">DATA SAFETY · READ ONLY</span><h4 id="migration-preview-title">Local → cloud migration preview</h4><p>Classification only. Nothing is uploaded, merged, modified or deleted.</p></div><span className="migration-readonly">Writes disabled</span></div>
    <div className="migration-count-grid">
     <div><span>Local projects</span><strong>{migrationPreview.sourceCounts.projects}</strong></div><div><span>Cloud projects</span><strong>{migrationPreview.cloudCounts.projects}</strong></div>
     <div><span>Local tasks</span><strong>{migrationPreview.sourceCounts.tasks}</strong></div><div><span>Cloud tasks</span><strong>{migrationPreview.cloudCounts.tasks}</strong></div>
    </div><div className="migration-summary">
     <div><strong>{migrationPreview.summary.candidateCreate}</strong><span>Project create candidates</span></div><div><strong>{migrationPreview.summary.candidateMatchReview}</strong><span>Project matches to review</span></div>
     <div><strong>{migrationPreview.summary.ambiguous}</strong><span>Ambiguous projects</span></div><div><strong>{migrationPreview.summary.blockedTasks}</strong><span>Tasks blocked by project identity</span></div>
     <div><strong>{migrationPreview.summary.manualTaskReview}</strong><span>Tasks needing identity review</span></div><div><strong>{migrationPreview.summary.localOnly}</strong><span>Projects kept local</span></div>
    </div><div className="migration-records"><h5>Project classification</h5>
     {migrationPreview.projects.length?<ul>{migrationPreview.projects.map(item=><li key={item.localProjectId}><div><strong>{item.localName}</strong><span>{item.localKey} · local status: {item.localStatus} · cloud status mapping: {item.cloudStatusMapping.replaceAll("_"," ")} · {item.status.replaceAll("_"," ")}</span></div><p>{item.reason}</p>{item.candidateCloudProjectVersions.length>0&&<small>Cloud candidates with captured versions: {item.candidateCloudProjectVersions.map(candidate=>candidate.id+" · v"+candidate.version).join(", ")}</small>}</li>)}</ul>:<p>No local projects to classify.</p>}
     <h5>Task classification</h5>{migrationPreview.tasks.length?<ul>{migrationPreview.tasks.map(item=><li key={item.localTaskId}><div><strong>{item.localTitle}</strong><span>{item.status.replaceAll("_"," ")}</span></div><p>{item.reason}</p></li>)}</ul>:<p>No local tasks to classify.</p>}
    </div><p className="cloud-data-footnote">Workspace {migrationPreview.workspaceId} · Preview generated {new Date(migrationPreview.generatedAt).toLocaleString()}. Project key matches are candidates for human review, not proof of identity. The preview captures every cloud record version for future compare-and-swap revalidation; it is not a reservation and versions must be rechecked before writes. Task titles are never used as identity. A future migration requires explicit field mapping, authorization and server-side idempotency.</p>
   </section>}
   {cloudData&&<div className="cloud-data-grid">
    <div><h4>Projects ({cloudData.projectTotal})</h4>{cloudData.projects.length?<ul>{cloudData.projects.map(project=><li key={project.id}><strong>{project.name}</strong><span>{project.key} · {project.status} · v{project.version}</span></li>)}</ul>:<p>No cloud projects yet.</p>}</div>
    <div><h4>Tasks ({cloudData.taskTotal})</h4>{cloudData.tasks.length?<ul>{cloudData.tasks.map(task=><li key={task.id}><div><strong>{task.title}</strong><span>{task.state} · v{task.version} · project {task.projectId}</span></div>{task.requiresCeoApproval&&task.state==="draft"&&task.readinessApprovalState==="requested"?<small>Awaiting CEO readiness decision</small>:task.requiresCeoApproval&&task.state==="draft"&&(task.readinessApprovalState==="changes_requested"||task.readinessApprovalState==="rejected")?<small>CEO {task.readinessApprovalState.replaceAll("_"," ")} · revise the task contract before resubmitting</small>:task.requiresCeoApproval&&task.state==="draft"&&task.accountableOwnerPrincipalId===verifiedContext?.principalId&&config?.taskReadinessApprovalAvailable?<button className="button secondary compact" type="button" disabled={Boolean(taskApprovalBusyId)} onClick={()=>void requestTaskReadinessApproval(task)}>{taskApprovalBusyId===task.id?"Submitting…":"Request CEO readiness approval"}</button>:null}</li>)}</ul>:<p>No cloud tasks yet.</p>}</div>
   </div>}
   {taskApprovalMessage&&<p className="cloud-data-footnote" role="status">{taskApprovalMessage}</p>}
   {cloudData&&<p className="cloud-data-footnote">Complete paginated inventory: {cloudData.projects.length} of {cloudData.projectTotal} projects and {cloudData.tasks.length} of {cloudData.taskTotal} tasks, read at {new Date(cloudData.snapshotAt).toLocaleString()}. This is a read-only inventory snapshot, not a transactionally consistent database snapshot; changes made while pages are being read may require refreshing. The only task action here is an explicit CEO readiness approval request for an accountable owner; it does not assign or execute work. Local records are not merged.</p>}
  </section>}
  {session&&verifiedContext&&<ApprovalInbox accessToken={session.access_token} context={verifiedContext} executionConfigured={!!config?.workspaceImportExecutionConfigured} />}
  {session&&verifiedContext&&<ManagerPlanPanel accessToken={session.access_token} context={verifiedContext} projects={cloudData?.projects??[]} planningAvailable={!!config?.managerPlanningAvailable} geminiConfigured={!!config?.geminiConfigured} />}
  {message&&<p className={"auth-message "+messageKind} role={messageKind==="error"?"alert":"status"}>{message}</p>}
 </section>;
}
