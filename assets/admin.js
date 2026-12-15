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
 window.addEventListener("focus",refresh);
 setInterval(refresh,30000);
 refresh();
})();