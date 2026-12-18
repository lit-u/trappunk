"use strict";
const {test}=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs"),vm=require("node:vm");
const core=require("../lib/participant-registration.cjs");
const token="a".repeat(64),other="b".repeat(64);
const env={VERCEL_ENV:"production",DATABASE_URL:"mock",TF_OWNER_PILOT_ENABLED:"1",TF_OWNER_PILOT_RECOVERY_HASH:core.hashToken(token)};
function load(file,db){
  const module={exports:{}};
  vm.runInNewContext(fs.readFileSync(require.resolve(file),"utf8"),{module,process:{env},console,
    require:x=>x==="pg"?{Client:db}:require(x.replace("../lib/","../lib/"))});
  return module.exports;
}
async function call(handler,body,options={}){
  const res={setHeader(){},status(code){this.code=code;return this;},json(data){this.data=data;return this;}};
  return handler({method:"POST",headers:{host:"trapfan.com",origin:"https://trapfan.com","content-type":"application/json"},body,...options},res);
}
test("owner pilot fails closed without exact configured hash, rejects unknown recovery tokens",()=>{
  assert.equal(core.pilotEnabled(env,"FLAG"),true);
  assert.equal(core.pilotAuthorized(env,token),true);
  for(const t of [undefined,null,other,"TF-100000",token.toUpperCase()])assert.equal(core.pilotAuthorized(env,t),false);
  for(const patch of [{TF_OWNER_PILOT_ENABLED:"0"},{TF_OWNER_PILOT_RECOVERY_HASH:"bad"},{DATABASE_URL:""},{VERCEL_ENV:"development"}])assert.equal(core.pilotEnabled({...env,...patch},"FLAG"),false);
});
test("registration is invite-only, origin restricted, excludes minors and organizer lookup",async()=>{
  let connections=0;
  class Client {async connect(){connections++;}async end(){} async query(sql,args){assert.match(sql,/SELECT/);assert.equal(args[0],core.hashToken(token));return {rows:[],rowCount:0};}}
  const api=load("../api/participant-register.js",Client);
  const p={name:"PILOT",city:"",age:17,ownsTfgun:false,consent:true};
  for(const body of [{action:"register",token:other,profile:p},{action:"recover",token:other},{action:"lookup",ids:["TF-100000"]},{action:"update",token:other,profile:p}])assert.equal((await call(api,body)).code,403);
  assert.equal((await call(api,{action:"register",token,profile:p})).code,400);
  assert.equal((await call(api,{action:"recover",token},{headers:{host:"trapfan.com",origin:"https://other.invalid","content-type":"application/json"}})).code,403);
  assert.equal(connections,0);
  assert.equal((await call(api,{action:"recover",token})).code,404);
  assert.equal(connections,1);
});
test("result API denies unauthenticated storage, public projection and public/minor settings before DB",async()=>{
  let connections=0;
  class Client{async connect(){connections++;throw Error("unexpected DB");}async end(){}}
  const api=load("../api/result-receipt.js",Client);
  for(const action of ["profile","updateProfile"])assert.equal((await call(api,{action,recoveryToken:other})).code,403);
  assert.equal((await call(api,{action:"publicProfile",handle:"benino",recoveryToken:token})).code,404);
  assert.equal((await call(api,null,{method:"GET",query:{handle:"benino"}})).code,404);
  assert.equal((await call(api,{action:"updateProfile",recoveryToken:token,isPublic:true})).code,403);
  assert.equal((await call(api,{action:"updateProfile",recoveryToken:token,isPublic:false,card:{age:17}})).code,403);
  assert.equal((await call(api,{action:"updateProfile",recoveryToken:token,isPublic:false,card:{ageGroup:"15+"}})).code,403);
  assert.equal(connections,0);
});
test("registration UI disables form without invite and unlocks only authorized not-yet-registered credential",async()=>{
  const source=fs.readFileSync(require.resolve("../register.js"),"utf8");
  async function page(stored,status){
    const elems={},get=id=>elems[id]??={hidden:false,textContent:"",append(){},scrollIntoView(){},getContext(){return {fillRect(){}};}};
    get("form").elements={name:{value:"PILOT"},city:{value:""},age:{value:""},serial:{value:""},consent:{checked:true}};
    const calls=[];
    await vm.runInNewContext(source,{document:{getElementById:get,querySelectorAll:()=>[],createElement:()=>({})},location:{search:"",hash:"",pathname:"/register.html"},URLSearchParams,localStorage:{getItem:()=>stored},fetch:async(url,opt)=>{
      if(!opt.method)return {ok:true,json:async()=>({enabled:true,restricted:true})};
      const b=JSON.parse(opt.body);calls.push(b.action);
      return {ok:false,status};}});
    return {get,calls};
  }
  const guest=await page(null,403);assert.equal(guest.get("fields").hidden,true);assert.equal(guest.get("submit").disabled,true);assert.equal(guest.calls.length,0);
  const bad=await page(other,403);assert.equal(bad.get("submit").disabled,true);assert.deepEqual(bad.calls,["recover"]);
  const invited=await page(token,404);assert.equal(invited.get("fields").hidden,false);assert.equal(invited.get("submit").disabled,false);assert.deepEqual(invited.calls,["recover"]);
});
test("authorized owner may register without TFGUN serial",async()=>{
  let inserts=0;
  class Client {
    async connect(){} async end(){}
    async query(sql,args){
      assert.match(sql,/^INSERT INTO public\.tf_participants/);
      assert.equal(args[4],false);assert.equal(args[5],null);
      inserts++;return {rowCount:1,rows:[{id:100000,name:"PILOT",city:"",age:null,owns_tfgun:false,gun_serial:null}]};
    }
  }
  const api=load("../api/participant-register.js",Client);
  const r=await call(api,{action:"register",token,profile:{name:"PILOT",city:"",age:null,ownsTfgun:false,consent:true}});
  assert.equal(r.code,201);assert.equal(r.data.participant.id,"TF-100000");assert.equal(r.data.participant.gunSerial,null);assert.equal(inserts,1);
});
test("restricted adapter uses narrowly scoped key function, never direct key access or school enrollment",async()=>{
  const {adapter}=require("../lib/result-receipt-db.cjs"),queries=[];
  const db=adapter({query:async(sql,args)=>{queries.push({sql,args});return {rows:[{public_der:Buffer.alloc(91),school_id:null}]};}},{restricted:true});
  assert.equal((await db.key("80456b35d3c4",736985961)).public_der.length,91);
  assert.equal(await db.enrollment(100000,"school"),null);
  assert.deepEqual(queries,[{sql:"SELECT public_der,school_id FROM tf_runtime_scope.lock_active_standalone_key($1,$2)",args:["80456b35d3c4",736985961]}]);
});
