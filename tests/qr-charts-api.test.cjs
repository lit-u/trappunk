"use strict";
const {test}=require("node:test");
const assert=require("node:assert/strict");
const {handler,enabled}=require("../api/qr-charts.js");
const {hashToken}=require("../lib/participant-registration.cjs");
const env={VERCEL_ENV:"preview",TF_QR_CHARTS_ENABLED:"1",TF_QR_CHARTS_ISOLATED_DB:"1",TF_RESULT_RECEIPTS_ENABLED:"1",DATABASE_URL:"postgresql://tf_training_preview_app:dummy@ep-gentle-sky-bc322g4p.c-16.us-east-1.aws.neon.tech/neondb"};
const a="ab".repeat(32),b="cd".repeat(32);
const headers={host:"preview.example",origin:"https://preview.example","content-type":"application/json"};
function harness(e=env){
 const people=[{id:1,age:30,age_group:"22+",is_public:true,handle:"qa-one",charts_public:false},{id:2,age:34,age_group:"22+",is_public:true,handle:"qa-two",charts_public:false}];
 let connections=0;
 const api=handler(e,()=>({connect:async()=>{connections++;},end:async()=>{},query:async(sql,params)=>{
  if(sql.startsWith("BEGIN")||sql==="COMMIT"||sql==="ROLLBACK")return {rows:[]};
  if(sql.includes("FROM public.tf_participants")&&!sql.includes("tf_attempt_owners"))return {rows:people.filter(p=>params[0]===hashToken(p.id===1?a:b))};
  if(sql.startsWith("UPDATE public.tf_profile_preferences")){const p=people.find(p=>p.id===params[0]);if(!p||(params[1]&&!p.is_public))return {rows:[]};p.charts_public=params[1];return {rows:[{charts_public:p.charts_public}]};}
  if(sql.includes("FROM public.tf_attempt_owners"))return {rows:people.filter(p=>p.charts_public).flatMap(p=>Array.from({length:8},(_,i)=>({...p,school_id:null,ended_utc:String(1000+i),score:20,first_hits:18,second_hits:2,country_public:false})))};
  throw Error("unexpected query");
 }}));
 async function request(body,method="POST",h=headers){
  const res={code:0,body:null,headers:{},setHeader(k,v){this.headers[k]=v;},status(n){this.code=n;return this;},json(v){this.body=v;return this;}};
  await api({method,headers:h,body},res);return res;
 }
 return {request,people,connections:()=>connections};
}
test("exact isolated host, role and Preview flags required",()=>{
 assert.equal(enabled(env),true);
 for(const patch of [{VERCEL_ENV:"production"},{TF_RESULT_RECEIPTS_ENABLED:"0"},{TF_QR_CHARTS_ISOLATED_DB:"0"},{DATABASE_URL:env.DATABASE_URL.replace("ep-gentle-sky","ep-production")},{DATABASE_URL:env.DATABASE_URL.replace("tf_training_preview_app","owner")},{DATABASE_URL:env.DATABASE_URL.replace("/neondb","/other")}])assert.equal(enabled({...env,...patch}),false);
});
test("HTTP handler rejects closed, cross-origin, wrong content type and invalid auth",async()=>{
 const x=harness({...env,VERCEL_ENV:"production"});
 assert.equal((await x.request(null,"GET")).body.enabled,false);
 assert.equal((await x.request({action:"status",recoveryToken:a})).code,503);
 assert.equal(x.connections(),0);
 const y=harness();
 assert.equal((await y.request({action:"status",recoveryToken:a},"POST",{...headers,origin:"https://evil.example"})).code,403);
 assert.equal((await y.request({action:"status",recoveryToken:a},"POST",{...headers,"content-type":"text/plain"})).code,415);
 assert.equal((await y.request({action:"status",recoveryToken:"nope"})).code,403);
 assert.equal((await y.request({action:"ranking",recoveryToken:"ef".repeat(32),h:1,c:2,ranking:"current"})).code,403);
});
test("two identities opt in and revoke without cross-profile writes",async()=>{
 const x=harness(),send=(action,token,extra={})=>x.request({action,recoveryToken:token,...extra});
 assert.deepEqual((await send("status",a)).body,{enabled:false,eligible:true});
 assert.equal((await send("consent",a,{enabled:true,participantId:2})).body.enabled,true);
 assert.equal((await send("status",b)).body.enabled,false);
 let r=await send("ranking",b,{h:1,c:2,ranking:"current"});
 assert.equal(r.code,200);assert.equal(r.headers["Cache-Control"],"private, no-store");assert.equal(r.body.results.length,1);assert.equal(r.body.results[0].handle,"qa-one");
 assert.deepEqual(Object.keys(r.body.results[0]).sort(),["country","first","handle","miss","rank","score","second","series"]);
 assert.equal((await send("consent",a,{enabled:false})).body.enabled,false);
 r=await send("ranking",b,{h:1,c:2,ranking:"records"});assert.equal(r.body.results.length,0);
 x.people[1].age_group="15+";assert.equal((await send("consent",b,{enabled:true})).code,403);
});
