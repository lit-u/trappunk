"use strict";
(()=>{
 const $=id=>document.getElementById(id);
 const login=$("login"),hub=$("hub"),status=$("status"),enter=$("enter"),logout=$("logout");
 const key="trapfan-participant-recovery-v1";
 let busy=false;
 function locked(message){
  hub.hidden=true;login.hidden=false;status.textContent=message;
  let root=null;try{root=localStorage.getItem(key);}catch{}
  enter.disabled=!/^[a-f0-9]{64}$/.test(root||"");
 }
 function open(){login.hidden=true;hub.hidden=false;$("install").hidden=location.pathname!=="/admin/install";}
 async function request(action,recoveryToken){
  const body={action};if(action==="login")body.recoveryToken=recoveryToken;
  const r=await fetch("/api/admin-session",{method:"POST",credentials:"same-origin",cache:"no-store",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});
  if(r.status===403&&action!=="logout")return false;
  if(!r.ok)throw Error("unavailable");
  return (await r.json()).authorized===true;
 }
 async function refresh(){
  if(busy)return;busy=true;
  try{if(await request("status"))open();else locked("Owner authorization required.");}
  catch{locked("Admin access is unavailable.");enter.disabled=true;}
  finally{busy=false;}
 }
 enter.addEventListener("click",async()=>{
  if(busy)return;busy=true;enter.disabled=true;
  try{const root=localStorage.getItem(key);if(await request("login",root))open();else locked("Access denied. Primary owner profile required.");}
  catch{locked("Admin access is unavailable.");enter.disabled=true;}
  finally{busy=false;}
 });
 logout.addEventListener("click",async()=>{
  if(busy)return;busy=true;logout.disabled=true;
  try{await request("logout");locked("Signed out.");}
  catch{locked("Sign-out could not be confirmed. Retry or close this browser.");enter.disabled=true;}
  finally{logout.disabled=false;busy=false;}
 });
 const report=$("install-report"),check=$("install-check"),checkStatus=$("install-status");
 report.addEventListener("change",()=>{
  check.disabled=report.files.length!==1;
  checkStatus.textContent="";
 });
 check.addEventListener("click",async()=>{
  if(check.disabled||hub.hidden)return;
  check.disabled=true;report.disabled=true;
  checkStatus.textContent="Checking registry...";
  try{
   const file=report.files[0];
   if(!file||file.size>16384)throw Error("invalid");
   const r=JSON.parse(await file.text());
   if(r.schema!==1||r.public_key_readback!==true||!r.qr||
      !["EXISTING_KEY_CHECK","FRESH_CANDIDATE"].includes(r.mode))throw Error("invalid");
   const body={hardware:r.hardware,keyId:r.qr.key_id,publicDer:r.qr.public_der,sha256:r.qr.sha256};
   const response=await fetch("/api/admin-install-check",{method:"POST",credentials:"same-origin",cache:"no-store",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});
   if(response.status===403){locked("Owner authorization required.");throw Error("denied");}
   if(!response.ok)throw Error("unavailable");
   const result=await response.json();
   const messages={EXACT_ACTIVE_KEY:"Registered public key matches. No changes made.",
     UNREGISTERED:"No registry entry found. Only the separately authorized new-device enrollment may register it.",
     CONFLICT:"Registry conflict. Stop and inspect; no changes made."};
   if(!Object.hasOwn(messages,result.status)||result.writesPerformed!==false)throw Error("invalid");
   checkStatus.textContent=messages[result.status];
  }catch{checkStatus.textContent="Check failed or unavailable. No registration attempted.";}
  finally{report.disabled=false;check.disabled=report.files.length!==1;}
 });
 window.addEventListener("focus",refresh);
 setInterval(refresh,30000);
 refresh();
})();