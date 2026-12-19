"use strict";
(()=>{
 const $=id=>document.getElementById(id);let token=null,lang="lt",epoch=0,data=null,busy=false,link="",club=false,revision="";
 const T=(a,b)=>lang==="lt"?a:b;
 async function request(b,credential){const r=await fetch("/api/club-access",{method:"POST",headers:{"Content-Type":"application/json"},cache:"no-store",body:JSON.stringify({...b,recoveryToken:credential})});if(!r.ok)throw Error("unavailable");return r.json();}
 function render(){
  $("club-access-panel").hidden=!data||!club;
  const address=$("club-slug-form"),field=$("club-slug"),url=$("club-slug-link");address.hidden=!data||!Object.hasOwn(data,"slug");if(!address.hidden){$("club-slug-label").textContent=T("Klubo adresas (atskirai nuo pavadinimo)","Club address (independent of name)");$("club-slug-save").textContent=T("Išsaugoti adresą","Save address");if(document.activeElement!==field)field.value=data.slug||"";field.disabled=busy;$("club-slug-save").disabled=busy;$("club-slug-quota").textContent=T("Adreso keitimų liko: ","Address changes remaining: ")+data.slugChangesRemaining;url.hidden=!data.listed||!data.slug;if(!url.hidden){url.href="/club/"+data.slug+"?lang="+lang;url.textContent="trapfan.com/club/"+data.slug;}}
  $("club-access-list").textContent=data?.listed?T("Slėpti iš WORLD","Hide from WORLD"):T("Rodyti WORLD","Show in WORLD");
  $("club-access-note").textContent=data?.listed?T("Klubas matomas viešame kataloge. Narių duomenys neskelbiami.","Your club appears in the public directory. Member data is not listed."):T("Klubas privatus. Į WORLD pateks tik tau leidus.","Your club is private. Listing requires your approval.");
  $("club-access-invite").textContent=T("+ Pakviesti narį","+ Invite member");$("club-access-revoke").textContent=T("Atšaukti kvietimus","Revoke invitations");
  $("club-access-pending").textContent=T("Galiojantys nepanaudoti kvietimai: ","Unused active invitations: ")+(data?.pending||0)+(data?.admissions===true?"":T(" · Naujų narių priėmimas uždarytas."," · New member admission closed."));
  $("club-access-link-wrap").hidden=!link;$("club-access-link").value=link;$("club-access-copy").textContent=T("Kopijuoti","Copy");
  for(const id of ["club-access-list","club-access-invite","club-access-revoke","club-access-copy"])$(id).disabled=busy;
  $("club-access-revoke").disabled=busy||!data?.pending;$("club-access-invite").disabled=busy||data?.admissions!==true||(data?.pending>=10);
 }
 function status(a,b){$("club-access-status").textContent=T(a,b);}
 async function run(b){if(busy||!data||!token)return;const g=epoch,credential=token;busy=true;render();try{const r=await request(b,credential);if(g!==epoch)return;data=r;if(b.action==="issue"){link=location.origin+"/club-join.html?lang="+lang+"#invite="+r.invite;status("Vienkartinis kvietimas galioja 7 dienas. Gavėjas gali sukurti savo privatų profilį, kai kvietimų registracija įjungta.","Single-use invitation is valid for 7 days. The recipient can create a private profile when invitation registration is enabled.");}else{if(b.action==="revokeAll")link="";status("Išsaugota.","Saved.");}}catch{if(g===epoch)status(b.action==="setSlug"?"Adresas užimtas, rezervuotas arba pasiektas keitimų limitas.":"Nepavyko. Bandyk dar kartą.",b.action==="setSlug"?"Address unavailable, reserved or change limit reached.":"Could not save. Try again.");}finally{if(g===epoch){busy=false;render();}}}
 $("club-slug-form").onsubmit=e=>{e.preventDefault();const slug=$("club-slug").value.trim().toLowerCase();if(/^[a-z0-9][a-z0-9_-]{1,23}$/.test(slug))void run({action:"setSlug",slug});};
 $("club-access-list").onclick=()=>{if(!data)return;const listed=!data.listed;if(listed&&!confirm(T("Skelbti klubo pavadinimą, miestą, šalį, emblemą ir spalvą viešame WORLD kataloge? Narių ir profilio duomenys nebus rodomi.","Publish the club name, city, country, emblem and color in the public WORLD directory? Member and profile details will not be shown.")))return;void run({action:"listClub",listed});};
 $("club-access-invite").onclick=()=>void run({action:"issue"});
 $("club-access-revoke").onclick=()=>{if(confirm(T("Atšaukti visus nepanaudotus kvietimus?","Revoke all unused invitations?")))void run({action:"revokeAll"});};
 $("club-access-copy").onclick=async()=>{if(!link)return;try{await navigator.clipboard.writeText(link);status("Nuoroda nukopijuota.","Link copied.");}catch{$("club-access-link").select();status("Nukopijuok pažymėtą nuorodą.","Copy the selected link.");}};
 window.TrapClubAccess={async sync(c){lang=c.lang||"lt";const next=c.club&&c.credential?c.credential:null,rev=c.club?JSON.stringify([c.club.name,c.club.city,c.club.country,c.club.emblem,c.club.theme]):"";
  if(next===token&&rev===revision){render();return;}
  const changed=next!==token;token=next;revision=rev;club=!!next;const g=++epoch;busy=false;data=null;if(changed){link="";$("club-access-status").textContent="";}render();if(!token)return;
  try{const r=await request({action:"load"},next);if(g!==epoch)return;data=r;render();}catch{if(g===epoch){data=null;render();}}
 }};
})();
