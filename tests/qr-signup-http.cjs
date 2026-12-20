// Real HTTP, cryptographic signatures and actual limited PostgreSQL role. Disposable CI only.
"use strict";
const http=require("node:http"),assert=require("node:assert/strict"),{Client}=require("pg"),{generateKeyPairSync,sign}=require("node:crypto");
const {hashToken}=require("../lib/participant-registration.cjs");
const owner="a".repeat(64),alice="b".repeat(64),bob="c".repeat(64),other="d".repeat(64),newer="e".repeat(64);
const device="010203040506",school="010203040507",keys=generateKeyPairSync("ec",{namedCurve:"prime256v1"}),wrong=generateKeyPairSync("ec",{namedCurve:"prime256v1"});
function proof(attempt,{key=keys.privateKey,dev=device,keyId=1}={}){
 const p=Buffer.alloc(34);p.write("TR");p[2]=1;p[3]=0x32;p[4]=1;Buffer.from(dev,"hex").copy(p,5);p.writeUInt32BE(keyId,11);p.writeUInt32BE(attempt,15);p.writeUInt32BE(1796200300,19);p.writeUInt32BE(1796200397,23);
 for(let i=0;i<25;i++)p[27+(i>>2)]|=(i<18?1:i<21?2:3)<<(6-2*(i%4));
 return Buffer.concat([p,sign("sha256",p,{key,dsaEncoding:"ieee-p1363"})]).toString("base64url");
}
async function main(){
 assert.equal(process.env.PGDATABASE,"trapfan_qa");const admin=new Client({connectionString:"postgresql://qa:local-test-only@127.0.0.1:5432/trapfan_qa"});await admin.connect();let server;
 try{
  await admin.query("INSERT INTO public.tf_participants(recovery_hash,name,city,age_group,owns_tfgun,consent_version) VALUES($1,'QA OWNER','','22+',true,1)",[hashToken(owner)]);
  await admin.query("INSERT INTO tf_community.owner_club_pilot(participant_id) SELECT id FROM public.tf_participants WHERE recovery_hash=$1",[hashToken(owner)]);
  await admin.query("INSERT INTO public.tf_result_devices(device,school_id,enabled) VALUES($1,NULL,true),($2,'qa-school',true)",[device,school]);
  await admin.query("INSERT INTO public.tf_result_keys(device,key_id,public_der,enabled) VALUES($1,1,$3,true),($2,1,$3,true)",[device,school,keys.publicKey.export({format:"der",type:"spki"})]);
  Object.assign(process.env,{VERCEL_ENV:"production",DATABASE_URL:"postgresql://tf_owner_pilot_app:local-role-only@127.0.0.1:5432/trapfan_qa",TF_OWNER_PILOT_ENABLED:"1",TF_OWNER_PILOT_RECOVERY_HASH:hashToken(owner),TF_QR_PROFILE_ACCESS_ENABLED:"1",TF_QR_SIGNUP_ENABLED:"0",TF_CLUB_ACCESS_ENABLED:"0",TF_CLUB_ONBOARDING_ENABLED:"0"});
  const handler=require("../api/result-receipt.js"),recover=require("../api/participant-register.js");
  const gallery=(req,res)=>require("../lib/private-gallery.cjs").handler()(req,res);
  server=http.createServer(async(req,res)=>{try{let raw="";for await(const chunk of req)raw+=chunk;req.body=raw?JSON.parse(raw):null;res.status=n=>{res.statusCode=n;return res;};res.json=d=>{res.setHeader("Content-Type","application/json");res.end(JSON.stringify(d));return res;};await (req.url==="/api/participant-register"?recover:req.url==="/api/gallery"?gallery:handler)(req,res);}catch(e){res.statusCode=500;res.end("{}");}});
  await new Promise(r=>server.listen(0,"127.0.0.1",r));const origin="http://127.0.0.1:"+server.address().port;
  async function call(body,status=200,path="/api/result-receipt",extra={}){const r=await fetch(origin+path,{method:body?"POST":"GET",headers:{"Content-Type":"application/json",Origin:"https://127.0.0.1:"+server.address().port,...extra},...(body?{body:JSON.stringify(body)}:{})});const d=await r.json();if(status!==null)assert.equal(r.status,status,JSON.stringify({action:body?.action,status:r.status,error:d.error}));assert.equal(r.headers.get("cache-control"),"private, no-store");return status===null?{status:r.status,data:d}:d;}
  const token=proof(1),signup=(recoveryToken,nickname,t=token,ageGroup="22+",consent=true)=>({action:"claim",token:t,recoveryToken,nickname,ageGroup,consent});
  const counts=async()=>{const {rows}=await admin.query("SELECT (SELECT count(*)::int FROM public.tf_participants) AS profiles,(SELECT count(*)::int FROM public.tf_attempt_owners) AS receipts,(SELECT count(*)::int FROM tf_community.qr_profiles) AS qr,(SELECT count(*)::int FROM tf_community.club_members) AS clubs");return rows[0];};
  await call({action:"inspect",token,recoveryToken:null},403);await call(signup(alice,"QA ALICE"),403);assert.deepEqual(await counts(),{profiles:1,receipts:0,qr:0,clubs:0});
  process.env.TF_QR_SIGNUP_ENABLED="1";assert.equal((await call(null)).qrSignup,true);
  const inspected=await call({action:"inspect",token,recoveryToken:null});assert.equal(inspected.verified,true);assert.equal(inspected.signupAvailable,true);assert.equal(inspected.profile,null);assert.equal(inspected.result.score,21);
  await call({action:"inspect",token:proof(2,{key:wrong.privateKey}),recoveryToken:null},403);
  await call(signup(alice,"QA ALICE",proof(2,{key:wrong.privateKey})),403);await call(signup(alice,"QA ALICE",proof(2,{dev:school})),403);
  await call(signup(alice,"QA ALICE",proof(2,{keyId:0xffffffff})),403);
  await call(signup(alice,"QA ALICE",token,"15+"),403);await call(signup(alice,"QA ALICE",token,"22+",false),400);
  await call(signup(alice,"ADMIN"),409);assert.deepEqual(await counts(),{profiles:1,receipts:0,qr:0,clubs:0});
  const first=await call(signup(alice,"QA ALICE"));assert.equal(first.created,true);assert.equal(first.profile.name,"QA ALICE");assert.equal(first.profile.settings.isPublic,false);assert.equal(first.profile.card.ageGroup,"22+");assert.equal(first.profile.history.length,1);assert.equal(first.profile.clubMemberPilot,true);
  const retry=await call(signup(alice,"QA ALICE"));assert.equal(retry.created,false);assert.equal(retry.profile.id,first.profile.id);
  const replay=await call(signup(bob,"QA BOB"),409);assert.equal(replay.error,"already_claimed");assert.deepEqual(await counts(),{profiles:2,receipts:1,qr:1,clubs:0});
  const seen=await call({action:"inspect",token,recoveryToken:null});assert.equal(seen.alreadyClaimed,true);assert.equal(seen.signupAvailable,false);assert.equal(seen.profile,null);
  await call({action:"profile",recoveryToken:bob},403);await call({action:"publicProfile",handle:"qa-alice"},404);
  await call({action:"recover",token:alice},200,"/api/participant-register");await call({action:"register",token:bob,profile:{name:"QA BOB",city:"",age:22,ownsTfgun:false,consent:true}},403,"/api/participant-register");
  const second=await call({action:"claim",token:proof(3),recoveryToken:alice});assert.equal(second.profile.id,first.profile.id);assert.equal(second.profile.history.length,2);
  // Distinct concurrent accounts for the SAME result: only one persists.
  const concurrent=proof(4);const race=await Promise.all([call(signup(bob,"QA BOB",concurrent),null),call(signup(other,"QA OTHER",concurrent),null)]);assert.deepEqual(race.map(r=>r.status).sort(),[200,409]);assert.deepEqual(await counts(),{profiles:3,receipts:3,qr:2,clubs:0});
  // Closing signup is independent of accessing existing accounts and future results.
  process.env.TF_QR_SIGNUP_ENABLED="0";await call(signup(newer,"QA NEW",proof(5)),403);await call({action:"inspect",token:proof(5),recoveryToken:null},403);
  assert.equal((await call({action:"profile",recoveryToken:alice})).profile.id,first.profile.id);
  assert.equal((await call({action:"claim",token:proof(5),recoveryToken:alice})).profile.history.length,3);
  assert.equal((await call({action:"profile",recoveryToken:owner})).profile.name,"QA OWNER");
  // Public visibility is an explicit opt-in, not a side effect of QR signup.
  const pub=handle=>call({action:"publicProfile",handle},null);
  const settings=(recoveryToken,isPublic,card)=>({action:"updateProfile",recoveryToken,isPublic,skin:"play",avatar:"alien",...(card?{card}:{})});
  await call(settings(alice,true),403);
  process.env.TF_PUBLIC_PROFILES_ENABLED="1";
  assert.equal((await call({action:"profile",recoveryToken:alice})).profile.publicProfileEnabled,true);
  assert.equal((await pub("qa-alice")).status,404);
  await call(settings(newer,true),403);
  await call(settings(alice,true,{name:"QA ALICE",city:"PRIVATE CITY",ageGroup:"15+",gunSerial:null}),403);
  const opt=await call(settings(alice,true,{name:"QA ALICE",city:"PRIVATE CITY",ageGroup:"22+",gunSerial:"123",gender:"female",country:"LT",countryPublic:true}));
  assert.equal(opt.profile.settings.isPublic,true);assert.equal(opt.profile.card.countryPublic,true);
  const projected=await pub("qa-alice");assert.equal(projected.status,200);
  assert.deepEqual(Object.keys(projected.data.profile).sort(),["best","country","handle","settings"]);
  assert.deepEqual(projected.data.profile.settings,{skin:"play",avatar:"alien"});
  assert.equal(projected.data.profile.country,"LT");assert.equal(projected.data.profile.best[0].series,3);
  assert.deepEqual(Object.keys(projected.data.profile.best[0]).sort(),["c","h","program","score","series"]);
  await call({action:"publicResults",country:"LT"},404);
  await call(settings(alice,true,{name:"QA ALICE",city:"PRIVATE CITY",ageGroup:"22+",gunSerial:"123",gender:"female",country:"LT",countryPublic:false}));assert.equal((await pub("qa-alice")).data.profile.country,null);
  await call(settings(alice,false));assert.equal((await pub("qa-alice")).status,404);
  // Owner must choose an adult age group if the older profile has none.
  await admin.query("UPDATE public.tf_participants SET age_group=NULL WHERE recovery_hash=$1",[hashToken(owner)]);
  await call(settings(owner,true),403);
  await call(settings(owner,true,{name:"QA OWNER",city:"",ageGroup:"60+",gunSerial:null}));
  assert.equal((await pub("qa-owner")).status,200);
  process.env.TF_PUBLIC_PROFILES_ENABLED="0";assert.equal((await pub("qa-owner")).status,404);
  await call(settings(owner,false));process.env.TF_PUBLIC_PROFILES_ENABLED="1";assert.equal((await pub("qa-owner")).status,404);
  console.log("PASS public profiles: explicit opt-in, adult group, anonymous narrow projection, separate country opt-in/out, no rankings, opt-out and kill switch");
  const limited=new Client({connectionString:process.env.DATABASE_URL});await limited.connect();try{await assert.rejects(limited.query("SELECT * FROM tf_community.qr_profiles"),e=>e.code==="42501");await assert.rejects(limited.query("SELECT * FROM public.tf_result_keys"),e=>e.code==="42501");}finally{await limited.end();}
  assert.deepEqual(await counts(),{profiles:3,receipts:4,qr:2,clubs:0});
  // Youth is a separate scope, never an invited or adult account.
  const teen="f".repeat(64),under="1".repeat(64),teen2="2".repeat(64);
  process.env.TF_QR_SIGNUP_ENABLED="1";
  await call(signup(teen,"QA TEEN",proof(6),"15+"),403);
  process.env.TF_YOUTH_QR_ACCESS_ENABLED="1";process.env.TF_YOUTH_QR_SIGNUP_ENABLED="1";
  const start=await call({action:"inspect",token:proof(6),recoveryToken:null});assert.equal(start.youthSignup,true);
  await call(signup(under,"QA UNDER",proof(6),"10+"),403);
  await call(signup(teen,"QA TEEN",proof(6),"15+",false),400);
  const teenStart=await call(signup(teen,"QA TEEN",proof(6),"15+"));
  assert.equal(teenStart.profile.youthPilot,true);assert.equal(teenStart.profile.publicProfileEnabled,false);
  assert.equal(teenStart.profile.settings.isPublic,false);assert.equal(teenStart.profile.card.ageGroup,"15+");
  await call({action:"recover",token:teen},200,"/api/participant-register");
  process.env.TF_PRIVATE_GALLERY_ENABLED="1";
  const listPhoto={action:"list",recoveryToken:teen};
  await call(listPhoto,403,"/api/gallery");
  process.env.TF_YOUTH_PRIVATE_GALLERY_ENABLED="1";
  assert.equal((await call({action:"profile",recoveryToken:teen})).profile.privateGalleryEnabled,true);
  assert.deepEqual((await call(listPhoto,200,"/api/gallery")).photos,[]);
  const jpeg=require("jpeg-js"),image=Buffer.from(jpeg.encode({width:8,height:8,data:Buffer.alloc(256,170)},80).data).toString("base64"),id="00000000-0000-4000-8000-000000000001";
  const addPhoto={action:"add",recoveryToken:teen,id,caption:"QA",image};
  assert.equal((await call(addPhoto,200,"/api/gallery")).photos.length,1);
  assert.equal((await call(addPhoto,200,"/api/gallery")).photos.length,1);
  await call({...listPhoto,recoveryToken:alice},403,"/api/gallery");
  process.env.TF_ADULT_PRIVATE_GALLERY_ENABLED="1";
  assert.equal((await call({action:"profile",recoveryToken:alice})).profile.privateGalleryEnabled,true);
  assert.deepEqual((await call({...listPhoto,recoveryToken:alice},200,"/api/gallery")).photos,[]);
  assert.equal((await call({...addPhoto,recoveryToken:alice},200,"/api/gallery")).photos.length,1);
  assert.equal((await call({...addPhoto,recoveryToken:alice,action:"edit",image:undefined,caption:"Adult"},200,"/api/gallery")).photos[0].caption,"Adult");
  assert.equal((await call({action:"remove",recoveryToken:alice,id},200,"/api/gallery")).photos.length,0);
  assert.equal((await call(listPhoto,200,"/api/gallery")).photos[0].caption,"QA");
  await call({...listPhoto,recoveryToken:teen2},403,"/api/gallery");
  assert.equal((await call({action:"edit",recoveryToken:teen,id,caption:"Edited"},200,"/api/gallery")).photos[0].caption,"Edited");
  const teenCard={name:"QA TEEN",city:"",ageGroup:"15+",gunSerial:null,gender:null,country:null,countryPublic:false};
  await call(settings(teen,false,{...teenCard,ageGroup:"22+"}),403);
  await call(settings(teen,false,{...teenCard,country:"LT",countryPublic:true}),403);
  await call(settings(teen,false,{...teenCard,city:"PRIVATE CITY"}),403);
  await call(settings(teen,true,teenCard),403);
  await call(settings(teen,false,teenCard));assert.equal((await pub("qa-teen")).status,404);
  const scope=await admin.query("SELECT tf_community.qr_profile_allowed($1) adult,tf_community.invited_profile_allowed($1) invited,tf_community.youth_qr_allowed($1) youth",[hashToken(teen)]);assert.deepEqual(scope.rows[0],{adult:false,invited:false,youth:true});
  await assert.rejects(admin.query("UPDATE public.tf_participants SET age_group='22+' WHERE recovery_hash=$1",[hashToken(teen)]),e=>e.code==="42501");
  process.env.TF_YOUTH_PUBLIC_ENABLED="1";
  await call(settings(teen,true,teenCard));
  const teenPub=await pub("qa-teen");assert.equal(teenPub.status,200);assert.equal(teenPub.data.profile.country,null);assert.deepEqual(Object.keys(teenPub.data.profile).sort(),["best","country","handle","settings"]);
  await call(settings(teen,false,teenCard));assert.equal((await pub("qa-teen")).status,404);
  await call(settings(teen,true,teenCard));
  process.env.TF_YOUTH_QR_SIGNUP_ENABLED="0";
  await call(signup(teen2,"QA SECOND",proof(7),"15+"),403);
  assert.equal((await call({action:"claim",token:proof(7),recoveryToken:teen})).profile.history.length,2);
  assert.equal((await call({action:"withdrawYouth",recoveryToken:teen})).withdrawn,true);
  await call(listPhoto,403,"/api/gallery");assert.equal((await admin.query("SELECT count(*)::int AS n FROM tf_gallery.photos")).rows[0].n,0);
  assert.equal((await pub("qa-teen")).status,404);
  await call({action:"profile",recoveryToken:teen},403);await call({action:"recover",token:teen},403,"/api/participant-register");
  process.env.TF_YOUTH_QR_SIGNUP_ENABLED="1";
  await call(signup(teen,"QA TEEN",proof(8),"15+"),403);
  const check=new Client({connectionString:process.env.DATABASE_URL});await check.connect();try{await assert.rejects(check.query("SELECT * FROM tf_community.youth_qr_profiles"),e=>e.code==="42501");}finally{await check.end();}
  assert.deepEqual(await counts(),{profiles:4,receipts:6,qr:2,clubs:0});
  console.log("PASS youth 15+: gated admission, below-15 rejection, private default, separate scope, no demographics, no adult upgrade, separate public opt-in/out, claim/recovery, shutdown/withdrawal, no re-admission");
  console.log("PASS real signed QR HTTP + PostgreSQL: anonymous inspect, atomic signup + receipt, invalid/TEST/school/minor/consent/reserved rejection, retry, replay and concurrent claim, private recovery, shutdown, no automatic membership");
 }finally{if(server)await new Promise(r=>server.close(r));await admin.end();}
}
main().catch(e=>{console.error(e);process.exit(1);});
