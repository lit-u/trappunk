"use strict";
(()=>{
 const $=id=>document.getElementById(id),params=new URLSearchParams(location.search);
 let lang=params.get("lang")==="en"?"en":"lt",scope=params.get("scope")==="teams"?"teams":"clubs",hc="H1C2",ranking="current",format="x2",clubId="",version=0,busy=false,token=null,meta=null;
 const divs=[["H1C1","MASTER"],["H1C2","PRO"],["H2C1","FAN · C1"],["H2C2","FAN · C2"],["H3C1","FUNNY · C1"],["H3C2","FUNNY · C2"]];
 const t=(lt,en)=>lang==="lt"?lt:en;
 function el(tag,txt){const e=document.createElement(tag);e.textContent=txt;return e;}
 function buttons(id,items,selected,change){$(id).replaceChildren(...items.map(([v,label])=>{const b=el("button",label);b.type="button";b.setAttribute("aria-pressed",String(v===selected));b.classList.toggle("active",v===selected);b.onclick=()=>{change(v);render();load();};return b;}));}
 async function request(b){const r=await fetch("/api/community-charts",{method:"POST",headers:{"Content-Type":"application/json"},cache:"no-store",body:JSON.stringify({...b,recoveryToken:token})});const d=await r.json();if(!r.ok)throw Error(d.error||"unavailable");return d;}
 function render(){
  document.documentElement.lang=lang;$("lang").textContent=t("EN","LT");$("profile-link").textContent=t("MANO PROFILIS","MY PROFILE");$("profile-link").href="/me?lang="+lang;$("individual").href="/charts-preview.html?lang="+lang;$("clubhouse-link").href="/clubhouse-preview.html?lang="+lang;
  $("notice").textContent=t("Uždaras Preview · patvirtintos QR treniruotės, ne oficialios varžybos.","Closed Preview · verified QR practice, not official competition.");
  $("scope-title").textContent=scope.toUpperCase();$("clubs-tab").classList.toggle("active",scope==="clubs");$("teams-tab").classList.toggle("active",scope==="teams");$("clubs-tab").setAttribute("aria-pressed",String(scope==="clubs"));$("teams-tab").setAttribute("aria-pressed",String(scope==="teams"));
  $("club-picker").hidden=scope!=="clubs";$("formats").hidden=scope!=="teams";$("club-label").textContent=t("Klubas","Club");$("refresh").textContent=t("Atnaujinti","Refresh");$("name-heading").textContent=scope==="clubs"?"@Nick":t("Komanda","Team");$("extra-heading").textContent=scope==="clubs"?"SER.":t("Klubas","Club");
  $("rule").textContent=t("CURRENT: paskutinės 8 pateiktos serijos vienam dalyviui. RECORDS: geriausias 8 iš eilės pateiktų serijų blokas. Komandos įskaita tik esant visam sutikusiam sąstatui.","CURRENT: latest 8 submitted series per member. RECORDS: best 8 consecutive submitted series. Teams qualify only with a complete consenting roster.");
  $("consent-title").textContent=t("Mano klubų ir komandų sutikimai","My club and team consent");
  buttons("formats",["x2","x1+1","x3","x5"].map(x=>[x,x]),format,v=>format=v);buttons("divisions",divs,hc,v=>hc=v);buttons("rankings",[["current","CURRENT"],["records","RECORDS"]],ranking,v=>ranking=v);
 }
 function renderMeta(){
  const clubs=meta.clubs||[];if(!clubs.some(x=>x.id===clubId))clubId=clubs[0]?.id||"";
  $("club").replaceChildren(...clubs.map(x=>{const o=el("option",x.name);o.value=x.id;o.selected=x.id===clubId;return o;}));$("club").disabled=!clubs.length;
  $("consent-panel").hidden=false;$("consents").replaceChildren();
  $("consent-hint").textContent=meta.eligible?t("Kiekvienos narystės sutikimas atskiras. Atšaukus bendrą CHARTS sutikimą, šie sutikimai išjungiami.","Every membership needs separate consent. Withdrawing individual CHARTS consent clears these choices."):t("Pirmiausia įjunk individualų CHARTS sutikimą PROFILE. Narysčių sutikimus gali atšaukti ir dabar.","First enable individual CHARTS consent in PROFILE. You may still withdraw membership consent.");
  const rows=[...(meta.myClubs||[]).map(x=>({...x,scope:"clubs"})),...(meta.myTeams||[]).map(x=>({...x,scope:"teams"}))];
  for(const x of rows){const row=document.createElement("div");row.className="team-member";const name=el("strong",x.name+(x.format?" · "+x.format:" · CLUB")),button=el("button",x.enabled?t("Atšaukti","Withdraw"):t("Sutinku","Opt in"));button.className="text-btn";button.type="button";button.disabled=busy||!x.enabled&&(!meta.eligible||!x.available);button.onclick=()=>changeConsent(x);row.append(name,button);$("consents").append(row);}
  if(!rows.length)$("consents").append(el("p",t("Aktyvių narysčių dar nėra.","No active memberships yet.")));
 }
 async function changeConsent(x){if(busy)return;busy=true;renderMeta();$("consent-status").textContent=t("Išsaugoma…","Saving…");try{await request({action:"consent",scope:x.scope,id:x.id,enabled:!x.enabled});$("consent-status").textContent=t("Išsaugota.","Saved.");}catch{$("consent-status").textContent=t("Nepavyko pakeisti sutikimo.","Could not change consent.");}finally{busy=false;await load();}}
 async function load(){
  const id=++version;$("results").replaceChildren();$("status").textContent=t("Tikrinama…","Loading…");$("consent-panel").hidden=true;
  try{
   const cap=await fetch("/api/community-charts",{cache:"no-store"}).then(r=>r.json());if(!cap.enabled)throw Error("closed");
   try{token=localStorage.getItem("trapfan-participant-recovery-v1");}catch{token=null;}
   if(!/^(?:s1_)?[a-f0-9]{64}$/.test(token||""))throw Error("profile");
   const next=await request({action:"list"});if(id!==version)return;meta=next;renderMeta();
   if(scope==="clubs"&&!clubId){$("status").textContent=t("Dar nėra įjungtų klubų.","No clubs have opted in yet.");return;}
   const b={action:"ranking",scope,h:Number(hc[1]),c:Number(hc[3]),ranking,...(scope==="clubs"?{clubId}:{format})};const data=await request(b);if(id!==version)return;
   if(data.source!=="verified_qr"||data.official!==false||data.scope!==scope||!Array.isArray(data.results))throw Error("unavailable");
   for(const p of data.results){const row=document.createElement("tr"),name=document.createElement("td");
    if(scope==="clubs"){const a=el("a",(p.country?ProfileCountries.flag(p.country)+" ":"")+"@"+p.handle);a.href="/@"+encodeURIComponent(p.handle)+"?lang="+lang;name.append(a);}else name.textContent=p.name;
    row.append(el("td",p.rank),name,el("td",p.score+"/"+(scope==="clubs"?200:p.target)),el("td",p.first+" / "+p.second+" / "+p.miss),el("td",scope==="clubs"?p.series:p.club?.name||"—"));$("results").append(row);
   }
   $("status").textContent=data.results.length?"":t("Dar nėra įskaitytų rezultatų.","No qualified results yet.");
  }catch(e){if(id===version){$("consent-panel").hidden=true;$("status").textContent=e.message==="closed"?t("CLUBS / TEAMS pilotas dar neįjungtas.","CLUBS / TEAMS pilot is not enabled."):e.message==="profile"||e.message==="profile_required"?t("Pirmiausia atverk savo profilį.","Open your profile first."):t("Nepavyko gauti rezultatų.","Could not load results.");}}
 }
 function changeScope(v){scope=v;render();load();}
 $("clubs-tab").onclick=()=>changeScope("clubs");$("teams-tab").onclick=()=>changeScope("teams");$("club").onchange=()=>{clubId=$("club").value;load();};$("lang").onclick=()=>{lang=lang==="lt"?"en":"lt";render();load();};$("refresh").onclick=load;render();load();
})();
