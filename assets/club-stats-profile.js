"use strict";
(()=>{
 const $=id=>document.getElementById(id);let token=null,lang="lt",rows=[],epoch=0,busy=false,active=false,phase="idle";
 const T=(a,b)=>lang==="lt"?a:b;
 const root=$("club-stats-settings"),list=$("club-stats-options"),status=$("club-stats-status");
 if(!root||!list||!status)return;
 let ownerClub=false;
 function place(){const host=ownerClub?$("club-public-settings"):$("member-stats-host");if(!host||root.parentElement===host)return;if(ownerClub)host.insertBefore(root,$("owner-club-open"));else host.append(root);}
 const retry=document.createElement("button");retry.type="button";retry.className="secondary club-edit-quiet";retry.onclick=()=>void load();status.after(retry);
 async function call(b,key){const r=await fetch("/api/club-access",{method:"POST",headers:{"Content-Type":"application/json"} ,cache:"no-store",body:JSON.stringify({...b,recoveryToken:key})});if(!r.ok)throw Error();return r.json();}
 function render(){
  place();root.hidden=!token||(!ownerClub&&phase==="empty");list.replaceChildren();$("club-stats-summary").textContent=T("Klubo statistika","Club statistics");
  retry.hidden=phase!=="error"&&phase!=="empty";retry.disabled=busy;retry.textContent=T("Atnaujinti","Refresh");
  if(!token)return;
  if(phase==="loading")status.textContent=T("Kraunama statistika…","Loading statistics…");
  if(phase==="error")status.textContent=T("Nustatymų nepavyko užkrauti. Bandyk atnaujinti.","Could not load settings. Try refreshing.");
  if(phase==="empty")status.textContent=T("Statistikos nustatymai atsiras įstojus į klubą arba jį sukūrus.","Statistics settings appear after joining or creating a club.");
  for(const c of rows){
   const title=document.createElement("h4");title.textContent=c.name;if(rows.length>1||!ownerClub||!c.owner)list.append(title);
   for(const [action,enabled,lt,en] of [...(c.owner?[["statsClub",c.publicStats,"Skelbti klubo statistiką","Publish club statistics"]]:[]),["statsMember",c.memberConsent,"Įtraukti mano rezultatus į viešą klubo statistiką","Include my results in public club statistics"]]){
    const label=document.createElement("label"),input=document.createElement("input"),span=document.createElement("span");label.className="agreement club-stats-choice";input.type="checkbox";input.dataset.statsAction=action;input.checked=enabled;input.disabled=busy;span.textContent=T(lt,en);input.onchange=()=>{if(action==="statsMember"&&input.checked&&!confirm(T("Įtraukti visą mano QR istoriją, ir iki įstojimo į klubą? Kai dalyvauji vienas, BEST ir APPROX galima atpažinti.","Include my entire QR history, including before joining? If I am the sole contributor, BEST and APPROX may be identifiable."))){input.checked=false;return;}void save(action,c.id,input.checked);};label.append(input,span);list.append(label);
   }
   if(c.memberConsent&&!c.fullHistory){const expand=document.createElement("button");expand.type="button";expand.className="secondary club-edit-quiet";expand.textContent=T("Įtraukti ir ankstesnes QR serijas","Include earlier QR series");expand.disabled=busy;expand.onclick=()=>{if(confirm(T("Įtraukti visą mano QR istoriją, ir iki įstojimo į klubą? Kai dalyvauji vienas, BEST ir APPROX galima atpažinti.","Include my entire QR history, including before joining? If I am the sole contributor, BEST and APPROX may be identifiable.")))void save("statsMember",c.id,true);};list.append(expand);}
   const note=document.createElement("p");note.className="small";note.textContent=T("BEST – geriausia QR serija iš pasirinktos viešinimo istorijos; APPROX – 4–8 naujausių tos pačios kategorijos serijų pataikymas. Vieno dalyvio rezultatus galima atpažinti.","BEST – best QR series within the shared history; APPROX – hit rate across latest 4–8 series in one division. A sole contributor may be identifiable.");list.append(note);
  }
 }
 async function load(){if(!token||!active||busy)return;const g=++epoch,key=token;phase="loading";render();try{const cap=await fetch("/api/club-access",{cache:"no-store"}).then(r=>r.ok?r.json():null);if(g!==epoch)return;if(cap?.stats!==true)throw Error();const r=await call({action:"statsLoad"},key);if(g!==epoch)return;if(!Array.isArray(r.clubs))throw Error();rows=r.clubs;phase=rows.length?"ready":"empty";status.textContent="";render();}catch{if(g===epoch){rows=[];phase="error";render();}}}
 async function save(action,clubId,enabled){if(!token||busy)return;const g=epoch,key=token;busy=true;render();try{const r=await call({action,clubId,enabled},key);if(g!==epoch)return;if(!Array.isArray(r.clubs))throw Error();rows=r.clubs;phase=rows.length?"ready":"empty";status.textContent=T("Išsaugota.","Saved.");}catch{if(g===epoch)status.textContent=T("Nepavyko išsaugoti. Bandyk dar kartą.","Could not save. Try again.");}finally{if(g===epoch){busy=false;render();}}}
 window.TrapClubStats={sync(c){const next=c.profile?.restrictedPilot&&(!c.profile.youthPilot||c.profile.youthClubsEnabled===true)&&!c.publicView&&!c.demo?c.credential:null;lang=c.lang||"lt";const reload=next!==token||(!active&&c.active);active=!!c.active;if(next!==token){epoch++;rows=[];busy=false;token=next;phase="idle";status.textContent="";}render();if(reload&&token&&active)void load();},refresh:load,setOwnerClub(value){ownerClub=!!value;place();render();}};
 window.addEventListener("focus",()=>{if(token&&active)void load();});
})();
