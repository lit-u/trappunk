"use strict";
const {test}=require("node:test"),assert=require("node:assert/strict");
const {execute,clubInput,handle}=require("../lib/clubhouse.cjs");
const {enabled,handler}=require("../api/clubhouse.js");
const {hashToken}=require("../lib/participant-registration.cjs");
const env={VERCEL_ENV:"preview",TF_QR_CHARTS_ENABLED:"1",TF_QR_CHARTS_ISOLATED_DB:"1",TF_RESULT_RECEIPTS_ENABLED:"1",TF_COMMUNITY_CHARTS_ENABLED:"1",TF_CLUBHOUSE_ENABLED:"1",TF_CLUBHOUSE_QA_ONLY:"1",TF_CLUBHOUSE_QA_IDS:"1,2",DATABASE_URL:"postgresql://tf_training_preview_app:dummy@ep-gentle-sky-bc322g4p.c-16.us-east-1.aws.neon.tech/neondb"};
const A="ab".repeat(32),B="cd".repeat(32),C="00000000-0000-4000-8000-000000000001",T="00000000-0000-4000-8000-000000000002";
const headers={host:"preview.example",origin:"https://preview.example","content-type":"application/json"};
function fixture(){
 const p=[{id:1,age:30,age_group:"22+",gender:"male",handle:"qa-dad",avatar:"grandpa",suspended:false},{id:2,age:30,age_group:"22+",gender:"female",handle:"qa-mate",avatar:"robot",suspended:false}];let club=null,team=null,members=[],roster=[],verified=true,block=false,calls=[];
 const db={connect:async()=>{},end:async()=>{},query:async(sql,v=[])=>{
  calls.push([sql,v]);const row=x=>({rows:x==null?[]:[x]}),rows=x=>({rows:x});
  if(/^(BEGIN|COMMIT|ROLLBACK|SELECT pg_advisory)/.test(sql))return rows([]);
  if(sql.includes("FROM public.tf_participants m LEFT JOIN"))return row(p.find(x=>hashToken(x.id===1?A:B)===v[0]));
  if(sql.includes("SELECT tf_community.has_verified_device"))return row({ok:verified&&v[0]===1});
  if(sql.startsWith("SELECT id,name,founder_id,state"))return row(club?.id===v[0]?club:null);
  if(sql.startsWith("SELECT id,club_id,format,size,state"))return row(team?.id===v[0]?team:null);
  if(sql.startsWith("SELECT state FROM tf_community.club_members"))return row(members.find(x=>x.club_id===v[0]&&x.participant_id===v[1]));
  if(sql.startsWith("SELECT state FROM tf_community.members"))return row(roster.find(x=>x.team_id===v[0]&&x.participant_id===v[1]));
  if(sql.startsWith("SELECT 1 FROM tf_community.blocks"))return row(block?{ok:1}:null);
  if(sql.includes("FROM public.tf_participants m JOIN public.tf_profile_preferences"))return row(p.find(x=>x.handle===v[0]));
  if(sql.startsWith("SELECT id,gender")||sql.startsWith("SELECT gender FROM"))return row(p.find(x=>x.id===v[0]));
  if(sql.startsWith("SELECT count(*) AS n FROM tf_community.clubs"))return row({n:club?1:0});
  if(sql.startsWith("SELECT count(*) AS n FROM tf_community.club_members"))return row({n:members.filter(x=>["accepted","invited"].includes(x.state)).length});
  if(sql.startsWith("SELECT count(*) AS n FROM tf_community.teams"))return row({n:team?1:0});
  if(sql.startsWith("SELECT count(*) AS n FROM tf_community.members"))return row({n:roster.filter(x=>sql.includes("IN ('accepted','invited')")?["accepted","invited"].includes(x.state):x.state==="accepted").length});
  if(sql.startsWith("SELECT 1 FROM tf_community.members WHERE participant_id"))return row(roster.find(x=>x.participant_id===v[0]&&x.format===v[1]&&x.state==="accepted"));
  if(sql.startsWith("SELECT 1 FROM tf_community.members WHERE team_id"))return row(roster.find(x=>x.team_id===v[0]&&x.category===v[1]&&x.state==="accepted"));
  if(sql.startsWith("INSERT INTO tf_community.clubs")){club={id:C,name:v[0],label:v[1],city:v[2],country:v[3],emblem:v[4],theme:v[5],founder_id:v[6],state:"active",charts:false};return row({id:C});}
  if(sql.startsWith("INSERT INTO tf_community.club_members")){members.push({club_id:v[0],participant_id:v[1],state:sql.includes("'accepted'")?"accepted":"invited"});return rows([]);}
  if(sql.startsWith("UPDATE tf_community.club_members")){members.find(x=>x.club_id===v[0]&&x.participant_id===v[1]).state=v[2];return rows([]);}
  if(sql.startsWith("INSERT INTO tf_community.teams")){team={id:T,club_id:v[0],name:v[1],size:v[2],format:v[3],emblem:v[4],theme:v[5],state:"draft",charts:false};return rows([]);}
  if(sql.startsWith("INSERT INTO tf_community.members")){roster.push({team_id:v[0],size:v[1],format:v[2],participant_id:v[3],state:"invited"});return rows([]);}
  if(sql.startsWith("UPDATE tf_community.members SET state=$3")){Object.assign(roster.find(x=>x.team_id===v[0]&&x.participant_id===v[1]),{state:v[2],category:v[3]});return rows([]);}
  if(sql.startsWith("UPDATE tf_community.teams SET state='active'")){team.state="active";return rows([]);}
  if(sql.startsWith("UPDATE tf_community.clubs SET charts_public")){club.charts=v[1];return rows([]);}
  if(sql.startsWith("UPDATE tf_community.teams SET charts_public")){team.charts=v[1];return rows([]);}
  if(sql.startsWith("SELECT c.id,c.name,c.city"))return rows(members.filter(x=>x.participant_id===v[0]&&["accepted","invited"].includes(x.state)).map(x=>({id:C,name:club.name,owner:club.founder_id===v[0],membership:x.state,charts:club.charts,emblem:club.emblem,theme:club.theme})));
  if(sql.startsWith("SELECT m.participant_id=$2"))return rows(members.filter(x=>x.state==="accepted"||v[2]&&x.state==="invited").map(x=>({self:x.participant_id===v[1],state:x.state,handle:p.find(y=>y.id===x.participant_id).handle,avatar:p.find(y=>y.id===x.participant_id).avatar})));
  if(sql.startsWith("SELECT t.id,t.name,t.format"))return rows(team?[{id:T,name:team.name,format:team.format,ready:roster.filter(x=>x.state==="accepted").length,state:team.state,membership:roster.find(x=>x.participant_id===v[1])?.state,charts:team.charts}]:[]);
  throw Error("unhandled "+sql.slice(0,100));
 }};
 return {db,p,calls,verified:v=>verified=v,block:v=>block=v,get:()=>({club,team,members,roster})};
}
const style={name:"Šeimos sakalai",city:"Šventoji",country:"LT",emblem:"fox",theme:"violet"};
test("safe club identity and independent Preview flag",()=>{assert.equal(clubInput(style)[1],"SEIMOS SAKALAI");assert.throws(()=>clubInput({...style,theme:"evil"}),/invalid_request/);assert.throws(()=>handle("name@example.com"),/invalid_request/);assert.equal(enabled(env),true);assert.equal(enabled({...env,VERCEL_ENV:"production"}),false);assert.equal(enabled({...env,TF_CLUBHOUSE_ENABLED:"0"}),false);});
test("founder verified device, adult primary profile, member accepts own invitation",async()=>{
 const x=fixture(),run=(token,action,rest={})=>execute(x.db,{recoveryToken:token,action,...rest},env);
 await assert.rejects(run(B,"createClub",style),/verified_device_required/);
 await assert.rejects(run("s1_"+A,"load"),/primary_required/);
 x.p[0].age=15;await assert.rejects(run(A,"createClub",style),/forbidden/);x.p[0].age=30;
 let r=await run(A,"createClub",style);assert.equal(r.clubs[0].owner,true);assert.equal(r.clubs[0].charts,false);
 await assert.rejects(run(B,"inviteClub",{clubId:C,handle:"qa-dad"}),/forbidden/);
 x.block(true);await assert.rejects(run(A,"inviteClub",{clubId:C,handle:"qa-mate"}),/not_available/);x.block(false);
 await run(A,"inviteClub",{clubId:C,handle:"qa-mate"});
 r=await run(B,"load");assert.equal(r.clubs[0].membership,"invited");assert.deepEqual(r.clubs[0].members,[]);
 await run(B,"respondClub",{clubId:C,accept:true});
 r=await run(A,"load");assert.equal(r.clubs[0].members.length,2);assert.equal(Object.hasOwn(r.clubs[0].members[0],"participant_id"),false);
 await assert.rejects(run(B,"setClubCharts",{clubId:C,enabled:true}),/forbidden/);
 await run(A,"setClubCharts",{clubId:C,enabled:true});assert.equal(x.get().club.charts,true);
});
test("mixed team activation after two independent accepts, charts remain opt-in",async()=>{
 const x=fixture(),run=(token,action,rest={})=>execute(x.db,{recoveryToken:token,action,...rest},env);
 await run(A,"createClub",style);await run(A,"inviteClub",{clubId:C,handle:"qa-mate"});await run(B,"respondClub",{clubId:C,accept:true});
 await run(A,"createTeam",{clubId:C,name:"Sakalai Mix",format:"x1+1",emblem:"bolt",theme:"ocean"});
 await assert.rejects(run(A,"setTeamCharts",{teamId:T,enabled:true}),/not_available/);
 await run(A,"inviteTeam",{teamId:T,self:true});await run(A,"inviteTeam",{teamId:T,handle:"qa-mate"});
 await run(A,"respondTeam",{teamId:T,accept:true});assert.equal(x.get().team.state,"draft");
 x.p[1].gender="male";await assert.rejects(run(B,"respondTeam",{teamId:T,accept:true}),/mixed_category_conflict/);x.p[1].gender="female";
 const r=await run(B,"respondTeam",{teamId:T,accept:true});assert.equal(r.clubs[0].teams[0].state,"active");assert.equal(x.get().team.charts,false);
 await assert.rejects(run(B,"setTeamCharts",{teamId:T,enabled:true}),/forbidden/);
 await run(A,"setTeamCharts",{teamId:T,enabled:true});assert.equal(x.get().team.charts,true);
});
test("HTTP gate rejects cross-origin and closed before DB connection",async()=>{
 const x=fixture();let connections=0;
 const run=async(e,h)=>{const api=handler(e,()=>{connections++;return x.db;});const res={setHeader(){},status(n){this.code=n;return this;},json(v){this.body=v;return this;}};await api({method:"POST",headers:h,body:{action:"load",recoveryToken:A}},res);return res;};
 assert.equal((await run({...env,TF_CLUBHOUSE_ENABLED:"0"},headers)).code,503);assert.equal((await run(env,{...headers,origin:"https://other.example"})).code,403);assert.equal(connections,0);
 assert.equal((await run(env,headers)).code,200);
});
