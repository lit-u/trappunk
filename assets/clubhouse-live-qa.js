"use strict";
(()=>{
 const $=id=>document.getElementById(id);let fixture=null,running=false;
 const token=v=>typeof v==="string"&&/^[a-f0-9]{64}$/.test(v);
 function validate(f){const a=f?.profileA,b=f?.profileB;if(f?.format!=="trapfan-isolated-charts-qa-v1"||a?.handle!=="qa-charts-a-524b0a33"||b?.handle!=="qa-charts-b-524b0a33"||!token(a.recoveryToken)||!token(b.recoveryToken)||a.recoveryToken===b.recoveryToken)throw Error("Invalid QA fixture");return {a,b};}
 const line=s=>{$("log").textContent+=s+"\n";},check=(ok,label)=>{if(!ok)throw Error(label);line("PASS "+label);};
 async function post(api,p,b){const r=await fetch("/api/"+api,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({...b,recoveryToken:p.recoveryToken}),cache:"no-store"});return {code:r.status,data:await r.json()};}
 async function req(api,p,b){const r=await post(api,p,b);if(r.code!==200)throw Error(api+" "+b.action+" HTTP "+r.code+" "+String(r.data?.error||""));return r.data;}
 const house=(p,action,b={})=>req("clubhouse",p,{action,...b});
 const life=(p,clubId,action,b={})=>req("clubhouse-life",p,{action,clubId,...b});
 $("file").onchange=async()=>{fixture=null;$("run").disabled=true;try{const file=$("file").files?.[0];if(!file||file.size>100000)throw Error("Invalid file");fixture=validate(JSON.parse(await file.text()));$("run").disabled=false;$("status").textContent="QA failas paruoštas.";}catch{$("status").textContent="Netinkamas QA failas.";}};
 $("run").onclick=async()=>{
  if(running||!fixture)return;running=true;$("file").disabled=true;$("run").disabled=true;$("log").textContent="";$("status").textContent="Vykdoma QA…";
  const {a,b}=fixture;let cid=null,tid=null,eid=null,hid=null,authenticated=false,success=false,joined=false;
  try{
   for(const api of ["clubhouse","clubhouse-life"]){const cap=await fetch("/api/"+api,{cache:"no-store"}).then(r=>r.json());check(cap.enabled===true,api+" isolated QA enabled");}
   const pa=(await req("result-receipt",a,{action:"profile"})).profile,pb=(await req("result-receipt",b,{action:"profile"})).profile;
   check(pa.settings?.handle===a.handle&&pb.settings?.handle===b.handle&&pa.id!==pb.id&&pa.name.startsWith("QA CHARTS A ")&&pb.name.startsWith("QA CHARTS B ")&&pa.history.length===9&&pb.history.length===8,"two synthetic identities; original QR histories unchanged");
   authenticated=true;const x=await house(a,"load"),y=await house(b,"load");
   check(x.canCreate===true&&y.canCreate===false,"only verified device owner can create");
   const style={name:"QA FUNNY HOUSE "+Date.now().toString(36).toUpperCase(),city:"PALANGA",country:"LT",emblem:"fox",theme:"violet"};
   check((await post("clubhouse",b,{action:"createClub",...style})).code===403,"unverified profile cannot create");
   const created=await house(a,"createClub",style),club=created.clubs.find(c=>c.name===style.name&&c.owner);check(!!club&&club.membership==="accepted"&&club.members.length===1&&!club.charts,"single-person private club created");cid=club.id;
   check((await post("clubhouse-life",b,{action:"load",clubId:cid})).code===403,"non-member cannot read club life");
   await house(a,"editClub",{clubId:cid,...style,emblem:"owl",theme:"forest"});
   const edit=await house(a,"load");check(edit.clubs.find(c=>c.id===cid)?.emblem==="owl","club avatar and theme saved");
   await house(a,"inviteClub",{clubId:cid,handle:b.handle});
   const pending=(await house(b,"load")).clubs.find(c=>c.id===cid);check(pending?.membership==="invited"&&pending.members.length===0,"invitation private until acceptance");
   check((await post("clubhouse-life",b,{action:"load",clubId:cid})).code===403,"pending invitation cannot read chat");
   await house(b,"respondClub",{clubId:cid,accept:true});joined=true;
   check((await house(a,"load")).clubs.find(c=>c.id===cid)?.members.length===2,"second member joined using own profile");
   check((await post("clubhouse",b,{action:"editClub",clubId:cid,...style})).code===403,"member cannot edit founder settings");
   const team=(await house(a,"createTeam",{clubId:cid,name:"QA ROCKETS",format:"x3",emblem:"rocket",theme:"ocean"})).clubs.find(c=>c.id===cid).teams.find(t=>t.name==="QA ROCKETS");tid=team.id;
   check(team.state==="draft"&&team.ready===0&&!team.charts,"x3 team created with 3 empty slots");
   await house(a,"inviteTeam",{teamId:tid,self:true});await house(a,"inviteTeam",{teamId:tid,handle:b.handle});
   await house(a,"respondTeam",{teamId:tid,accept:true});await house(b,"respondTeam",{teamId:tid,accept:true});
   const partial=(await house(a,"load")).clubs.find(c=>c.id===cid).teams.find(t=>t.id===tid);
   check(partial.ready===2&&partial.state==="draft","x3 2/3 remains draft; no partial ranking");
   check((await post("clubhouse-life",b,{action:"post",clubId:cid,kind:"announcement",text:"QA invalid"})).code===403,"only founder can announce");
   check((await post("clubhouse-life",b,{action:"post",clubId:cid,kind:"chat",text:"https://example.com"})).code===400,"external contact link rejected");
   await life(a,cid,"post",{kind:"announcement",text:"QA FUNNY family cup"});const chat=await life(b,cid,"post",{kind:"chat",text:"QA Ready to play!"});
   check(chat.posts.some(p=>p.kind==="announcement"&&p.text==="QA FUNNY family cup")&&chat.posts.some(p=>p.self&&p.text==="QA Ready to play!"),"announcement and member chat visible");
   const other=(await life(a,cid,"load")).posts.find(p=>p.text==="QA Ready to play!");
   check(other&&!other.self,"other member message visible");
   await life(a,cid,"report",{postId:other.id,reason:"other"});await life(a,cid,"report",{postId:other.id,reason:"other"});line("PASS test report idempotent");
   const date=new Date(Date.now()+7*86400000).toISOString().slice(0,10);
   check((await post("clubhouse-life",b,{action:"calendarAdd",clubId:cid,title:"QA forbidden",kind:"match",date,annual:false})).code===403,"member cannot create event");
   const event=(await life(a,cid,"calendarAdd",{title:"QA FUNNY CUP",kind:"match",date,annual:false})).events.find(e=>e.title==="QA FUNNY CUP");eid=event.id;
   check((await life(b,cid,"rsvp",{eventId:eid,occurrence:event.occurrence,response:"yes"})).events.find(e=>e.id===eid)?.response==="yes","event RSVP saved on member profile");
   check((await post("clubhouse-life",a,{action:"honor",clubId:cid,handle:b.handle,kind:"team_spirit",note:"QA good mood"})).code===404,"honor requires member consent");
   await life(b,cid,"prefs",{share:true,birthday:"02-28"});
   check((await life(a,cid,"load")).birthdays.some(x=>x.handle===b.handle),"opt-in birthday visible");
   const award=(await life(a,cid,"honor",{handle:b.handle,kind:"team_spirit",note:"QA good mood"})).honors.find(h=>h.handle===b.handle&&h.kind==="team_spirit");hid=award.id;
   check((await life(b,cid,"load")).honors.some(h=>h.id===hid),"local honor visible to member");
   await life(b,cid,"prefs",{share:false,birthday:""});
   const hidden=await life(a,cid,"load");check(!hidden.honors.some(h=>h.id===hid)&&!hidden.birthdays.some(x=>x.handle===b.handle),"withdrawal hides honors and birthday");
   success=true;
  }catch(e){line("FAIL "+String(e.message).slice(0,180));}
  finally{
   if(authenticated&&cid){try{
    if(hid)await life(a,cid,"honorRevoke",{honorId:hid});if(eid)await life(a,cid,"calendarCancel",{eventId:eid});if(tid)await house(a,"archiveTeam",{teamId:tid});
    await life(a,cid,"prefs",{share:false,birthday:""});if(joined)await life(b,cid,"prefs",{share:false,birthday:""});
    const clean=await life(a,cid,"load"),cl=(await house(a,"setClubCharts",{clubId:cid,enabled:false})).clubs.find(c=>c.id===cid);
    check(!clean.prefs.share&&!clean.events.some(e=>e.id===eid)&&!clean.honors.some(h=>h.id===hid)&&!cl.charts&&!cl.teams.some(t=>t.id===tid),"QA cleanup: private club, team archived, event canceled, sharing OFF");
   }catch(e){success=false;line("FAIL cleanup "+String(e.message).slice(0,120));}}
   $("status").textContent=success?"ALL PASS":"FAIL – žr. logą";running=false;$("file").disabled=false;$("run").disabled=false;
  }
 };
})();
