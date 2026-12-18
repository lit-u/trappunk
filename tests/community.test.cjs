"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const C=require("../lib/community.cjs"),D=require("../assets/community-demo.js");
const env={VERCEL_ENV:"preview",DATABASE_URL:"placeholder",TF_COMMUNITY_ENABLED:"1",TF_RESULT_RECEIPTS_ENABLED:"1",TF_TRAINING_ENABLED:"1"};
const root="a".repeat(64),uuid="11111111-2222-3333-4444-555555555555";
test("community feature closed in production, without DB or explicit preview flags",()=>{
 assert(C.enabled(env));assert(!C.enabled({...env,VERCEL_ENV:"production"}));assert(!C.enabled({...env,TF_COMMUNITY_ENABLED:"0"}));assert(!C.enabled({...env,DATABASE_URL:""}));
});
test("all seven age groups and missing age enforced centrally; PM separate feature flag",()=>{
 for(const g of [null,"2+","5+","garbage"])assert.deepEqual(C.rights(g,{pm:true}),{support:true,teamChat:false,eventInvites:false,pm:false});
 assert.deepEqual(C.rights("10+",{pm:true}),{support:true,teamChat:true,eventInvites:false,pm:false});
 assert.deepEqual(C.rights("15+",{pm:true}),{support:true,teamChat:true,eventInvites:true,pm:false});
 for(const g of ["18+","22+","60+"]){assert(C.rights(g,{pm:true}).pm);assert(!C.rights(g).pm);}
 assert.deepEqual(C.rights("60+",{pm:true,suspended:true}),{support:true,teamChat:false,eventInvites:true,pm:false});
});
test("strict request, credential and bounded plain text; reject direct contact patterns",()=>{
 assert.throws(()=>C.validate({action:"load",recoveryToken:"TF-100000"}),/profile_required/);
 assert.throws(()=>C.validate({action:"broadcast",recoveryToken:root}),/invalid_request/);
 assert.equal(C.participantId("TF-100001"),100001);assert.throws(()=>C.participantId("100001"),/invalid/);
 assert.equal(C.cleanText("  Labas!  "), "Labas!");
 for(const text of ["x".repeat(1001),"\0"])assert.throws(()=>C.cleanText(text),/invalid/);
 for(const text of ["https://a.lt","www.a.lt","me@abc.lt","8 600 12345","Telegram"])assert.throws(()=>C.cleanText(text,1000,{peer:true}),/contact_details/);
});
function mockActor(group,id=100002,extra={}){
 let calls=[];return {calls,db:{query:async(sql,args)=>{
  calls.push({sql,args});if(sql.includes("pg_advisory_xact_lock"))return {rows:[{}]};
  if(sql.includes("WHERE p.recovery_hash=$1")||sql.includes("WHERE p.id=tf_runtime_scope"))return{rows:[{id,age_group:group,created_at:new Date(0),opted:false,suspended:false,...extra}]};
  if(sql.includes("WHERE id=$1")&&sql.includes("tf_community.teams"))return {rows:[{id:uuid,size:2,state:"active"}]};
  if(sql.includes("SELECT state FROM tf_community.members"))return{rows:[]};
  throw Error("unexpected SQL: "+sql);
 }}};
}
test("backend denies requests before write: spoofed admin, child chat, underage PM, outsider team",async()=>{
 const a=mockActor("10+");await assert.rejects(C.execute(a.db,{action:"send",kind:"broadcast",text:"no",admin:true,recoveryToken:root},{...env,TF_COMMUNITY_ADMIN_ID:"100001"}),/forbidden/);
 const b=mockActor("5+");await assert.rejects(C.execute(b.db,{action:"send",kind:"team",teamId:uuid,text:"no",recoveryToken:root},env),/forbidden/);
 const c=mockActor("15+");await assert.rejects(C.execute(c.db,{action:"send",kind:"pm",participantId:100003,text:"no",recoveryToken:root},{...env,TF_COMMUNITY_PM_ENABLED:"1"}),/forbidden/);
 const d=mockActor("22+");await assert.rejects(C.execute(d.db,{action:"send",kind:"team",teamId:uuid,text:"no",recoveryToken:root},env),/forbidden/);
 for(const v of [a,b,c,d])assert(!v.calls.some(x=>/^(INSERT|UPDATE|DELETE)/.test(x.sql)));
});
test("linked browser cannot have admin privilege or authenticate when linked access disabled",async()=>{
 const token="s1_"+"b".repeat(64),a=mockActor("60+",100001);
 await assert.rejects(C.execute(a.db,{action:"createTeam",name:"No",size:2,recoveryToken:token},{...env,TF_COMMUNITY_ADMIN_ID:"100001"}),/profile_required/);
 const b=mockActor("60+",100001);await assert.rejects(C.execute(b.db,{action:"createTeam",name:"No",size:2,recoveryToken:token},{...env,TF_PROFILE_CONNECT_ENABLED:"1",TF_COMMUNITY_ADMIN_ID:"100001"}),/forbidden/);
});
test("no profile or forged token gets no community access",async()=>{
 const db={query:async sql=>({rows:sql.includes("pg_advisory")?[{}]:[]})};
 await assert.rejects(C.execute(db,{action:"load",recoveryToken:root},env),/profile_required/);
});
test("DEMO team consent: admin creates, invitations private, fixed roster, archive on departure",()=>{
 const d=D.create(),run=(id,action,extra={})=>d.run(id,{action,...extra});
 assert.throws(()=>run(100002,"createTeam",{name:"NEW",size:5}),/forbidden/);
 const team=run(100001,"createTeam",{name:"NEW",size:5}).teams.find(t=>t.name==="NEW");
 run(100001,"inviteTeam",{teamId:team.id,participantId:100002});
 assert(!run(100003,"load").teams.some(t=>t.id===team.id));
 run(100002,"respondTeam",{teamId:team.id,accept:true});
 for(const id of [100003,100004,100005,100006]){run(100001,"inviteTeam",{teamId:team.id,participantId:id});run(id,"respondTeam",{teamId:team.id,accept:true});}
 assert.equal(run(100002,"load").teams.find(t=>t.id===team.id).state,"active");
 assert.throws(()=>run(100001,"inviteTeam",{teamId:team.id,participantId:100001}),/team_full/);
 assert.throws(()=>run(100006,"send",{kind:"team",teamId:team.id,text:"hi"}),/forbidden/);
 run(100004,"send",{kind:"team",teamId:team.id,text:"Good luck"});
 assert(run(100002,"load").messages.some(m=>m.text==="Good luck"));
 assert(!run(100006,"load").messages.some(m=>m.text==="Good luck"));
 run(100002,"leaveTeam",{teamId:team.id});assert.equal(run(100004,"load").teams.find(t=>t.id===team.id).state,"archived");
 assert(!run(100004,"load").messages.some(m=>m.text==="Good luck"));
});
test("DEMO broadcast, direct admin support & event restrictions, unread and no cross-profile reads",()=>{
 const d=D.create(),run=(id,action,extra={})=>d.run(id,{action,...extra});
 assert.throws(()=>run(100004,"send",{kind:"broadcast",text:"forged"}),/forbidden/);
 run(100001,"send",{kind:"broadcast",text:"ALL"});
 for(const id of [100002,100003,100004,100005,100006])assert(run(id,"load").messages.some(m=>m.text==="ALL"&&!m.read));
 run(100006,"send",{kind:"support",text:"help"});
 const msg=run(100001,"load").messages.find(m=>m.text==="help");assert(msg);
 assert(!run(100003,"load").messages.some(m=>m.id===msg.id));assert.throws(()=>run(100003,"read",{messageIds:[msg.id]}),/forbidden/);
 run(100001,"send",{kind:"support",participantId:100006,text:"answer"});
 assert(run(100006,"load").messages.some(m=>m.text==="answer"));assert(!run(100002,"load").messages.some(m=>m.text==="answer"));
 assert.throws(()=>run(100001,"send",{kind:"event",participantId:100004,text:"event"}),/forbidden/);
 run(100001,"send",{kind:"event",participantId:100005,text:"event"});
 assert(run(100005,"load").messages.some(m=>m.text==="event"));
 const everyone=run(100006,"load").messages.find(m=>m.text==="ALL");run(100006,"read",{messageIds:[everyone.id]});assert(run(100006,"load").messages.find(m=>m.id===everyone.id).read);
});
test("DEMO adult PM requires both opt-in and contact acceptance, blocks & reports & suspension",()=>{
 const d=D.create(),run=(id,action,extra={})=>d.run(id,{action,...extra});
 assert.throws(()=>run(100005,"pmOptIn",{enabled:true}),/forbidden/);
 run(100002,"pmOptIn",{enabled:true});
 assert.throws(()=>run(100002,"requestContact",{participantId:100005}),/not_available/);
 run(100002,"requestContact",{participantId:100003});
 assert.throws(()=>run(100002,"send",{kind:"pm",participantId:100003,text:"hello"}),/forbidden/);
 run(100003,"respondContact",{participantId:100002,accept:true});run(100002,"send",{kind:"pm",participantId:100003,text:"hello"});
 assert(!run(100001,"load").messages.some(m=>m.text==="hello"));
 const m=run(100003,"load").messages.find(m=>m.text==="hello");run(100003,"report",{messageId:m.id,reason:"unsafe"});
 assert(run(100001,"load").reports.some(r=>r.text==="hello"));
 run(100003,"block",{participantId:100002});assert.throws(()=>run(100002,"send",{kind:"pm",participantId:100003,text:"again"}),/forbidden/);
 run(100001,"suspend",{participantId:100002});assert(!run(100002,"load").rights.teamChat);run(100002,"send",{kind:"support",text:"appeal"});
});
test("private UI uses textContent, explicit API POST, no public profile fetch or demo server writes",()=>{
 const s=fs.readFileSync(path.join(__dirname,"../assets/community-profile.js"),"utf8");
 assert.match(s,/ctx\.demo\)return fixture\.run/);assert.match(s,/!ctx\.publicView/);assert.match(s,/textContent/);assert(!/\.innerHTML\s*=/.test(s));assert(!/localStorage\./.test(s));
 const html=fs.readFileSync(path.join(__dirname,"../result.html"),"utf8");assert.match(html,/id="community-entry"[^>]+hidden/);assert.match(html,/id="community-count" hidden/);
});
test("community actions below all three tab panels; only unread envelope near Nick",()=>{
 const html=fs.readFileSync(path.join(__dirname,"../result.html"),"utf8");
 const s=fs.readFileSync(path.join(__dirname,"../assets/community-profile.js"),"utf8");
 const entry=html.indexOf('id="community-entry"'),panel=html.indexOf('id="community-panel"'),alert=html.indexOf('id="community-alert"');
 assert(alert>html.indexOf('id="profile-nick"')&&alert<html.indexOf('id="profile-tabs"'));
 for(const tab of ["profile","achievements","training"])assert(entry>html.indexOf('id="panel-'+tab+'"'));
 assert(panel>entry);assert(!html.includes('id="community-team-summary"'));assert.match(s,/alert\.hidden=!showEntry\|\|!n/);
 assert.match(s,/scrollIntoView\(\{block:"start",behavior:"auto"\}\)/);
 for(const id of ["community-alert","community-count","community-messages","community-teams","community-panel"])assert.equal(html.split('id="'+id+'"').length,2);
});
