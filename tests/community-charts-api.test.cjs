"use strict";
const {test}=require("node:test"),assert=require("node:assert/strict");
const {handler,enabled}=require("../api/community-charts.js");
const {hashToken}=require("../lib/participant-registration.cjs");
const env={VERCEL_ENV:"preview",TF_QR_CHARTS_ENABLED:"1",TF_QR_CHARTS_ISOLATED_DB:"1",TF_RESULT_RECEIPTS_ENABLED:"1",TF_COMMUNITY_CHARTS_ENABLED:"1",DATABASE_URL:"postgresql://tf_training_preview_app:dummy@ep-gentle-sky-bc322g4p.c-16.us-east-1.aws.neon.tech/neondb"};
const a="ab".repeat(32),b="cd".repeat(32),C="00000000-0000-4000-8000-000000000001",T="00000000-0000-4000-8000-000000000002";
const headers={host:"preview.example",origin:"https://preview.example","content-type":"application/json"};
function harness(e=env){
 const players=[1,2].map((id,i)=>({id,participant_id:id,age:30,age_group:"22+",gender:i?"female":"male",is_public:true,charts_public:true,handle:i?"qa-b":"qa-a",country_public:false,suspended:false}));
 const clubs=[{id:C,name:"QA CLUB",state:"active",charts_public:true}];
 const teams=[{id:T,name:"QA X2",size:2,format:"x2",club_id:C,state:"active",charts_public:true}];
 const clubMembers=players.map(p=>({club_id:C,participant_id:p.id,state:"accepted",charts_public:false}));
 const members=players.map(p=>({team_id:T,participant_id:p.id,state:"accepted",charts_public:false,category:null}));
 const ledger=players.flatMap(p=>Array.from({length:p.id===1?9:8},(_,i)=>({participant_id:p.id,h:1,c:2,school_id:null,ended_utc:String(1000+i),score:p.id===1?23-i:20,first_hits:p.id===1?21-i:18,second_hits:2})));
 let calls=[],connections=0;
 const api=handler(e,()=>({connect:async()=>{connections++;},end:async()=>{},query:async(sql,params=[])=>{
  calls.push([sql,params]);if(sql.startsWith("BEGIN")||["COMMIT","ROLLBACK"].includes(sql))return {rows:[]};
  if(sql.includes("FROM public.tf_participants m LEFT JOIN"))return {rows:players.filter(p=>params[0]===hashToken(p.id===1?a:b))};
  if(sql.startsWith("UPDATE tf_community.")){
   const club=sql.startsWith("UPDATE tf_community.club_members"),list=club?clubMembers:members,scope=club?clubs[0]:teams[0],key=club?"club_id":"team_id",m=list.find(x=>x[key]===params[0]&&x.participant_id===params[1]);
   if(!m||m.state!=="accepted"||params[2]&&(!scope.charts_public||!club&&!clubMembers.some(x=>x.participant_id===m.participant_id&&x.charts_public)))return {rows:[]};
   m.charts_public=params[2];if(club&&!params[2])members.filter(x=>x.participant_id===m.participant_id).forEach(x=>x.charts_public=false);
   return {rows:[{charts_public:m.charts_public}]};
  }
  if(sql.includes("SELECT c.id,c.name,m.charts_public"))return {rows:clubMembers.filter(x=>x.participant_id===params[0]).map(x=>({id:C,name:clubs[0].name,enabled:x.charts_public,available:true}))};
  if(sql.includes("SELECT t.id,t.name,t.format,m.charts_public"))return {rows:members.filter(x=>x.participant_id===params[0]).map(x=>({id:T,name:teams[0].name,format:"x2",enabled:x.charts_public,available:clubMembers.some(m=>m.participant_id===x.participant_id&&m.charts_public)}))};
  if(sql.startsWith("SELECT id,name FROM tf_community.clubs"))return {rows:clubs.map(({id,name})=>({id,name}))};
  if(sql.startsWith("SELECT id,name,state,charts_public"))return {rows:clubs};
  if(sql.startsWith("SELECT id,name,size,format"))return {rows:teams.filter(t=>t.format===params[0])};
  if(sql.startsWith("SELECT club_id,participant_id"))return {rows:clubMembers};
  if(sql.startsWith("SELECT team_id,participant_id"))return {rows:params[0]==="x2"?members:[]};
  if(sql.startsWith("SELECT m.id AS participant_id"))return {rows:players.filter(p=>params[0].includes(p.id)&&p.charts_public)};
  if(sql.startsWith("SELECT participant_id,h,c,school_id"))return {rows:ledger.filter(p=>params[2].includes(p.participant_id)&&p.h===params[0]&&p.c===params[1])};
  throw Error("unexpected query");
 }}));
 async function request(body,method="POST",h=headers){
  const res={code:0,body:null,headers:{},setHeader(k,v){this.headers[k]=v;},status(n){this.code=n;return this;},json(v){this.body=v;return this;}};
  await api({method,headers:h,body},res);return res;
 }
 return {request,players,calls,connections:()=>connections};
}
test("community feature closed unless exact isolated Preview plus separate flag",async()=>{
 assert.equal(enabled(env),true);
 for(const patch of [{TF_COMMUNITY_CHARTS_ENABLED:"0"},{VERCEL_ENV:"production"},{DATABASE_URL:env.DATABASE_URL.replace("ep-gentle-sky","ep-production")}])assert.equal(enabled({...env,...patch}),false);
 const x=harness({...env,TF_COMMUNITY_CHARTS_ENABLED:"0"});assert.equal((await x.request(null,"GET")).body.enabled,false);assert.equal((await x.request({action:"list",recoveryToken:a})).code,503);assert.equal(x.connections(),0);
});
test("same-origin auth adult reader and transaction snapshot",async()=>{
 const x=harness(),send=(token)=>x.request({action:"list",recoveryToken:token});
 assert.equal((await x.request({action:"list",recoveryToken:a},"POST",{...headers,origin:"https://evil.example"})).code,403);
 assert.equal((await send("bad")).code,403);assert.equal((await send("ef".repeat(32))).code,403);
 let r=await send(a);assert.equal(r.code,200);assert.equal(r.body.myClubs[0].id,C);assert.equal(r.body.myTeams[0].available,false);
 assert.equal(r.headers["Cache-Control"],"private, no-store");assert.ok(x.calls.some(([s])=>s==="BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY"));
 x.players[0].age=15;assert.equal((await send(a)).code,403);
});
test("two identities and independent scoped consent, rankings, withdrawal",async()=>{
 const x=harness(),send=(token,action,extra={})=>x.request({action,recoveryToken:token,...extra});
 const consent=(token,scope,id,enabled)=>send(token,"consent",{scope,id,enabled,participantId:2});
 const rank=(scope,ranking="current")=>send(b,"ranking",{scope,h:1,c:2,ranking,...(scope==="clubs"?{clubId:C}:{format:"x2"})});
 assert.equal((await consent(a,"teams",T,true)).code,403);
 assert.equal((await consent(a,"clubs",C,true)).body.enabled,true);
 assert.equal((await send(b,"list")).body.myClubs[0].enabled,false);
 assert.equal((await rank("clubs")).body.results[0].handle,"qa-a");
 assert.equal((await consent(a,"teams",T,true)).body.enabled,true);
 assert.deepEqual((await rank("teams")).body.results,[]);
 await consent(b,"clubs",C,true);await consent(b,"teams",T,true);
 assert.equal((await rank("teams")).body.results[0].score,308);
 assert.equal((await rank("teams","records")).body.results[0].score,316);
 assert.equal(Object.hasOwn((await rank("teams")).body.results[0],"members"),false);
 await consent(a,"clubs",C,false);assert.deepEqual((await rank("teams")).body.results,[]);
 assert.equal((await send(a,"list")).body.myTeams[0].enabled,false);
 assert.equal((await consent(a,"clubs","bad",true)).code,400);
 assert.ok(x.calls.some(([s,p])=>s.startsWith("UPDATE tf_community.club_members")&&p[1]===1));
});
