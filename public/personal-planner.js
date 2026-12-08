const KEY="company-os.personal-planner.v1",VERSION=1,root=document.getElementById("plannerRoot");
if(!root)throw new Error("Personal planner mount point is missing.");
const style=document.createElement("style");
style.textContent=[
".planner-layout{display:grid;grid-template-columns:minmax(0,1.2fr) minmax(290px,.8fr);gap:14px}",
".planner-panel{background:linear-gradient(145deg,#142139,#101a2b);border:1px solid var(--line);border-radius:var(--radius);padding:16px;min-width:0}",
".planner-form{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px}",
".planner-field{display:grid;gap:6px;min-width:0}.planner-field label{font-size:10px;color:var(--muted)}",
".planner-field input,.planner-field select,.planner-field textarea{width:100%;min-width:0}.planner-field.full{grid-column:1/-1}.planner-field textarea{min-height:72px;resize:vertical}",
".planner-form-actions{display:flex;gap:8px;justify-content:flex-end;grid-column:1/-1}",
".planner-month-head{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:12px}.planner-month-head strong{font-size:14px}",
".planner-month-grid{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:4px}.planner-weekday,.planner-day{min-width:0;text-align:center;padding:8px 2px;font-size:11px}",
".planner-weekday{color:var(--muted);font-size:9px;text-transform:uppercase}.planner-day{border:1px solid transparent;background:#0d1728;color:var(--text);border-radius:9px;min-height:48px;display:grid;align-content:center;gap:3px}",
".planner-day:hover,.planner-day[aria-pressed=true]{border-color:#8da8ff;background:#203454}.planner-day:focus-visible,.planner-month-head button:focus-visible,.planner-entry button:focus-visible{outline:2px solid #b7c7ff;outline-offset:2px}.planner-day.muted{opacity:.38}.planner-day.today{box-shadow:inset 0 0 0 1px #63d6a4}.planner-day-count{font-size:8px;color:#a9bcff;min-height:9px}",
".planner-agenda,.planner-note-list{display:grid;gap:8px}.planner-entry{border:1px solid var(--line);border-radius:11px;padding:11px;background:#0d1728}",
".planner-entry-top{display:flex;align-items:start;justify-content:space-between;gap:8px}.planner-entry h4{font-size:12px;margin:0 0 4px;overflow-wrap:anywhere}",
".planner-entry p{font-size:11px;color:var(--muted);margin:5px 0;white-space:pre-wrap;overflow-wrap:anywhere}.planner-entry-actions{display:flex;gap:6px;flex-wrap:wrap;margin-top:8px}",
".planner-kind{font-size:9px;color:#b9c9e3;border:1px solid #344968;border-radius:99px;padding:3px 7px}.planner-priority{font-size:9px;border-radius:99px;padding:3px 7px;border:1px solid #46536b;color:#c8d3e5;white-space:nowrap}.planner-priority.urgent{color:#ffaaaa;border-color:#704141}.planner-priority.high{color:#f4c66b;border-color:#68552d}.planner-priority.medium{color:#a9bcff;border-color:#3c527c}.planner-priority.low{color:#9eacc2;border-color:#344968}.planner-muted{color:var(--muted);font-size:11px}",
"@media(max-width:850px){.planner-layout{grid-template-columns:1fr}.planner-form{grid-template-columns:repeat(2,minmax(0,1fr))}}",
"@media(max-width:520px){.planner-form{grid-template-columns:1fr}.planner-field.full,.planner-form-actions{grid-column:auto}.planner-day{min-height:48px;padding:5px 1px;font-size:10px}.planner-panel{padding:12px}.planner-month-grid{gap:3px}.planner-month-head .btn{min-height:40px;min-width:40px}}"
].join("");
document.head.append(style);
const todayKey=()=>localKey(new Date());
function localKey(d){return[d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-");}
function parseDate(k){const[y,m,d]=k.split("-").map(Number);return new Date(y,m-1,d,12);}
function uid(){return globalThis.crypto?.randomUUID?.()??"planner-"+Date.now()+"-"+Math.random().toString(16).slice(2);}
function validDateKey(value){
 if(value==="")return true;
 const match=typeof value==="string"?/^(\d{4})-(\d{2})-(\d{2})$/.exec(value):null;
 if(!match)return false;
 const year=Number(match[1]),month=Number(match[2]),day=Number(match[3]);
 if(year<1||month<1||month>12)return false;
 const leap=year%4===0&&(year%100!==0||year%400===0);
 const days=[31,leap?29:28,31,30,31,30,31,31,30,31,30,31];
 return day>=1&&day<=days[month-1];
}
function validTimeRange(start,end){
 const timePattern=/^([01]\d|2[0-3]):[0-5]\d$/;
 if(start!==""&&!timePattern.test(start))return false;
 if(end!==""&&!timePattern.test(end))return false;
 if(end!==""&&start==="")return false;
 return !(start!==""&&end!==""&&end<=start);
}
function validTimestamp(value){return typeof value==="string"&&Number.isFinite(Date.parse(value));}
function validItem(x){
 return x&&typeof x==="object"&&!Array.isArray(x)&&typeof x.id==="string"&&!!x.id.trim()&&
  typeof x.title==="string"&&!!x.title.trim()&&x.title.length<=180&&
  ["task","event","reminder","note"].includes(x.kind)&&validDateKey(x.date)&&
  validTimeRange(x.startTime,x.endTime)&&["open","done"].includes(x.status)&&
  ["urgent","high","medium","low"].includes(x.priority)&&
  typeof x.details==="string"&&x.details.length<=12000&&
  validTimestamp(x.createdAt)&&validTimestamp(x.updatedAt);
}
const LEGACY_TIMESTAMP="1970-01-01T00:00:00.000Z";
function normalizeItem(x){
 const createdAt=x?.createdAt??LEGACY_TIMESTAMP;
 return {...x,priority:x?.priority??"medium",createdAt,updatedAt:x?.updatedAt??createdAt};
}
function validItems(list){
 return Array.isArray(list)&&list.every(x=>validItem(normalizeItem(x)))&&
  new Set(list.map(x=>x.id)).size===list.length;
}
function node(tag,text,cls){const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;}
function button(text,action,cls="btn small"){const e=node("button",text,cls);e.type="button";e.dataset.plannerAction=action;return e;}
function control(tag,name,value,type){const e=document.createElement(tag);e.className="field";e.name=name;if(tag==="input")e.type=type||"text";if(value!==undefined)e.value=value;return e;}
function field(label,el,full=false){const w=node("div",undefined,"planner-field"+(full?" full":""));const l=node("label",label);if(el.id)l.htmlFor=el.id;w.append(l,el);return w;}
let items=null,selectedDate=todayKey(),month=parseDate(selectedDate),editingId="";
try{const raw=localStorage.getItem(KEY);if(raw===null)items=[];else{const parsed=JSON.parse(raw);if(parsed?.format!=="company-os-planner"||parsed.version!==VERSION||!validItems(parsed.items))throw new Error("Saved planner data has an unsupported or invalid structure.");items=parsed.items.map(normalizeItem);}}
catch(error){const notice=node("div","Planner data could not be read safely and has not been overwritten. Export is unavailable until the saved data is recovered. "+(error?.message||""),"notice");notice.setAttribute("role","alert");root.append(notice);}
function persist(nextItems,afterCommit,failureMessage="Planner changes could not be saved in this browser."){
 if(!validItems(nextItems)){alert("Planner changes were not saved because the entry list contains invalid or duplicate records.");return false;}
 try{localStorage.setItem(KEY,JSON.stringify({format:"company-os-planner",version:VERSION,updatedAt:new Date().toISOString(),items:nextItems}));}
 catch(error){alert(failureMessage+" "+(error?.message||""));return false;}
 items=nextItems;
 if(typeof afterCommit==="function")afterCommit();
 render();
 return true;
}
const priorityRank={urgent:0,high:1,medium:2,low:3};
function itemsForDate(date){return items.filter(x=>x.date===date).sort((a,b)=>(a.startTime||"99:99").localeCompare(b.startTime||"99:99")||priorityRank[a.priority]-priorityRank[b.priority]||a.title.localeCompare(b.title));}
function renderForm(){
 const form=node("form",undefined,"planner-panel");form.id="plannerEntryForm";
 const head=node("div",undefined,"panel-head");head.append(node("h3",editingId?"Edit planner entry":"Quick capture"),node("span","Manual entry · no AI required"));
 const grid=node("div",undefined,"planner-form"),old=items.find(x=>x.id===editingId);
 const title=control("input","title",old?.title||"","text");title.id="plannerTitle";title.required=true;title.maxLength=180;title.placeholder="What do you need to remember or do?";
 const kind=control("select","kind");kind.id="plannerKind";[["task","Task"],["event","Event / meeting"],["reminder","Reminder"],["note","Note / idea"]].forEach(([v,t])=>kind.add(new Option(t,v)));kind.value=old?.kind||"task";
 const date=control("input","date",old?.date??selectedDate,"date");date.id="plannerDate";
 const start=control("input","startTime",old?.startTime||"","time"),end=control("input","endTime",old?.endTime||"","time");start.id="plannerStart";end.id="plannerEnd";
 const priority=control("select","priority");priority.id="plannerPriority";[["urgent","Urgent"],["high","High"],["medium","Medium"],["low","Low"]].forEach(([v,t])=>priority.add(new Option(t,v)));priority.value=old?.priority||"medium";
 const status=control("select","status");status.id="plannerStatus";[["open","Open"],["done","Completed"]].forEach(([v,t])=>status.add(new Option(t,v)));status.value=old?.status||"open";
 const details=control("textarea","details",old?.details||"");details.id="plannerDetails";details.maxLength=12000;details.placeholder="Details, links, context, checklist or meeting notes…";
 grid.append(field("Title *",title,true),field("Type",kind),field("Priority",priority),field("Date",date),field("Start time",start),field("End time",end),field("Status",status),field("Details / notes",details,true));
 const actions=node("div",undefined,"planner-form-actions");if(editingId)actions.append(button("Cancel edit","cancel-edit","btn ghost"));
 const save=node("button",editingId?"Save changes":"Add to planner","btn primary");save.type="submit";actions.append(save);grid.append(actions);form.append(head,grid);
 form.addEventListener("submit",e=>{e.preventDefault();const v=Object.fromEntries(new FormData(form).entries()),st=String(v.startTime||""),en=String(v.endTime||"");if(st&&en&&en<st){alert("End time must be the same as or later than start time.");return;}
 const record={id:editingId||uid(),title:String(v.title).trim(),kind:String(v.kind),priority:String(v.priority||"medium"),date:String(v.date||""),startTime:st,endTime:en,details:String(v.details||"").trim(),status:String(v.status||"open"),createdAt:old?.createdAt||new Date().toISOString(),updatedAt:new Date().toISOString()};
 if(!validItem(record)){alert("Check the entry details and try again.");return;}
 const nextItems=editingId?items.map(x=>x.id===editingId?record:x):[record,...items];
 persist(nextItems,()=>{if(record.date){selectedDate=record.date;month=parseDate(selectedDate);}editingId="";});});
 return form;
}
function renderEntry(item){
 const card=node("article",undefined,"planner-entry"),top=node("div",undefined,"planner-entry-top"),left=node("div");
 left.append(node("h4",item.title));const time=item.startTime?item.startTime+(item.endTime?" – "+item.endTime:""):(item.kind==="event"||item.kind==="reminder"?"Time not set":"");if(time)left.append(node("div",time,"planner-muted"));
 const tags=node("div",undefined,"planner-entry-actions");tags.append(node("span",item.kind,"planner-kind"),node("span",item.priority[0].toUpperCase()+item.priority.slice(1),"planner-priority "+item.priority));top.append(left,tags);card.append(top);if(item.details)card.append(node("p",item.details));
 const actions=node("div",undefined,"planner-entry-actions");if(item.kind!=="note")actions.append(button(item.status==="done"?"Reopen":"Complete",(item.status==="done"?"reopen:":"complete:")+item.id));
 actions.append(button("Edit","edit:"+item.id,"btn ghost small"),button("Delete","delete:"+item.id,"btn danger small"));card.append(actions);return card;
}
function renderMonth(){
 const panel=node("section",undefined,"planner-panel"),head=node("div",undefined,"planner-month-head");
 const previous=button("←","prev-month","btn ghost small"),next=button("→","next-month","btn ghost small");previous.setAttribute("aria-label","Previous month");next.setAttribute("aria-label","Next month");head.append(previous,node("strong",month.toLocaleDateString(undefined,{month:"long",year:"numeric"})),next,button("Today","go-today"));
 const grid=node("div",undefined,"planner-month-grid");["Mon","Tue","Wed","Thu","Fri","Sat","Sun"].forEach(x=>grid.append(node("div",x,"planner-weekday")));
 const first=new Date(month.getFullYear(),month.getMonth(),1,12),offset=(first.getDay()+6)%7,start=new Date(first);start.setDate(first.getDate()-offset);
 for(let i=0;i<42;i++){const d=new Date(start);d.setDate(start.getDate()+i);const key=localKey(d),count=itemsForDate(key).length,b=node("button",undefined,"planner-day"+(d.getMonth()!==month.getMonth()?" muted":"")+(key===todayKey()?" today":""));b.type="button";b.dataset.plannerDate=key;b.setAttribute("aria-pressed",String(key===selectedDate));b.setAttribute("aria-label",d.toLocaleDateString(undefined,{weekday:"long",year:"numeric",month:"long",day:"numeric"})+(count?", "+count+" scheduled item"+(count===1?"":"s"):""));if(key===todayKey())b.setAttribute("aria-current","date");b.append(node("span",String(d.getDate())),node("span",count?count+" item"+(count===1?"":"s"):"","planner-day-count"));grid.append(b);}
 panel.append(head,grid);return panel;
}
function renderAgenda(){
 const panel=node("section",undefined,"planner-panel"),head=node("div",undefined,"panel-head"),entries=itemsForDate(selectedDate),list=node("div",undefined,"planner-agenda");
 head.append(node("h3",parseDate(selectedDate).toLocaleDateString(undefined,{weekday:"long",day:"numeric",month:"long",year:"numeric"})),node("span",entries.length+" scheduled"));
 if(!entries.length)list.append(node("div","Nothing planned for this date yet. Add a task, event or note above.","empty"));entries.forEach(x=>list.append(renderEntry(x)));panel.append(head,list);return panel;
}
function renderNotes(){
 const panel=node("section",undefined,"planner-panel"),head=node("div",undefined,"panel-head"),list=node("div",undefined,"planner-note-list"),notes=items.filter(x=>x.kind==="note").sort((a,b)=>priorityRank[a.priority]-priorityRank[b.priority]||(b.updatedAt??"").localeCompare(a.updatedAt??""));
 head.append(node("h3","Notes & ideas"),node("span","No date required"));if(!notes.length)list.append(node("div","No notes yet. Choose Note / idea in Quick capture.","empty"));notes.forEach(x=>list.append(renderEntry(x)));panel.append(head,list);return panel;
}
function render(){
 if(items===null)return;root.replaceChildren();
 root.append(node("div","Your planner is saved only in this browser on this device. It is separate from company tasks and does not sync with Google accounts yet.","notice"),renderForm());
 const layout=node("div",undefined,"planner-layout"),left=node("div"),right=node("div");left.append(renderMonth(),renderAgenda());right.append(renderNotes());layout.append(left,right);root.append(layout);
 const open=items.filter(x=>x.status==="open").length;root.append(node("div",items.length+" saved entries · "+open+" open · "+(items.length-open)+" completed","planner-muted"));
}
root.addEventListener("click",e=>{
 const target=e.target.closest("[data-planner-action],[data-planner-date]");if(!target)return;
 if(target.dataset.plannerDate){selectedDate=target.dataset.plannerDate;month=parseDate(selectedDate);editingId="";render();return;}
 const a=target.dataset.plannerAction;
 if(a==="prev-month")month=new Date(month.getFullYear(),month.getMonth()-1,1,12);
 else if(a==="next-month")month=new Date(month.getFullYear(),month.getMonth()+1,1,12);
 else if(a==="go-today"){selectedDate=todayKey();month=parseDate(selectedDate);}
 else if(a==="cancel-edit")editingId="";
 else if(a.startsWith("edit:"))editingId=a.slice(5);
 else if(a.startsWith("complete:")||a.startsWith("reopen:")){const[verb,id]=a.split(":");const nextItems=items.map(x=>x.id===id?{...x,status:verb==="complete"?"done":"open",updatedAt:new Date().toISOString()}:x);persist(nextItems);return;}
 else if(a.startsWith("delete:")){const id=a.slice(7);if(confirm("Delete this planner entry? Export a backup first if you may need it.")){const nextItems=items.filter(x=>x.id!==id);persist(nextItems,()=>{if(editingId===id)editingId="";});}return;}
 render();if(a.startsWith("edit:"))document.getElementById("plannerTitle")?.focus();
});
document.getElementById("plannerExportBtn")?.addEventListener("click",()=>{
 if(items===null)return;const blob=new Blob([JSON.stringify({format:"company-os-planner",version:VERSION,exportedAt:new Date().toISOString(),items},null,2)],{type:"application/json"});
 const url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download="company-os-planner-"+todayKey()+".json";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
});
const importButton=document.getElementById("plannerImportBtn"),importFile=document.getElementById("plannerImportFile");importButton?.addEventListener("click",()=>importFile?.click());
importFile?.addEventListener("change",async e=>{
 const file=e.target.files?.[0];if(!file)return;try{const data=JSON.parse(await file.text());
 if(data?.format!=="company-os-planner"||data.version!==VERSION||!validItems(data.items))throw new Error("This is not a valid Personal Planner backup. Check dates, time ranges and duplicate record IDs.");
 if(!confirm("Replace planner entries in this browser with "+data.items.length+" imported entries? Export the current planner first if needed."))return;
 const importedItems=data.items.map(normalizeItem);
 if(!persist(importedItems,()=>{editingId="";},"Import was not saved; existing planner data remains unchanged."))return;
 alert("Planner backup imported.");
 }catch(err){alert(err?.message||"Planner backup could not be imported.");}finally{e.target.value="";}
});
export function initPersonalPlanner(){render();}
