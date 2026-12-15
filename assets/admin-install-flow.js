"use strict";
(()=>{
 const $=id=>document.getElementById(id);
 const hub=$("hub"),mac=$("enroll-mac"),number=$("enroll-number"),secret=$("enroll-stepup");
 const reserve=$("enroll-reserve"),runtime=$("enroll-runtime"),report=$("enroll-report"),
   challenge=$("enroll-challenge"),sign=$("enroll-sign"),download=$("enroll-download"),
   proof=$("enroll-proof"),complete=$("enroll-complete"),reset=$("enroll-reset"),status=$("enroll-status");
 let selected=null,ctx=null,working=false,finished=false,generation=0;
 function need(ok,message){if(!ok)throw Error(message);}
 function sync(){
   const idle=!working&&!hub.hidden;
   mac.disabled=number.disabled=!!selected||!idle;
   reserve.disabled=!idle||!!selected||finished;
   runtime.hidden=!selected||finished; sign.hidden=!ctx||finished;
   report.disabled=!idle||!!ctx;challenge.disabled=!idle||!selected||!!ctx;
   download.disabled=!idle||!ctx;proof.disabled=!idle||!ctx;
   complete.disabled=!idle||!ctx||finished;reset.disabled=working;
   secret.disabled=!idle||finished;
 }
 function clear(message){
   generation++;selected=ctx=null;finished=false;secret.value="";report.value=proof.value="";
   mac.value=number.value="";$("enroll-command").textContent=$("enroll-proof-command").textContent="";
   status.textContent=message||"";sync();
 }
 async function file(input){
   const f=input.files[0];need(f&&f.size<=16384,"Select a valid JSON file.");
   return JSON.parse(await f.text());
 }
 async function request(body,token){
   need(/^[0-9a-f]{64}$/.test(token),"Enter the separate INSTALL credential.");
   const response=await fetch("/api/admin-install-enroll",{method:"POST",credentials:"same-origin",
     cache:"no-store",headers:{"Content-Type":"application/json"},body:JSON.stringify({...body,stepUp:token})});
   if(!response.ok){
     const result=await response.json().catch(()=>({}));
     const safe=["install_closed","forbidden","ledger_incomplete","reservation_conflict","registry_conflict","challenge_invalid","proof_invalid","invalid","unavailable"];
     throw Error(safe.includes(result.error)?result.error:"Request failed");
   }
   return response.json();
 }
 async function action(fn,fallback){
   if(working||hub.hidden||finished)return;
   const epoch=generation,token=secret.value;secret.value="";
   working=true;sync();status.textContent="Working...";
   try{
     const result=await fn(token);
     if(epoch===generation&&!hub.hidden)result();
   }catch(e){if(epoch===generation&&!hub.hidden)status.textContent=fallback+" "+(typeof e.message==="string"?e.message.slice(0,100):"");}
   finally{working=false;sync();}
 }
 reserve.addEventListener("click",()=>action(async token=>{
   const hw=mac.value.trim().toUpperCase(),n=Number(number.value);
   need(/^[0-9A-F]{12}$/.test(hw)&&hw!=="000000000000"&&!(parseInt(hw.slice(0,2),16)&1)&&Number.isInteger(n)&&n>=1&&n<=999999999,"Invalid MAC or number.");
   need(window.confirm("Permanently reserve TFG "+n+" for "+hw+"? Numbers are not recycled."),"Cancelled.");
   const r=await request({action:"reserve",hardware:hw,number:n},token);
   need(r.status==="RESERVED"&&r.hardware===hw&&r.number===n,"Reservation reply mismatch.");
   return ()=>{
     selected={hardware:hw,number:n};
     $("enroll-command").textContent="python tools/trapfan-live/standalone_install_runtime.py --mac "+hw+" --number "+n+" --fresh --output runtime.json";
     status.textContent="Number reserved. Prepare only this device.";
   };
 },"Reservation not confirmed. Inspect before assigning a number."));
 challenge.addEventListener("click",()=>action(async token=>{
   need(selected&&!ctx,"Reserve first.");
   const r=await file(report),label="TFG"+String(selected.number).padStart(3,"0");
   need(r.schema===1&&r.mode==="FRESH_CANDIDATE"&&r.public_key_readback===true&&
     r.hardware===selected.hardware&&r.label===label&&r.pair==="UNBOUND"&&r.qr,"Fresh report does not match reservation.");
   const q=r.qr;
   need(/^[0-9A-F]{8}$/.test(q.key_id)&&/^[0-9a-f]{182}$/.test(q.public_der)&&/^[0-9a-f]{64}$/.test(q.sha256),"Invalid report key.");
   const response=await request({action:"challenge",...selected,keyId:q.key_id,publicDer:q.public_der,sha256:q.sha256},token);
   need(response.status==="CHALLENGE"&&/^[0-9A-F]{64}$/.test(response.nonce)&&response.expiresInSeconds===300,"Invalid challenge reply.");
   return ()=>{
     ctx={schema:1,...selected,keyId:q.key_id,sha256:q.sha256,nonce:response.nonce};
     $("enroll-proof-command").textContent="python tools/trapfan-live/standalone_install_proof.py --report runtime.json --challenge challenge.json --output proof.json";
     status.textContent="Challenge issued. Sign within five minutes.";
   };
 },"Challenge not confirmed."));
 download.addEventListener("click",()=>{
   if(!ctx||working||hub.hidden)return;
   const url=URL.createObjectURL(new Blob([JSON.stringify(ctx,null,2)],{type:"application/json"}));
   const a=document.createElement("a");a.href=url;a.download="challenge.json";a.click();
   setTimeout(()=>URL.revokeObjectURL(url),1000);
 });
 complete.addEventListener("click",()=>action(async token=>{
   need(ctx,"Issue challenge first.");
   const p=await file(proof);
   need(Object.keys(p).sort().join(",")==="hardware,keyId,nonce,number,schema,sha256,signature"&&
     Object.keys(ctx).every(k=>p[k]===ctx[k])&&/^[0-9a-f]{128}$/.test(p.signature),"Proof does not match this challenge.");
   need(window.confirm("Register TFG "+ctx.number+" / "+ctx.hardware+" with key "+ctx.keyId+"?"),"Cancelled.");
   const r=await request({action:"complete",nonce:ctx.nonce,signature:p.signature},token);
   need(r.status==="REGISTERED"&&r.hardware===ctx.hardware&&r.number===ctx.number&&
     r.keyId===ctx.keyId&&r.proofOfPossession===true&&r.installComplete===false,"Registration reply mismatch.");
   return ()=>{finished=true;ctx=null;status.textContent="REGISTERED. Key possession verified. Other INSTALL checks remain separate.";};
 },"Registration not confirmed. Check registry before retry."));
 reset.addEventListener("click",()=>{if(!working)clear("Local state cleared. Server reservations remain.");});
 new MutationObserver(()=>{if(hub.hidden)clear("");else sync();}).observe(hub,{attributes:true,attributeFilter:["hidden"]});
 sync();
})();
