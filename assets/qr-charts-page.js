"use strict";
(()=>{
 const $=id=>document.getElementById(id),params=new URLSearchParams(location.search);
 let lang=params.get("lang")==="en"?"en":"lt",hc="H1C2",ranking="current",version=0,token=null;
 const divs=[["H1C1","MASTER"],["H1C2","PRO"],["H2C1","FAN · C1"],["H2C2","FAN · C2"],["H3C1","FUNNY · C1"],["H3C2","FUNNY · C2"]];
 const t=(lt,en)=>lang==="lt"?lt:en;
 function el(tag,txt){const e=document.createElement(tag);e.textContent=txt;return e;}
 function buttons(id,items,selected,change){$(id).replaceChildren(...items.map(([v,label])=>{const b=el("button",label);b.type="button";b.setAttribute("aria-pressed",String(v===selected));b.classList.toggle("active",v===selected);b.onclick=()=>{change(v);render();load();};return b;}));}
 function render(){document.documentElement.lang=lang;$("clubs-link").href="/community-charts-preview.html?scope=clubs&lang="+lang;$("teams-link").href="/community-charts-preview.html?scope=teams&lang="+lang;$("lang").textContent=t("EN","LT");$("profile-link").textContent=t("MANO PROFILIS","MY PROFILE");$("profile-link").href="/me?lang="+lang;$("private-link").textContent=t("Privati QR peržiūra","Private QR view");$("private-link").href="/records?private=1&lang="+lang;$("notice").textContent=t("Uždaras Preview pilotas · tik sutikusių suaugusiųjų QR rezultatai. Ne oficialios varžybos.","Closed Preview pilot · opted-in adult QR results only. Not official competition.");$("rule").textContent=t("CURRENT: paskutinės 8 pateiktos serijos. RECORDS: geriausias 8 iš eilės pateiktų serijų blokas. Nepateiktų serijų sistema nemato.","CURRENT: latest 8 submitted series. RECORDS: best 8 consecutive submitted series. Unsubmitted series are not visible.");$("refresh").textContent=t("Atnaujinti","Refresh");buttons("divisions",divs,hc,v=>hc=v);buttons("ranking",[["current","CURRENT"],["records","RECORDS"]],ranking,v=>ranking=v);}
 async function load(){
  const id=++version;$("results").replaceChildren();$("status").textContent=t("Tikrinama…","Loading…");
  try{
   const cap=await fetch("/api/qr-charts",{cache:"no-store"}).then(r=>r.json());
   if(!cap.enabled)throw Error("closed");
   try{token=localStorage.getItem("trapfan-participant-recovery-v1");}catch{token=null;}
   if(!/^(?:s1_)?[a-f0-9]{64}$/.test(token||""))throw Error("profile");
   const r=await fetch("/api/qr-charts",{method:"POST",headers:{"Content-Type":"application/json"},cache:"no-store",body:JSON.stringify({action:"ranking",h:Number(hc[1]),c:Number(hc[3]),ranking,recoveryToken:token})});
   const data=await r.json();if(!r.ok||data.source!=="verified_qr"||data.official!==false||!Array.isArray(data.results))throw Error("unavailable");
   if(id!==version)return;
   for(const p of data.results){const row=document.createElement("tr"),nick=document.createElement("td"),a=el("a",(p.country?ProfileCountries.flag(p.country)+" ":"")+"@"+p.handle);a.href="/@"+encodeURIComponent(p.handle)+"?lang="+lang;nick.append(a);row.append(el("td",p.rank),nick,el("td",p.score+"/200"),el("td",p.first+" / "+p.second+" / "+p.miss),el("td",p.series));$("results").append(row);}
   $("status").textContent=data.results.length?"":t("Dar nėra įskaitytų dalyvių.","No qualified participants yet.");
  }catch(e){if(id===version)$("status").textContent=e.message==="closed"?t("CHARTS pilotas dar neįjungtas.","CHARTS pilot is not enabled."):e.message==="profile"?t("Pirmiausia atverk savo profilį.","Open your profile first."):t("Nepavyko gauti rezultatų.","Could not load results.");}
 }
 $("lang").onclick=()=>{lang=lang==="lt"?"en":"lt";render();load();};$("refresh").onclick=load;render();load();
})();
