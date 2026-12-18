/* Fictional, in-memory only. Never requests a server or persists to storage. */
(function(root,factory){const api=factory();if(typeof module==="object"&&module.exports)module.exports=api;else root.TrapCommunityDemo=api;})(globalThis,function(){
"use strict";
function create(){
 const actors=[{id:100001,name:"ADMIN",group:"60+"},{id:100002,name:"DEMO ALPHA",group:"22+"},{id:100003,name:"DEMO WAVE",group:"18+"},{id:100004,name:"DEMO FOX",group:"10+"},{id:100005,name:"DEMO STAR",group:"15+"},{id:100006,name:"DEMO KID",group:"5+"}];
 const clubs=[{id:"demo-club",code:"1234567890abcdef",name:"DEMO PALANGA",label:"DEMO PALANGA",city:"PALANGA",country:"LT",state:"active",members:[{id:100002,state:"accepted"},{id:100003,state:"accepted"}]}];
 const teams=[{id:"demo-duo",name:"DEMO PALANGA",format:"x2",size:2,state:"active",members:[{id:100002,state:"accepted"},{id:100003,state:"accepted"}]},{id:"demo-trio",name:"DEMO BALTIC",format:"x3",size:3,state:"draft",members:[{id:100002,state:"invited"},{id:100004,state:"accepted"}]}];
 let seq=10;const opted=new Set([100003]),suspended=new Set(),contacts=[],blocks=[],reports=[],reads=new Set(),messages=[];
 const add=(kind,sender,recipient,teamId,text)=>messages.unshift({id:"demo-message-"+(++seq),kind,sender,recipient,teamId,text,createdAt:new Date().toISOString()});
 add("team",100003,null,"demo-duo","Good luck! See you at practice.");
 add("event",100001,100002,null,"DEMO · Palangos turnyras / Palanga tournament");
 add("broadcast",100001,null,null,"Sveiki atvykę į TRAPFAN! / Welcome to TRAPFAN!");
 const actor=id=>actors.find(p=>p.id===Number(String(id).replace(/^TF-/,"")));
 const policy=p=>{const n=parseInt(p.group)||0;return {support:true,teamChat:n>=10&&!suspended.has(p.id),eventInvites:n>=15,pm:n>=18&&!suspended.has(p.id)};};
 const blockPair=(a,b)=>blocks.some(x=>x[0]===a&&x[1]===b||x[1]===a&&x[0]===b);
 const relation=(a,b)=>contacts.find(x=>x.a===a&&x.b===b||x.a===b&&x.b===a);
 const eligible=(a,b)=>a&&b&&a.id!==b.id&&policy(a).pm&&policy(b).pm&&opted.has(a.id)&&opted.has(b.id)&&!blockPair(a.id,b.id);
 const fail=code=>{throw Error(code||"forbidden");};
 const official=p=>p.id===100001;
 const canSee=(p,m)=>{
  const a=official(p),r=policy(p);
  if(m.kind==="broadcast")return true;
  if(m.kind==="support")return a||m.recipient===p.id;
  if(m.kind==="event")return a||r.eventInvites&&m.recipient===p.id;
  if(m.kind==="team")return a||r.teamChat&&!blockPair(p.id,m.sender)&&teams.some(t=>t.id===m.teamId&&t.state==="active"&&t.members.some(x=>x.id===p.id&&x.state==="accepted"));
  const peer=m.sender===p.id?m.recipient:m.recipient===p.id?m.sender:null;
  return !!peer&&eligible(p,actor(peer))&&relation(p.id,peer)?.state==="accepted";
 };
 const load=p=>{
  const id=p.id,admin=official(p),rights=policy(p);
  const ownMessages=messages.filter(m=>canSee(p,m)).map(m=>({...m,senderName:m.sender===id?"self":m.sender===100001?"admin":actor(m.sender)?.name,read:m.sender===id||reads.has(id+"|"+m.id)}));
  return {id:"TF-"+id,admin,rights,pmOptIn:opted.has(id),unread:ownMessages.filter(m=>!m.read).length,messages:ownMessages,
   clubs:clubs.filter(c=>admin||c.members.some(m=>m.id===id&&m.state!=="declined")).map(c=>({...c,myState:c.members.find(m=>m.id===id)?.state,accepted:c.members.filter(m=>m.state==="accepted").length,members:c.members.map(m=>({...m,name:actor(m.id)?.name}))})),
   teams:teams.filter(t=>admin||t.members.some(x=>x.id===id&&x.state!=="declined")).map(t=>({...t,myState:t.members.find(x=>x.id===id)?.state,accepted:t.members.filter(x=>x.state==="accepted").length,invited:t.members.filter(x=>x.state==="invited").length,members:admin||t.state==="active"&&t.members.some(x=>x.id===id&&x.state==="accepted")?t.members.map(x=>({...x,name:actor(x.id)?.name})):[]})),
   contacts:rights.pm&&opted.has(id)?contacts.filter(c=>(c.a===id||c.b===id)&&c.state!=="declined").map(c=>({...c,id:c.a===id?c.b:c.a})).filter(c=>eligible(p,actor(c.id))).map(c=>({...c,name:actor(c.id).name,requestedBy:c.a})):[],
   blocks:blocks.filter(b=>b[0]===id).map(b=>({id:b[1]})),reports:admin?reports.filter(r=>r.state==="open"):[]};
 };
 function run(who,b){
  const p=actor(who);if(!p)fail();const id=p.id,a=official(p),r=policy(p),t=teams.find(t=>t.id===b.teamId),target=actor(b.participantId),my=t?.members.find(m=>m.id===id);
  const requireAdmin=()=>{if(!a)fail();};
  if(b.action==="createClub"){requireAdmin();if(!b.name?.trim())fail("invalid_request");const code=(++seq).toString(16).padStart(16,"0");clubs.push({id:"demo-club-"+seq,code,name:b.name.trim(),label:(b.label||b.name).toUpperCase(),city:b.city||"",country:b.country||"",state:"active",members:[]});}
  else if(b.action==="inviteClub"){requireAdmin();const c=clubs.find(c=>c.id===b.clubId);if(!c||!target||c.members.some(m=>m.id===target.id&&["invited","accepted"].includes(m.state)))fail("already_invited");const m=c.members.find(m=>m.id===target.id);if(m)m.state="invited";else c.members.push({id:target.id,state:"invited"});}
  else if(b.action==="respondClub"||b.action==="leaveClub"){const c=clubs.find(c=>c.id===b.clubId),m=c?.members.find(m=>m.id===id);if(!m||(b.action==="respondClub"?m.state!=="invited":m.state!=="accepted"))fail();m.state=b.action==="leaveClub"?"former":b.accept?"accepted":"declined";}
  else if(b.action==="createTeam"){requireAdmin();const format=b.format||"x"+b.size,size=({"x1+1":2,x2:2,x3:3,x5:5})[format];if(!size||!b.name?.trim())fail("invalid_request");if(teams.some(t=>t.format===format&&t.state!=="archived"&&t.name.toLowerCase()===b.name.trim().toLowerCase()))fail("team_exists");teams.push({id:"demo-team-"+(++seq),name:b.name.trim(),format,size,clubId:b.clubId||null,state:"draft",members:[]});}
  else if(b.action==="inviteTeam"){requireAdmin();if(!t||t.state!=="draft"||!target||t.members.filter(m=>["invited","accepted"].includes(m.state)).length>=t.size)fail("team_full");if(teams.some(x=>x.format===t.format&&x.members.some(m=>m.id===target.id&&m.state==="accepted")))fail("already_member");const m=t.members.find(x=>x.id===target.id);if(m&&m.state!=="declined")fail("already_invited");if(m)m.state="invited";else t.members.push({id:target.id,state:"invited"});}
  else if(b.action==="respondTeam"){if(!my||my.state!=="invited"||t.state!=="draft")fail();if(b.accept&&teams.some(x=>x.format===t.format&&x.members.some(m=>m.id===id&&m.state==="accepted")))fail("already_member");my.state=b.accept?"accepted":"declined";if(t.members.filter(m=>m.state==="accepted").length===t.size)t.state="active";}
  else if(b.action==="archiveTeam"||b.action==="leaveTeam"){if(b.action==="archiveTeam")requireAdmin();else if(my?.state!=="accepted")fail();if(!t)fail();t.state="archived";for(const m of t.members)if(m.state==="invited"||m.state==="accepted")m.state="former";}
  else if(b.action==="send"){if(!b.text?.trim()||b.text.length>1000)fail("invalid_request");let to=null,teamId=null;
   if(b.kind==="support"){if(a&&!target)fail("invalid_request");to=a?target.id:id;}
   else if(b.kind==="broadcast")requireAdmin();
   else if(b.kind==="event"){requireAdmin();if(!target||!policy(target).eventInvites)fail();to=target.id;}
   else if(b.kind==="team"){if(!t||t.state!=="active"||!a&&(!r.teamChat||my?.state!=="accepted"))fail();teamId=t.id;}
   else if(b.kind==="pm"){if(!eligible(p,target)||relation(id,target.id)?.state!=="accepted")fail();to=target.id;}else fail();
   add(b.kind,id,to,teamId,b.text.trim());
  }
  else if(b.action==="read"){for(const k of b.messageIds||[]){const m=messages.find(x=>x.id===k);if(!m||!canSee(p,m))fail();reads.add(id+"|"+k);}}
  else if(b.action==="pmOptIn"){if(b.enabled&&!r.pm)fail();if(b.enabled)opted.add(id);else {opted.delete(id);for(const c of contacts)if(c.a===id||c.b===id)c.state="declined";}}
  else if(b.action==="requestContact"){if(!eligible(p,target)||relation(id,target.id))fail("not_available");contacts.push({a:id,b:target.id,state:"pending"});}
  else if(b.action==="respondContact"){if(!eligible(p,target))fail();const c=relation(id,target.id);if(!c||c.state!=="pending"||c.a===id)fail();c.state=b.accept?"accepted":"declined";}
  else if(b.action==="block"){if(!target||target.id===id)fail();if(!blocks.some(x=>x[0]===id&&x[1]===target.id))blocks.push([id,target.id]);const c=relation(id,target.id);if(c)c.state="declined";}
  else if(b.action==="unblock"){const i=blocks.findIndex(x=>x[0]===id&&x[1]===target?.id);if(i>=0)blocks.splice(i,1);}
  else if(b.action==="report"){const m=messages.find(x=>x.id===b.messageId);if(!m||!canSee(p,m)||m.sender===id)fail();if(!reports.some(r=>r.messageId===m.id&&r.reporter===id))reports.push({id:"demo-report-"+(++seq),messageId:m.id,reporter:id,sender:m.sender,kind:m.kind,text:m.text,reason:b.reason,state:"open",createdAt:m.createdAt});}
  else if(b.action==="reviewReport"){requireAdmin();const x=reports.find(r=>r.id===b.reportId);if(x)x.state="reviewed";}
  else if(b.action==="suspend"||b.action==="unsuspend"){requireAdmin();if(!target||target.id===id)fail();if(b.action==="suspend")suspended.add(target.id);else suspended.delete(target.id);}
  else if(b.action!=="load")fail("invalid_request");
  return load(p);
 }
 return {actors,run};
}
return {create};
});
