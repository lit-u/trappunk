"use strict";
(()=>{
 const $=id=>document.getElementById(id),lang=new URLSearchParams(location.search).get("lang")==="en"?"en":"lt",T=(a,b)=>lang==="lt"?a:b;
 document.documentElement.lang=lang;
 // A new invitation can be opened while the same page is already displayed.
 window.addEventListener("hashchange",()=>{const v=new URLSearchParams(location.hash.slice(1)).get("invite");if(/^[a-f0-9]{64}$/.test(v||""))location.reload();});
 const u=new URLSearchParams(location.hash.slice(1)),invite=u.get("invite")||"";
 if(location.hash)history.replaceState(null,"",location.pathname+location.search);
 const KEY="trapfan-participant-recovery-v1";let credential=null;try{credential=localStorage.getItem(KEY);}catch{}
 const valid=v=>typeof v==="string"&&/^[a-f0-9]{64}$/.test(v),validCredential=v=>typeof v==="string"&&/^(?:s1_)?[a-f0-9]{64}$/.test(v);
 $("join-title").textContent=T("Klubo kvietimas","Club invitation");$("join-profile").textContent=T("PROFILIAI","PROFILES");$("join-profile").href="/me?lang="+lang;$("join-world").href="/challenge.html?section=clubs&lang="+lang;
 $("join-label").textContent=T("Kvietimo kodas","Invitation code");$("join-submit").textContent=T("Priimti kvietimą","Accept invitation");
 $("join-note").textContent=T("Kvietimas skirtas jau patvirtintam profiliui. Vieša registracija dar uždaryta.","An invitation requires an already approved profile. Public registration is not open yet.");
 async function call(b){const r=await fetch("/api/club-access",{method:"POST",headers:{"Content-Type":"application/json"},cache:"no-store",body:JSON.stringify({...b,recoveryToken:credential})});if(!r.ok)throw Error(r.status===403?"forbidden":"unavailable");return r.json();}
 function draw(rows){const list=$("join-memberships");list.replaceChildren();if(!Array.isArray(rows))return;for(const c of rows){const p=document.createElement("p");p.textContent=c.name+(c.city?" · "+c.city:"");list.append(p);}}
 $("join-nickname-label").textContent="Nick";
 $("join-age-label").textContent=T("Amžiaus grupė","Age group");
 $("join-consent-text").textContent=T("Esu pilnametis, perskaičiau privatumo informaciją ir sutinku su privataus profilio sukūrimu bei naryste klube.","I am an adult, have read the privacy information and agree to create a private profile and join the club.");
 $("join-create").textContent=T("Sukurti profilį ir prisijungti","Create profile and join");
 $("join-note").textContent=T("Privatus profilis su asmeniniais QR rezultatais. Registracija tik su klubo kvietimu.","A private profile with your own QR results. Registration by club invitation only.");
 async function offerRegistration(){
  if(!valid(invite))return false;
  try{const r=await fetch("/api/club-access",{cache:"no-store"});const d=await r.json();if(!r.ok||!d.onboarding)return false;$("join-register").hidden=false;return true;}catch{return false;}
 }
 $("join-register").onsubmit=async e=>{e.preventDefault();if(!valid(invite))return;const button=$("join-create");button.disabled=true;
 try{
  // Save the credential before sending, so a lost response can be retried.
  const current=localStorage.getItem(KEY);
  if(current&&current!==credential)throw Error("profile_changed");
  if(!valid(credential)){if(current)throw Error("profile_changed");credential=Array.from(crypto.getRandomValues(new Uint8Array(32)),x=>x.toString(16).padStart(2,"0")).join("");localStorage.setItem(KEY,credential);}
  const r=await call({action:"registerInvited",invite,nickname:$("join-nickname").value,ageGroup:$("join-age").value,consent:$("join-consent").checked});
  if(!r.registered)throw Error("unavailable");draw(r.memberships);$("join-register").hidden=true;$("join-status").textContent=T("Profilis sukurtas. Išsisaugok atkūrimo raktą savo profilyje.","Profile created. Save your recovery key in your profile.");
 }catch{$("join-status").textContent=T("Registracija nepavyko. Patikrink kvietimą arba pasirink kitą Nick. Esamas profilis nekeičiamas.","Registration failed. Check your invitation or choose another Nick. Existing profiles are not changed.");}
 finally{button.disabled=false;}
 };
 if(!validCredential(credential)){if(credential){$("join-status").textContent=T("Pirmiausia naudok pagrindinį profilio atkūrimo raktą.","Use your primary profile recovery key first.");return;}void offerRegistration().then(ok=>{if(!ok)$("join-status").textContent=T("Reikalingas galiojantis klubo kvietimas.","A valid club invitation is required.");});return;}
 (async()=>{try{const r=await call({action:"memberships"});draw(r.memberships);$("join-form").hidden=false;if(valid(invite))$("join-invite").value=invite;}catch{if(!await offerRegistration())$("join-status").textContent=T("Profilis dar neturi leidimo prisijungti prie klubo arba kvietimai nepasiekiami.","This profile is not yet approved to join a club, or invitations are unavailable.");}})();
 $("join-form").onsubmit=async e=>{e.preventDefault();const code=$("join-invite").value.trim();if(!valid(code)){$("join-status").textContent=T("Netinkamas kvietimo kodas.","Invalid invitation code.");return;}$("join-submit").disabled=true;
  try{const r=await call({action:"redeem",invite:code});draw(r.memberships);$("join-invite").value="";$("join-form").hidden=true;$("join-status").textContent=T("Narystė patvirtinta.","Membership confirmed.");}
  catch{$("join-status").textContent=T("Kvietimas nebegalioja arba narystė negalima.","Invitation unavailable or membership not allowed.");}
  finally{$("join-submit").disabled=false;}
 };
})();
