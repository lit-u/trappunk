"use strict";
(()=>{
 const $=id=>document.getElementById(id),lang=new URLSearchParams(location.search).get("lang")==="en"?"en":"lt",T=(a,b)=>lang==="lt"?a:b;
 document.documentElement.lang=lang;
 const u=new URLSearchParams(location.hash.slice(1)),invite=u.get("invite")||"";
 if(location.hash)history.replaceState(null,"",location.pathname+location.search);
 let credential=null;try{credential=localStorage.getItem("trapfan-participant-recovery-v1");}catch{}
 const valid=v=>typeof v==="string"&&/^[a-f0-9]{64}$/.test(v);
 $("join-title").textContent=T("Klubo kvietimas","Club invitation");$("join-profile").textContent=T("PROFILIAI","PROFILES");$("join-profile").href="/me?lang="+lang;$("join-world").href="/challenge.html?section=clubs&lang="+lang;
 $("join-label").textContent=T("Kvietimo kodas","Invitation code");$("join-submit").textContent=T("Priimti kvietimą","Accept invitation");
 $("join-note").textContent=T("Kvietimas skirtas jau patvirtintam profiliui. Vieša registracija dar uždaryta.","An invitation requires an already approved profile. Public registration is not open yet.");
 async function call(b){const r=await fetch("/api/club-access",{method:"POST",headers:{"Content-Type":"application/json"},cache:"no-store",body:JSON.stringify({...b,recoveryToken:credential})});if(!r.ok)throw Error(r.status===403?"forbidden":"unavailable");return r.json();}
 function draw(rows){const list=$("join-memberships");list.replaceChildren();if(!Array.isArray(rows))return;for(const c of rows){const p=document.createElement("p");p.textContent=c.name+(c.city?" · "+c.city:"");list.append(p);}}
 if(!valid(credential)){$("join-status").textContent=T("Šioje naršyklėje nėra prisijungusio patvirtinto profilio.","No approved profile is signed in on this browser.");return;}
 (async()=>{try{const r=await call({action:"memberships"});draw(r.memberships);$("join-form").hidden=false;if(valid(invite))$("join-invite").value=invite;}catch{$("join-status").textContent=T("Profilis dar neturi leidimo prisijungti prie klubo arba kvietimai nepasiekiami.","This profile is not yet approved to join a club, or invitations are unavailable.");}})();
 $("join-form").onsubmit=async e=>{e.preventDefault();const code=$("join-invite").value.trim();if(!valid(code)){$("join-status").textContent=T("Netinkamas kvietimo kodas.","Invalid invitation code.");return;}$("join-submit").disabled=true;
  try{const r=await call({action:"redeem",invite:code});draw(r.memberships);$("join-invite").value="";$("join-form").hidden=true;$("join-status").textContent=T("Narystė patvirtinta.","Membership confirmed.");}
  catch{$("join-status").textContent=T("Kvietimas nebegalioja arba narystė negalima.","Invitation unavailable or membership not allowed.");}
  finally{$("join-submit").disabled=false;}
 };
})();
