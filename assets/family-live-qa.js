"use strict";
(()=>{
 const $=id=>document.getElementById(id);let fixture=null,running=false;
 const token=v=>typeof v==="string"&&/^[a-f0-9]{64}$/.test(v);
 const proof=v=>typeof v==="string"&&/^[A-Za-z0-9_-]{131}$/.test(v);
 function validate(f){const a=f?.profileA,b=f?.profileB;if(f?.format!=="trapfan-isolated-family-qa-v1"||a?.handle!=="qa-charts-a-524b0a33"||b?.handle!=="qa-charts-b-524b0a33"||!token(a.recoveryToken)||!token(b.recoveryToken)||a.recoveryToken===b.recoveryToken||!Array.isArray(f.proofs)||f.proofs.length!==4||!f.proofs.every(proof)||!proof(f.forged))throw Error("Invalid fixture");return {a,b,proofs:f.proofs,forged:f.forged};}
 const line=s=>{$("log").textContent+=s+"\n";},check=(ok,label)=>{if(!ok)throw Error(label);line("PASS "+label);};
 async function post(api,p,b){const r=await fetch("/api/"+api,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({...b,recoveryToken:p.recoveryToken}),cache:"no-store"});return {code:r.status,data:await r.json()};}
 async function req(api,p,b){const r=await post(api,p,b);if(r.code!==200)throw Error(api+" "+b.action+" HTTP "+r.code+" "+String(r.data?.error||""));return r.data;}
 const family=(p,action,b={})=>req("family",p,{action,...b});
 $("file").onchange=async()=>{fixture=null;$("run").disabled=true;try{const file=$("file").files?.[0];if(!file||file.size>100000)throw Error("Invalid file");fixture=validate(JSON.parse(await file.text()));$("run").disabled=false;$("status").textContent="QA failas paruoštas.";}catch{$("status").textContent="Netinkamas QA failas.";}};
 $("run").onclick=async()=>{
  if(running||!fixture)return;running=true;$("file").disabled=true;$("run").disabled=true;$("log").textContent="";$("status").textContent="Vykdoma QA…";
  const {a,b,proofs,forged}=fixture,created=[];let success=false;
  try{
   const cap=await fetch("/api/family",{cache:"no-store"}).then(r=>r.json()),sun=await fetch("/api/suns",{cache:"no-store"}).then(r=>r.json());check(cap.enabled===true&&sun.enabled===false,"isolated FAMILY enabled; general SUNS closed");
   const pa=(await req("result-receipt",a,{action:"profile"})).profile,pb=(await req("result-receipt",b,{action:"profile"})).profile;
   check(pa.settings?.handle===a.handle&&pb.settings?.handle===b.handle&&pa.id!==pb.id&&pa.name.startsWith("QA CHARTS A ")&&pb.name.startsWith("QA CHARTS B ")&&pa.history.length===9&&pb.history.length===8,"two synthetic guardians; original QR histories 9 + 8");
   const id=Date.now().toString(36).toUpperCase();
   async function create(p,alias,ageGroup,avatar){const r=await family(p,"create",{alias,ageGroup,avatar,guardianConsent:true}),m=r.members.find(x=>x.alias===alias);if(!m)throw Error("created member missing");created.push({p,id:m.id});return m;}
   const m=await create(a,"QA ROBOT "+id,"10+","robot"),n=await create(a,"QA FOX "+id,"5+","fox"),k=await create(b,"QA STAR "+id,"15+","star");
   check(m.id!==n.id&&m.id!==k.id&&m.sunsTest?.balance===0&&n.sunsTest?.balance===0&&k.sunsTest?.balance===0,"three private synthetic family members; initial balance 0");
   check(!Object.hasOwn(m,"participant_id")&&!Object.hasOwn(m,"recoveryToken")&&!Object.hasOwn(m,"handle"),"no dependent credential, registry ID or public handle exposed");
   check(!(await family(a,"load")).members.some(x=>x.id===k.id)&&!(await family(b,"load")).members.some(x=>x.id===m.id),"each guardian sees only own family");
   check((await post("family",a,{action:"edit",memberId:k.id,alias:"QA WRONG",avatar:"fox"})).code===404,"other guardian cannot edit");
   check((await post("family",b,{action:"claim",memberId:m.id,token:proofs[0]})).code===404,"other guardian cannot claim for foreign member");
   check((await post("family",a,{action:"claim",memberId:m.id,token:forged})).code===403,"forged proof rejected");
   const x=await family(a,"claim",{memberId:m.id,token:proofs[0]}),one=x.members.find(v=>v.id===m.id),two=x.members.find(v=>v.id===n.id);
   check(x.saved.created&&x.saved.result.score===25&&one.series===1&&one.sunsTest?.balance===11&&two.series===0&&two.sunsTest?.balance===0,"PRO 25/25 -> selected member only, +10 sport +1 QR =11");
   const dup=await family(a,"claim",{memberId:m.id,token:proofs[0]});
   check(!dup.saved.created&&dup.members.find(v=>v.id===m.id).sunsTest?.balance===11,"duplicate same member idempotent");
   check((await post("family",a,{action:"claim",memberId:n.id,token:proofs[0]})).code===409,"same signed QR cannot move to sibling");
   check((await post("result-receipt",a,{action:"claim",token:proofs[0]})).code===409,"same QR cannot move to guardian profile");
   const y=await family(a,"claim",{memberId:n.id,token:proofs[1]});
   check(y.members.find(v=>v.id===n.id).sunsTest?.balance===5&&y.members.find(v=>v.id===m.id).sunsTest?.balance===11,"FAN C1 25/25 -> sibling +4 +1 =5");
   const z=await family(a,"claim",{memberId:m.id,token:proofs[2]});
   check(z.members.find(v=>v.id===m.id).series===2&&z.members.find(v=>v.id===m.id).sunsTest?.balance===17,"MASTER 24/25 -> first member +5 +1 =17");
   const parentA=(await req("result-receipt",a,{action:"profile"})).profile,parentB=(await req("result-receipt",b,{action:"profile"})).profile;
   check(parentA.history.length===9&&parentB.history.length===8,"both guardian histories unchanged");
   await family(a,"archive",{memberId:n.id});
   check((await post("family",a,{action:"claim",memberId:n.id,token:proofs[3]})).code===404,"archived member cannot receive new QR");
   created.splice(created.findIndex(v=>v.id===n.id),1);
   success=true;
  }catch(e){line("FAIL "+String(e.message).slice(0,180));}
  finally{for(const m of created){try{await family(m.p,"archive",{memberId:m.id});}catch{success=false;line("FAIL archive cleanup");}}
   if(success){try{const x=await family(a,"load"),y=await family(b,"load");check(x.members.every(m=>!m.alias.startsWith("QA ROBOT ")&&!m.alias.startsWith("QA FOX "))&&y.members.every(m=>!m.alias.startsWith("QA STAR ")),"QA cleanup: test profiles archived; no active test members");}catch{success=false;line("FAIL final cleanup check");}}
   $("status").textContent=success?"ALL PASS":"FAIL – žr. logą";running=false;$("file").disabled=false;$("run").disabled=false;}
 };
})();
