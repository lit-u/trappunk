// Real HTTP + real restricted PostgreSQL role. Disposable CI DB only.
"use strict";
const http=require("node:http"),assert=require("node:assert/strict"),{Client}=require("pg");
const {hashToken}=require("../lib/participant-registration.cjs");
const owner="a".repeat(64),male="b".repeat(64),female="c".repeat(64),unknown="d".repeat(64),noGender="e".repeat(64);
const rootURL="postgresql://qa:local-test-only@127.0.0.1:5432/trapfan_qa";
async function main(){
 assert.equal(process.env.PGDATABASE,"trapfan_qa");
 const admin=new Client({connectionString:rootURL});await admin.connect();
 let server;
 try{
  await admin.query("INSERT INTO public.tf_participants(recovery_hash,name,city,age_group,owns_tfgun,consent_version,gender) VALUES($1,'QA FOUNDER','','22+',true,1,'male')",[hashToken(owner)]);
  await admin.query("INSERT INTO tf_community.owner_club_pilot(participant_id) SELECT id FROM public.tf_participants WHERE recovery_hash=$1",[hashToken(owner)]);
  await admin.query("INSERT INTO public.tf_profile_preferences(participant_id,handle) SELECT id,'qa-founder' FROM public.tf_participants WHERE recovery_hash=$1",[hashToken(owner)]);
  Object.assign(process.env,{VERCEL_ENV:"production",DATABASE_URL:"postgresql://tf_owner_pilot_app:local-role-only@127.0.0.1:5432/trapfan_qa",TF_OWNER_PILOT_ENABLED:"1",TF_OWNER_PILOT_RECOVERY_HASH:hashToken(owner),TF_OWNER_CLUB_ENABLED:"1",TF_OWNER_CLUBHOME_ENABLED:"1",TF_CLUB_ACCESS_ENABLED:"1",TF_CLUB_MEMBER_ADMIN_ENABLED:"1",TF_CLUB_MULTI_HOME_ENABLED:"1",TF_CLUB_MULTI_MEMBER_READY:"0",TF_CLUB_ONBOARDING_ENABLED:"1"});
  const dispatch=require("../api/suns.js"),profile=require("../api/result-receipt.js"),recover=require("../api/participant-register.js");
  server=http.createServer(async(req,res)=>{
   try{let raw="";for await(const chunk of req)raw+=chunk;req.body=raw?JSON.parse(raw):null;
    res.status=n=>{res.statusCode=n;return res;};res.json=d=>{res.setHeader("Content-Type","application/json");res.end(JSON.stringify(d));return res;};
    if(req.url==="/api/result-receipt")await profile(req,res);else if(req.url==="/api/participant-register")await recover(req,res);else await dispatch(req,res);
   }catch(e){res.statusCode=500;res.end("{}");}
  });await new Promise(r=>server.listen(0,"127.0.0.1",r));
  const origin="http://127.0.0.1:"+server.address().port;
  async function call(path,body,status=200,extra={}){const r=await fetch(origin+path,{method:body?"POST":"GET",headers:{"Content-Type":"application/json",Origin:"https://127.0.0.1:"+server.address().port,...extra},...(body?{body:JSON.stringify(body)}:{})});const d=await r.json();assert.equal(r.status,status,path+" "+(body?.action||"GET")+" "+JSON.stringify(d));assert.equal(r.headers.get("cache-control"),"private, no-store");return d;}
  const access=(recoveryToken,action,p={},status=200)=>call("/api/club-access",{recoveryToken,action,...p},status);
  const home=(recoveryToken,action,p={},status=200)=>call("/api/clubhome",{recoveryToken,action,...p},status);
  const member=(recoveryToken,action,p={},status=200)=>call("/api/club-membership",{recoveryToken,action,...p},status);
  await call("/api/owner-club",{action:"create",recoveryToken:owner,name:"QA Club",city:"",country:"",emblem:"clay",theme:"violet",adult:true});
  const clubId=(await home(owner,"load")).clubs[0].id;
  assert.equal((await access(owner,"load")).admissions,false);await access(owner,"issue",{},503);
  process.env.TF_CLUB_MULTI_MEMBER_READY="1";
  assert.equal((await access(owner,"load")).onboarding,true);
  async function register(token,nickname,ageGroup="22+"){const {invite}=await access(owner,"issue");const data={invite,nickname,ageGroup,consent:true};await access(token,"registerInvited",data);await access(token,"registerInvited",data);await access(unknown,"registerInvited",{...data,nickname:"QA REPLAY"},404);}
  const {invite:reserved}=await access(owner,"issue");await access(unknown,"registerInvited",{invite:reserved,nickname:"ADMIN",ageGroup:"22+",consent:true},409);
  await access(unknown,"registerInvited",{invite:reserved,nickname:"QA MINOR",ageGroup:"15+",consent:true},400);
  await register(male,"QA MALE");await register(female,"QA FEMALE");await register(noGender,"QA UNSPECIFIED");
  const {rows}=await admin.query("SELECT name,id FROM public.tf_participants");assert.equal(rows.length,4);assert.equal((await admin.query("SELECT count(*)::int AS n FROM public.tf_profile_handle_registry WHERE handle IN ('qa-male','qa-female','qa-unspecified')")).rows[0].n,3);
  const me=await call("/api/result-receipt",{action:"profile",recoveryToken:male});assert.equal(me.profile.clubMemberPilot,true);assert.equal(me.profile.settings.isPublic,false);
  await call("/api/result-receipt",{action:"profile",recoveryToken:unknown},403);await call("/api/result-receipt",{action:"publicProfile",handle:"qa-male"},404);
  await call("/api/participant-register",{action:"recover",token:male});await call("/api/participant-register",{action:"recover",token:unknown},403);
  await call("/api/result-receipt",{action:"updateProfile",recoveryToken:male,isPublic:true},403);
  await admin.query("UPDATE public.tf_participants SET gender=CASE name WHEN 'QA MALE' THEN 'male' WHEN 'QA FEMALE' THEN 'female' END WHERE name IN ('QA MALE','QA FEMALE')");
  let c=await home(owner,"createTeam",{clubId,name:"QA Mixed",format:"x1+1",emblem:"bolt",theme:"ocean"});
  const teamId=c.clubs[0].teams.find(t=>t.name==="QA Mixed").id;
  await home(owner,"inviteTeam",{teamId,self:true});await home(owner,"respondTeam",{teamId,accept:true});
  await home(owner,"inviteTeam",{clubId,teamId,handle:"qa-unspecified"},400);
  await home(owner,"inviteTeam",{clubId,teamId,handle:"qa-male"});
  assert.equal((await home(male,"respondTeam",{clubId,teamId,accept:true},400)).error,"mixed_category_conflict");
  await home(male,"respondTeam",{clubId,teamId,accept:false});
  await home(owner,"inviteTeam",{clubId,teamId,handle:"qa-female"});
  c=await home(female,"respondTeam",{clubId,teamId,accept:true});
  assert.equal(c.clubs[0].teams.find(t=>t.id===teamId).state,"active");
  await home(male,"archiveTeam",{clubId,teamId},403);
  await home(unknown,"load",{clubId},403);
  await call("/api/clubhome",{action:"load",recoveryToken:male,clubId},403,{Origin:"https://other.invalid"});
  await home(female,"post",{clubId,kind:"chat",text:"QA shared message"});
  assert.equal((await home(owner,"lifeLoad",{clubId})).posts[0].text,"QA shared message");
  await member(male,"remove",{clubId,memberId:rows.find(r=>r.name==="QA FEMALE").id},403);
  await member(owner,"remove",{clubId,memberId:rows.find(r=>r.name==="QA FEMALE").id});
  await home(female,"lifeLoad",{clubId},403);assert.equal((await member(female,"load")).clubs.length,0);
  assert.equal((await call("/api/result-receipt",{action:"profile",recoveryToken:female})).profile.clubMemberPilot,true);
  process.env.TF_CLUB_MULTI_MEMBER_READY="0";
  await access(owner,"issue",{},503);assert.equal((await home(male,"load",{clubId})).clubs.length,1);
  assert.equal((await call("/api/result-receipt",{action:"profile",recoveryToken:female})).profile.clubMemberPilot,true);
  const limited=new Client({connectionString:process.env.DATABASE_URL});await limited.connect();
  try{await assert.rejects(limited.query("SELECT * FROM tf_community.club_members"),e=>e.code==="42501");await assert.rejects(limited.query("SELECT * FROM public.tf_result_keys"),e=>e.code==="42501");}finally{await limited.end();}
  console.log("PASS HTTP + PostgreSQL: admission gate, registration/retry/replay/reserved handle/minor, private profile/recovery, x1+1 consent and categories, origin, roles, departure, admission-only shutdown, restricted table grants");
 }finally{if(server)await new Promise(r=>server.close(r));await admin.end();}
}
main().catch(e=>{console.error(e);process.exit(1);});
