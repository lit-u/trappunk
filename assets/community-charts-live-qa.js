"use strict";
(()=>{
 const $=id=>document.getElementById(id);let fixture=null,running=false;
 const token=v=>typeof v==="string"&&/^[a-f0-9]{64}$/.test(v);
 function validate(f){const a=f?.profileA,b=f?.profileB;if(f?.format!=="trapfan-isolated-charts-qa-v1"||a?.handle!=="qa-charts-a-524b0a33"||b?.handle!=="qa-charts-b-524b0a33"||!token(a.recoveryToken)||!token(b.recoveryToken)||a.recoveryToken===b.recoveryToken)throw Error("Invalid QA fixture");return {a,b};}
 const line=s=>{$("log").textContent+=s+"\n";};
 const check=(ok,label)=>{if(!ok)throw Error(label);line("PASS "+label);};
 async function post(api,p,b){const r=await fetch("/api/"+api,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({...b,recoveryToken:p.recoveryToken}),cache:"no-store"});return {code:r.status,data:await r.json()};}
 async function req(api,p,b){const r=await post(api,p,b);if(r.code!==200)throw Error(api+" "+b.action+" HTTP "+r.code+" "+String(r.data?.error||""));return r.data;}
 const list=p=>req("community-charts",p,{action:"list"}),global=(p,enabled)=>req("qr-charts",p,{action:"consent",enabled}),scope=(p,kind,id,enabled)=>req("community-charts",p,{action:"consent",scope:kind,id,enabled});
 const rank=(p,kind,id,ranking="current")=>req("community-charts",p,{action:"ranking",scope:kind,h:1,c:2,ranking,...(kind==="clubs"?{clubId:id}:{format:id})});
 const find=(r,id)=>r.results.find(x=>x.id===id);
 $("file").onchange=async()=>{fixture=null;$("run").disabled=true;try{const file=$("file").files?.[0];if(!file||file.size>100000)throw Error("Invalid file");fixture=validate(JSON.parse(await file.text()));$("run").disabled=false;$("status").textContent="QA failas paruoštas.";}catch{$("status").textContent="Netinkamas QA failas.";}};
 $("run").onclick=async()=>{
  if(running||!fixture)return;running=true;$("file").disabled=true;$("run").disabled=true;$("log").textContent="";$("status").textContent="Vykdoma QA…";
  const {a,b}=fixture;let authenticated=false,success=false;
  try{
   const cap=await fetch("/api/community-charts",{cache:"no-store"}).then(r=>r.json());check(cap.enabled===true,"isolated community CHARTS enabled");
   const pa=(await req("result-receipt",a,{action:"profile"})).profile,pb=(await req("result-receipt",b,{action:"profile"})).profile;
   check(pa.settings?.handle===a.handle&&pb.settings?.handle===b.handle&&pa.id!==pb.id&&pa.name.startsWith("QA CHARTS A ")&&pb.name.startsWith("QA CHARTS B ")&&pa.history.length===9&&pb.history.length===8,"two existing QA profiles; original signed receipts 9 + 8");
   authenticated=true;await global(a,false);await global(b,false);
   const ma=await list(a),mb=await list(b),club=ma.myClubs.find(x=>x.name==="QA CHARTS CLUB 524B"),team=ma.myTeams.find(x=>x.name==="QA X2 524B"&&x.format==="x2"),mix=ma.myTeams.find(x=>x.name==="QA MIX 524B"&&x.format==="x1+1");
   check(!!club&&!!team&&!!mix&&mb.myClubs.some(x=>x.id===club.id)&&mb.myTeams.some(x=>x.id===team.id)&&mb.myTeams.some(x=>x.id===mix.id),"same club and two independent team formats");
   check([...ma.myClubs,...ma.myTeams,...mb.myClubs,...mb.myTeams].every(x=>!x.enabled),"all member consents OFF initially");
   check((await post("community-charts",a,{action:"consent",scope:"clubs",id:club.id,enabled:true})).code===403,"global consent required");
   await global(a,true);await global(b,true);
   check((await post("community-charts",a,{action:"consent",scope:"teams",id:team.id,enabled:true})).code===403,"club member consent required before team");
   await scope(a,"clubs",club.id,true);
   const cr=await rank(b,"clubs",club.id);check(cr.results.length===1&&cr.results[0].handle===a.handle&&cr.results[0].score===148,"club shows A only: 148/200");
   await scope(a,"teams",team.id,true);
   check(!find(await rank(b,"teams","x2"),team.id),"partial team not ranked");
   await scope(b,"clubs",club.id,true);await scope(b,"teams",team.id,true);
   const x=await rank(a,"teams","x2"),y=await rank(a,"teams","x2","records");
   check(find(x,team.id)?.score===308&&find(y,team.id)?.score===316&&find(x,team.id)?.target===400,"x2 CURRENT 308/400; RECORDS 316/400");
   check(!find(await rank(a,"teams","x1+1"),mix.id),"x1+1 consent independent");
   await scope(a,"teams",mix.id,true);await scope(b,"teams",mix.id,true);
   check(find(await rank(a,"teams","x1+1"),mix.id)?.score===308&&find(await rank(a,"teams","x1+1","records"),mix.id)?.score===316,"x1+1 same totals, separate division");
   check(find(await rank(a,"teams","x2"),team.id)?.score===308,"x2 unaffected by mixed team");
   await scope(a,"clubs",club.id,false);
   const after=await list(a);check(!find(await rank(b,"teams","x2"),team.id)&&!find(await rank(b,"teams","x1+1"),mix.id)&&after.myTeams.every(x=>!x.enabled),"club withdrawal clears both team consents");
   await scope(a,"clubs",club.id,true);check(!find(await rank(b,"teams","x2"),team.id),"club re-consent cannot silently restore team consent");
   await scope(a,"teams",team.id,true);await global(a,false);const off=await list(a);
   check(off.myClubs.every(x=>!x.enabled)&&off.myTeams.every(x=>!x.enabled)&&!find(await rank(b,"teams","x2"),team.id),"global withdrawal clears all membership consents");
   success=true;
  }catch(e){line("FAIL "+String(e.message).slice(0,180));}
  finally{if(authenticated){try{await global(a,false);await global(b,false);const x=await list(a),y=await list(b);check([...x.myClubs,...x.myTeams,...y.myClubs,...y.myTeams].every(v=>!v.enabled),"all QA consents OFF after test");}catch{success=false;line("FAIL consent cleanup");}}
   $("status").textContent=success?"ALL PASS":"FAIL – žr. logą";running=false;$("file").disabled=false;$("run").disabled=false;}
 };
})();
