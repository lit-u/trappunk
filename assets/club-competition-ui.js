"use strict";
(()=>{
 const node=(tag,text,cls)=>{const e=document.createElement(tag);if(text!=null)e.textContent=text;if(cls)e.className=cls;return e};
 const btn=(text,fn)=>{const b=node("button",text);b.type="button";b.onclick=fn;return b};
 const opt=(value,text)=>{const o=node("option",text);o.value=String(value);return o};
 const dateNow=()=>{const d=new Date();return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0")};
 const T=(lang,a,b)=>lang==="lt"?a:b;
 const statusName=(lang,state)=>({draft:T(lang,"Paruošta","Draft"),running:T(lang,"Vyksta","Running"),finished:T(lang,"Baigta","Finished"),cancelled:T(lang,"Atšaukta","Cancelled")})[state]||state;
 const discipline=(h,c)=>h===1?(c===1?"MASTER":"PRO"):h===2?"FAN":"FUNNY";
 const preset=(h,c)=>discipline(h,c)+" H"+h+"C"+c;
 const errorText=(lang,e)=>({
  settings_mismatch:T(lang,"QR H/C arba ISSF neatitinka serijos. Rezultatas neišsaugotas.","QR H/C or ISSF does not match the round. Nothing saved."),
  slot_changed:T(lang,"Serijos vieta pasikeitė. Atnaujink lentelę.","The slot changed. Refresh the table."),
  event_running:T(lang,"Klube jau vyksta varžybos.","A competition is already running."),
  ineligible_roster:T(lang,"Dalyvių teisės ar amžiaus grupė pasikeitė. Patikrink sąrašą.","Entrant permissions or age group changed. Check the roster."),
  forbidden:T(lang,"Nėra teisės atlikti veiksmą.","Permission denied."),
  already_claimed:T(lang,"Serija jau priskirta.","Series already claimed."),
  event_state:T(lang,"Varžybų būsena pasikeitė. Atnaujink lentelę.","Competition state changed. Refresh the table.")
 })[e?.message]||T(lang,"Nepavyko. Atnaujink ir bandyk dar kartą.","Could not complete the action. Refresh and retry.");
 async function capability(){try{const r=await fetch("/api/club-competition",{cache:"no-store"});return r.ok&&(await r.json()).enabled===true}catch{return false}}
 async function request(credential,clubId,b){const r=await fetch("/api/club-competition",{method:"POST",headers:{"Content-Type":"application/json"},cache:"no-store",body:JSON.stringify({...b,clubId,recoveryToken:credential})});const d=await r.json();if(!r.ok)throw Error(d.error||"unavailable");return d}
 function board(lang,event){const wrap=node("div",null,"ce-table"),table=node("table"),head=node("thead"),tr=node("tr");for(const v of ["Nr.",T(lang,"Nick","Nick"),...event.programs.map((p,i)=>"S"+(i+1)+" · ISSF "+p),"TOT",T(lang,"Vieta","Place")])tr.append(node("th",v));head.append(tr);const body=node("tbody");for(const r of event.rows){const row=node("tr");for(const v of [r.position,r.nick??"—",...r.scores.map(s=>s??"–"),r.total??"–",r.rank??"–"])row.append(node("td",String(v)));if(event.next?.id===r.id&&event.next?.id!=null)row.className="ce-next";body.append(row)}table.append(head,body);wrap.append(table);return wrap}
 function mount(host,{lang="lt",request:call,initial}){const t=(a,b)=>T(lang,a,b);let state=initial,event=null,page=0,busy=false,editing=false;const details=node("details",null,"club-fold ce-fold"),summary=node("summary",t("VARŽYBOS","COMPETITIONS"),"club-fold-title"),body=node("div",null,"ce-body"),status=node("p","","cq-status"),list=node("select"),tools=node("div",null,"ce-actions"),view=node("div"),setup=node("div");status.setAttribute("role","status");details.append(summary,body);body.append(status,list,tools,setup,view);host.append(details);
 let form=null;
 function fillList(){list.replaceChildren(opt("",t("Pasirink varžybas","Select competition")),...state.events.map(e=>opt(e.id,e.name+" · "+e.date+" · "+statusName(lang,e.state))));if(event&&!state.events.some(e=>e.id===event.id))list.append(opt(event.id,event.name+" · "+event.date));list.value=event?.id||"";list.disabled=busy;}
 function draw(){fillList();summary.textContent=t("VARŽYBOS","COMPETITIONS")+(state.active?" · LIVE":"");tools.replaceChildren();const fresh=btn(t("+ Naujos varžybos","+ New competition"),()=>{editing=!editing;if(editing)editor();else setup.replaceChildren();draw()});const refresh=btn(t("Atnaujinti","Refresh"),()=>void run(async()=>{state=await call({action:"list",page});if(event)event=await call({action:"load",eventId:event.id});else if(state.active)event=await call({action:"load",eventId:state.active})}));tools.append(fresh,refresh);
 if(page>0)tools.append(btn("←",()=>void browse(page-1)));if(state.events.length===50)tools.append(btn(t("Senesnės →","Older →"),()=>void browse(page+1)));
 view.replaceChildren();if(event){view.append(node("strong",event.name),node("p",event.date+" · "+preset(event.h,event.c)+" · "+event.programs.length+" × 25 · "+statusName(lang,event.state),"ce-note"));
  if(event.state==="running")view.append(node("p",event.next?"NEXT · "+event.next.nick+" · S"+event.next.round+" · ISSF "+event.next.program:t("Nėra tinkamo kito dalyvio. Patikrink teises.","No eligible next player. Check permissions."),"ce-current"));
  if(event.state==="finished")view.append(node("p",t("Varžybos baigtos.","Competition finished."),"ce-current"));
  view.append(board(lang,event));const actions=node("div",null,"ce-actions");
  if(event.state==="draft")actions.append(btn("START",()=>void run(async()=>{event=await call({action:"start",eventId:event.id});await refreshList()})));
  if(["draft","running"].includes(event.state))actions.append(btn(t("Atšaukti","Cancel"),()=>{if(confirm(t("Atšaukti varžybas? Jau išsaugotos serijos liks istorijoje.","Cancel competition? Saved series remain in history.")))void run(async()=>{event=await call({action:"cancel",eventId:event.id});await refreshList()})}));
  const copyDate=node("input");copyDate.type="date";copyDate.value=dateNow();copyDate.setAttribute("aria-label",t("Kopijos data","Copy date"));actions.append(copyDate,btn("COPY COMPETITION",()=>void run(async()=>{event=await call({action:"copy",eventId:event.id,config:{newId:crypto.randomUUID(),date:copyDate.value}});await refreshList()})));view.append(actions)}
 for(const b of body.querySelectorAll("button,input,select"))b.disabled=busy||b.dataset?.blocked==="1";
 }
 async function refreshList(){page=0;state=await call({action:"list",page});}
 async function browse(next){await run(async()=>{state=await call({action:"list",page:next});page=next})}
 async function run(fn){if(busy)return;busy=true;status.textContent="";draw();try{await fn();if(host.isConnected)status.textContent=""}catch(e){status.textContent=errorText(lang,e)}finally{busy=false;if(host.isConnected)draw()}}
 list.onchange=()=>{const id=list.value;if(!id){event=null;draw();return}void run(async()=>{event=await call({action:"load",eventId:id})})};
 function editor(){setup.replaceChildren();form=node("form",null,"ce-editor");const name=node("input"),date=node("input"),category=node("select"),hc=node("select"),count=node("select"),programs=node("div",null,"ce-programs"),roster=node("div",null,"ce-roster");name.required=true;name.maxLength=60;name.placeholder="CUP";name.value="CLUB CUP";date.type="date";date.required=true;date.value=dateNow();
 const field=(title,input)=>{const label=node("label",title);label.append(input);return label};
 for(const c of ["all","18+","22+","60+"])category.append(opt(c,c==="all"?t("Visi suaugę","All adults"):c));category.value="all";
 for(const [h,c] of [[1,1],[1,2],[2,1],[2,2],[3,1],[3,2]])hc.append(opt(h+":"+c,preset(h,c)));hc.value="2:2";for(let i=1;i<=8;i++)count.append(opt(i,String(i)));count.value="2";
 let order=[],excluded=new Set(),programValues=[1,2];const candidates=()=>state.members.filter(m=>m.allowAssignment===true&&(category.value==="all"||m.ageGroup===category.value));
 function renderRoster(){const people=candidates(),ids=people.map(m=>m.id);order=order.filter(id=>ids.includes(id));for(const id of ids)if(!order.includes(id))order.push(id);roster.replaceChildren();for(const id of order){const m=people.find(p=>p.id===id),row=node("div",null,"ce-entrant"),check=node("input"),label=node("label");check.type="checkbox";check.checked=!excluded.has(id);check.onchange=()=>{if(check.checked)excluded.delete(id);else excluded.add(id);renderRoster()};label.append(check,node("span",m.nick+" · "+m.ageGroup));row.append(label);
 for(const [delta,text] of [[-1,"↑"],[1,"↓"]]){const b=btn(text,()=>{const i=order.indexOf(id),j=i+delta;if(j>=0&&j<order.length){[order[i],order[j]]=[order[j],order[i]];renderRoster()}});b.dataset.blocked=order.indexOf(id)+delta<0||order.indexOf(id)+delta>=order.length?"1":"0";b.disabled=b.dataset.blocked==="1";row.append(b)}roster.append(row)}
 if(!people.length)roster.append(node("p",t("Nėra dalyvių su QR leidimu.","No entrants with QR permission."),"ce-note"))}
 function renderPrograms(){programs.replaceChildren();for(let i=0;i<Number(count.value);i++){const select=node("select");for(let j=1;j<=10;j++)select.append(opt(j,String(j)));select.value=String(programValues[i]||i+1);select.onchange=()=>{programValues[i]=Number(select.value)};programs.append(field("S"+(i+1)+" · ISSF",select))}}
 count.onchange=renderPrograms;category.onchange=()=>{excluded.clear();renderRoster()};renderPrograms();renderRoster();
 const submit=node("button",t("Paruošti lentelę","Prepare table"));submit.type="submit";form.append(field(t("Pavadinimas","Name"),name),field(t("Data","Date"),date),field(t("Kategorija","Category"),category),field("H/C",hc),field(t("Serijų skaičius","Rounds"),count),programs,node("strong",t("Dalyviai ir starto eilė","Entrants and start order")),roster,submit);setup.append(form);
 form.onsubmit=e=>{e.preventDefault();const [h,c]=hc.value.split(":").map(Number),selected=order.filter(id=>!excluded.has(id));if(!selected.length){status.textContent=t("Pasirink bent vieną dalyvį.","Select at least one entrant.");return}const config={name:name.value.trim(),date:date.value,category:category.value,h,c,programs:Array.from({length:Number(count.value)},(_,i)=>programValues[i]||i+1),roster:selected};void run(async()=>{event=await call({action:"prepare",eventId:crypto.randomUUID(),config});editing=false;setup.replaceChildren();await refreshList()})}}
 draw();if(state.active)void run(async()=>{event=await call({action:"load",eventId:state.active})});return {getEvent:()=>event,refresh:()=>run(async()=>{state=await call({action:"list",page});if(event)event=await call({action:"load",eventId:event.id});else if(state.active)event=await call({action:"load",eventId:state.active})})}
 }
 async function privateMount(host,{club,credential,lang}){try{if(!club?.id||!await capability()||!host.isConnected)return;const call=b=>request(credential,club.id,b);const initial=await call({action:"list",page:0});if(host.isConnected&&Array.isArray(initial.events)&&Array.isArray(initial.members))mount(host,{lang,request:call,initial})}catch{}}
 async function activeFor(credential,clubs){if(!clubs.length||!await capability())return [];const results=await Promise.all(clubs.map(async c=>{const data=await request(credential,c.id,{action:"list",page:0});if(!data.active)return null;const event=await request(credential,c.id,{action:"load",eventId:data.active});return event?.state==="running"?{clubId:c.id,club:c.name,event}:null}));return results.filter(Boolean)}
 function matching(event,result){if(!event||event.state!=="running"||event.h!==result?.h||event.c!==result?.c)return [];return event.rows.flatMap(r=>{const i=r.scores.findIndex(v=>v===null);return r.eligible&&r.id&&i>=0&&event.programs[i]===result.program?[{id:r.id,nick:r.nick,round:i+1}]:[]})}
 globalThis.TrapClubCompetition={mount,privateMount,activeFor,request,matching,errorText,board,preset};
})();