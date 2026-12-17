"use strict";
(()=>{
 const $=id=>document.getElementById(id);
 let state=null,profileRef=null,generation=0,busy=false;
 const msg=(lt,en)=>state?.lang==="lt"?lt:en;
 async function call(body){const r=await fetch("/api/qr-charts",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body),cache:"no-store"});const data=await r.json();if(!r.ok)throw Error(data.error||"unavailable");return data;}
 function draw(){
  $("charts-consent-title").textContent=msg("Dalyvauti CHARTS reitinguose","Participate in CHARTS");
  $("charts-consent-note").textContent=msg("Neoficialus patvirtintų QR serijų reitingas. Rodomas @nick, rezultatas ir šalis, jei ją leidai rodyti. Sutikimą galima atšaukti.","Unofficial verified QR rankings. Shows @nick, score and country if you allowed it. You can withdraw consent.");
  $("charts-open").textContent="CHARTS";
  $("charts-open").href="/charts-preview.html?lang="+(state?.lang==="lt"?"lt":"en");
 }
 async function sync(next){
  state=next;draw();
  if(!next.profile||!next.credential||next.publicView||next.demo||next.profile.restrictedPilot){generation++;profileRef=null;$("charts-consent-panel").hidden=true;return;}
  if(profileRef===next.profile)return;
  profileRef=next.profile;const id=++generation;$("charts-consent-panel").hidden=true;
  try{
   const capability=await fetch("/api/qr-charts",{cache:"no-store"}).then(r=>r.ok?r.json():null);
   if(id!==generation||!capability?.enabled)return;
   const data=await call({action:"status",recoveryToken:next.credential});
   if(id!==generation)return;
   $("charts-consent-panel").hidden=false;$("charts-consent").checked=data.enabled===true;
   $("charts-consent").disabled=busy||(!data.eligible&&!data.enabled);
   $("charts-consent-status").textContent=data.eligible?"":msg("Pirmiausia išsaugok viešą suaugusiojo profilį.","Save a public adult profile first.");
  }catch{if(id===generation)$("charts-consent-panel").hidden=true;}
 }
 $("charts-consent").onchange=async()=>{
  if(!state||busy)return;
  const id=generation,desired=$("charts-consent").checked,token=state.credential;
  busy=true;$("charts-consent").disabled=true;
  try{const data=await call({action:"consent",enabled:desired,recoveryToken:token});if(id===generation){$("charts-consent").checked=data.enabled===true;$("charts-consent-status").textContent=msg("Išsaugota.","Saved.");}}
  catch{if(id===generation){$("charts-consent").checked=!desired;$("charts-consent-status").textContent=msg("Nepavyko išsaugoti. Atnaujink profilį.","Could not save. Reload your profile.");}}
  finally{busy=false;if(id===generation)$("charts-consent").disabled=false;else if(state){profileRef=null;sync(state);}}
 };
 window.TrapQrChartsProfile={sync};
})();
