"use strict";
(()=>{
 const $=id=>document.getElementById(id);
 let fixture=null,running=false;
 const token=v=>typeof v==="string"&&/^[a-f0-9]{64}$/.test(v);
 const valid=p=>p&&token(p.recoveryToken)&&Array.isArray(p.receipts)&&p.receipts.every(r=>Number.isInteger(r.attempt)&&Number.isInteger(r.score)&&r.score>=0&&r.score<=25&&typeof r.proof==="string"&&/^[A-Za-z0-9_-]{131}$/.test(r.proof));
 function validate(f){
  if(!f||f.format!=="trapfan-isolated-charts-qa-v1"||!valid(f.profileA)||!valid(f.profileB)||!token(f.unknownToken))throw Error("Invalid QA fixture");
  const a=f.profileA,b=f.profileB,suffix=/^qa-charts-a-([a-f0-9]{8})$/.exec(a.handle)?.[1];
  if(!suffix||b.handle!=="qa-charts-b-"+suffix||new Set([a.recoveryToken,b.recoveryToken,f.unknownToken]).size!==3||a.receipts.length!==9||b.receipts.length!==8||new Set([...a.receipts,...b.receipts].map(r=>r.attempt)).size!==17||a.receipts.some((r,i)=>r.score!==23-i)||b.receipts.some(r=>r.score!==20))throw Error("Invalid QA fixture");
  return f;
 }
 const line=s=>{$("log").textContent+=s+"\n";};
 function check(ok,label){if(!ok)throw Error(label);line("PASS "+label);}
 async function post(api,b){
  const res=await fetch("/api/"+api,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(b),cache:"no-store"});
  let data;try{data=await res.json();}catch{throw Error("Non-JSON response (Preview access or API error)");}
  return {code:res.status,data};
 }
 async function req(api,b){const r=await post(api,b);if(r.code!==200)throw Error(api+" "+b.action+" HTTP "+r.code+" "+String(r.data?.error||""));return r.data;}
 const profile=p=>req("result-receipt",{action:"profile",recoveryToken:p.recoveryToken});
 const status=p=>req("qr-charts",{action:"status",recoveryToken:p.recoveryToken});
 const consent=(p,enabled)=>req("qr-charts",{action:"consent",enabled,recoveryToken:p.recoveryToken});
 const rank=(p,ranking)=>req("qr-charts",{action:"ranking",h:1,c:2,ranking,recoveryToken:p.recoveryToken});
 const claim=(p,r)=>req("result-receipt",{action:"claim",token:r.proof,recoveryToken:p.recoveryToken});
 const find=(r,p)=>r.results.find(x=>x.handle===p.handle);
 $("file").onchange=async()=>{
  fixture=null;$("run").disabled=true;
  try{const file=$("file").files?.[0];if(!file||file.size>100000)throw Error("Invalid file");fixture=validate(JSON.parse(await file.text()));$("status").textContent="QA failas paruoštas."; $("run").disabled=false;}catch{$("status").textContent="Netinkamas QA failas.";}
 };
 $("run").onclick=async()=>{
  if(running||!fixture)return;running=true;$("run").disabled=true;$("file").disabled=true;$("log").textContent="";$("status").textContent="Vykdoma QA…";
  const {profileA:a,profileB:b,unknownToken}=fixture;
  let authenticated=false,success=false;
  try{
   const cap=await fetch("/api/qr-charts",{cache:"no-store"}).then(r=>r.json());
   const reg=await fetch("/api/participant-register",{cache:"no-store"}).then(r=>r.json());
   check(cap.enabled===true&&reg.enabled===false,"isolated CHARTS enabled; registration closed");
   const pa=(await profile(a)).profile,pb=(await profile(b)).profile;
   check(pa.settings?.handle===a.handle&&pb.settings?.handle===b.handle&&pa.id!==pb.id&&pa.name.startsWith("QA CHARTS A ")&&pb.name.startsWith("QA CHARTS B "),"two isolated synthetic identities");
   authenticated=true;
   check((await consent(a,false)).enabled===false&&(await consent(b,false)).enabled===false,"initial consent OFF");
   check((await status(a)).eligible===true&&(await status(b)).eligible===true,"adult public test profiles eligible");
   const unknown=await post("result-receipt",{action:"claim",recoveryToken:unknownToken,token:a.receipts[0].proof,nickname:"QA UNKNOWN",consent:true});
   check(unknown.code===404&&unknown.data.error==="profile_required","QR cannot create a new profile");
   const proof=a.receipts[0].proof,changed=proof.slice(0,90)+(proof[90]==="A"?"B":"A")+proof.slice(91);
   const tampered=await post("result-receipt",{action:"claim",recoveryToken:a.recoveryToken,token:changed});
   check(tampered.code===403&&tampered.data.error==="untrusted","modified signature rejected");
   for(const r of a.receipts.slice(0,8)){const x=await claim(a,r);if(x.verified!==true||x.result.score!==r.score)throw Error("signed A receipt");}
   check(true,"A: eight signed QR series saved");
   const replay=await claim(a,a.receipts[0]);check(replay.created===false,"duplicate scan idempotent");
   const cross=await post("result-receipt",{action:"claim",recoveryToken:b.recoveryToken,token:a.receipts[0].proof});
   check(cross.code===409&&cross.data.error==="already_claimed","cross-profile receipt rejected");
   check(!find(await rank(b,"current"),a),"A invisible before consent");
   check((await consent(a,true)).enabled===true,"A opt-in");
   const historical=find(await rank(b,"records"),a);
   check(historical?.score===156,"A RECORDS 156/200");
   const current=find(await rank(b,"current"),a);
   check(current?.score===(pa.history.length===9?148:156),"A CURRENT before ninth series");
   const ninth=await claim(a,a.receipts[8]);check(ninth.verified===true&&ninth.result.score===15,"A ninth signed QR saved");
   check(find(await rank(b,"current"),a)?.score===148&&find(await rank(b,"records"),a)?.score===156,"CURRENT refreshes to 148; RECORDS stays 156");
   for(const r of b.receipts){const x=await claim(b,r);if(x.verified!==true||x.result.score!==r.score)throw Error("signed B receipt");}
   check(true,"B: eight signed QR series saved");
   check(!find(await rank(a,"current"),b),"B invisible before consent");
   check((await consent(b,true)).enabled===true,"B opt-in");
   const both=await rank(a,"current"),ar=find(both,a),br=find(both,b);
   check(ar?.score===148&&br?.score===160&&br.rank<ar.rank,"both ranked; B ahead of A");
   check((await profile(a)).profile.history.length===9&&(await profile(b)).profile.history.length===8,"no duplicates; profile histories 9 and 8");
   check((await consent(a,false)).enabled===false&&!find(await rank(b,"current"),a),"A revoked; disappears from ranking");
   success=true;
  }catch(e){line("FAIL "+String(e.message).slice(0,180));}
  finally{
   if(authenticated){try{const x=await consent(a,false),y=await consent(b,false);check(!x.enabled&&!y.enabled,"both QA consents OFF after test");}catch{success=false;line("FAIL consent cleanup");}}
   $("status").textContent=success?"ALL PASS":"FAIL – žr. logą";running=false;$("file").disabled=false;$("run").disabled=false;
  }
 };
})();
