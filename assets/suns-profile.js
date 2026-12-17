"use strict";
(()=>{
 const $=id=>document.getElementById(id);let state=null,ref=null,cred=null,generation=0,wallet=null;
 const T=(lt,en)=>state?.lang==="lt"?lt:en;
 function draw(){
  if(!wallet)return;
  $("suns-balance").textContent=String(wallet.balance)+" ☀️";
  $("suns-intro").textContent=T("Įvadinis QR atlygis","Intro QR reward")+": "+wallet.qrIntro+"/10 ☀️";
  $("suns-history-title").textContent=T("Istorija","History");
  const list=$("suns-history");list.replaceChildren();
  for(const entry of wallet.history||[]){
   const row=document.createElement("li"),name=document.createElement("span"),value=document.createElement("strong");
   name.textContent=entry.kind==="qr_intro"?T("Patvirtinta QR serija","Verified QR series"):entry.kind==="first_club"?T("Pirmasis klubas","First club"):entry.note||T("Paskatinimas","Award");
   value.textContent="+"+entry.amount+" ☀️";row.append(name,value);list.append(row);
  }
  $("suns-note").textContent=state.demo?T("DEMO · pavyzdys, ne tikras balansas.","DEMO · example, not a real balance."):T("Saulės kaupiamos. Pirkimas ir išleidimas dar neveikia.","Earn only. Purchasing and spending are not open.");
 }
 async function sync(next){
  state=next;
  if(!next.profile||next.publicView||next.profile.restrictedPilot||(!next.credential&&!next.demo)){generation++;ref=null;cred=null;wallet=null;$("suns-panel").hidden=true;return;}
  if(ref===next.profile&&cred===next.credential){draw();return;}
  ref=next.profile;cred=next.credential;wallet=null;const id=++generation;$("suns-panel").hidden=true;
  if(next.demo){wallet={balance:108,qrIntro:4,history:[{kind:"perfect_25",amount:4,note:"FAN H2C1 · 25/25"},...Array.from({length:4},()=>({kind:"qr_intro",amount:1})),{kind:"first_club",amount:100}]};draw();$("suns-panel").hidden=false;return;}
  try{
   const cap=await fetch("/api/suns",{cache:"no-store"}).then(r=>r.ok?r.json():null);if(id!==generation||!cap?.enabled)return;
   const r=await fetch("/api/suns",{method:"POST",headers:{"Content-Type":"application/json"},cache:"no-store",body:JSON.stringify({action:"wallet",recoveryToken:next.credential})});
   if(!r.ok||id!==generation)return;const data=await r.json();if(id!==generation||!Number.isSafeInteger(data.balance)||data.balance<0||!Number.isInteger(data.qrIntro)||!Array.isArray(data.history))return;
   wallet=data;draw();$("suns-panel").hidden=false;
  }catch{if(id===generation)$("suns-panel").hidden=true;}
 }
 window.TrapSunsProfile={sync};
})();
