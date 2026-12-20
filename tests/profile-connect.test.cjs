"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm"),crypto=require("node:crypto");
const core=require("../lib/profile-connect.cjs"),{hashToken}=require("../lib/participant-registration.cjs");
const root="a".repeat(64),session="s1_"+"b".repeat(64),code="c".repeat(64),digest=s=>crypto.createHash("sha256").update(s).digest("hex");
const env={VERCEL_ENV:"preview",DATABASE_URL:"mock",TF_RESULT_RECEIPTS_ENABLED:"1",TF_TRAINING_ENABLED:"1",TF_PROFILE_CONNECT_ENABLED:"1"};
test("explicit Preview gate; existing recovery hash unchanged; linked token in separate namespace",()=>{
 assert.equal(core.connectEnabled(env),true);for(const patch of [{VERCEL_ENV:"production"},{VERCEL_ENV:"development"},{DATABASE_URL:""},{TF_RESULT_RECEIPTS_ENABLED:"0"},{TF_TRAINING_ENABLED:"0"},{TF_PROFILE_CONNECT_ENABLED:"0"}])assert.equal(core.connectEnabled({...env,...patch}),false);
 assert.equal(core.accessHash(root),hashToken(root));assert.equal(core.accessHash(session),"s1:"+digest(session));assert.equal(core.accessWhere(hashToken(root),false),"recovery_hash=$1");assert.match(core.accessWhere(core.accessHash(session),true),/tf_profile_access_id/);assert.doesNotMatch(core.accessWhere(core.accessHash(session),false),/access_id/);assert.throws(()=>core.accessHash("TF-100000"));assert.throws(()=>hashToken(session));
});
test("pair issue and redemption use unique random secrets, only hashes to DB; never return primary recovery",async()=>{
 const calls=[];const conn={query:async(sql,args)=>{calls.push({sql,args});return {rows:[sql.includes("issue")?{expires_at:new Date(Date.now()+300000)}:{id:100001}]};}};
 const a=await core.execute(conn,{action:"issue",recoveryToken:root}),b=await core.execute(conn,{action:"issue",recoveryToken:root});
 assert.match(a.code,/^[0-9a-f]{64}$/);assert.notEqual(a.code,b.code);assert.equal(calls[0].args[0],hashToken(root));assert.equal(calls[0].args[1],digest("pair:"+a.code));
 const r=await core.execute(conn,{action:"redeem",code:a.code});assert.equal(r.id,"TF-100001");assert.match(r.accessToken,/^s1_[0-9a-f]{64}$/);assert.equal(calls[2].args[1],digest(r.accessToken));assert(!JSON.stringify(calls).includes(root));assert(!JSON.stringify(calls).includes(a.code));assert(!JSON.stringify(calls).includes(r.accessToken));assert(!JSON.stringify(r).includes(root));
});
test("bad, used, expired or unknown code and unauthorized issue fail; only primary can revoke all",async()=>{
 const empty={query:async()=>({rows:[{id:null,expires_at:null,ok:false}]})};
 for(const body of [{action:"issue"},{action:"issue",recoveryToken:"TF-100000"},{action:"redeem",code:"123456"},{action:"redeem",code:session},{action:"cancel",code},{action:"revokeAll",recoveryToken:session},{action:"disconnect",recoveryToken:root}])await assert.rejects(core.execute(empty,body),core.ConnectError);
 await assert.rejects(core.execute(empty,{action:"redeem",code}),{code:"invalid_code"});await assert.rejects(core.execute(empty,{action:"issue",recoveryToken:root}),{code:"profile_required"});await assert.rejects(core.execute(empty,{action:"revokeAll",recoveryToken:root}),{code:"profile_required"});
});
test("API rejects cross-origin, production and malformed requests before database connection",async()=>{
 let connections=0;class Client{async connect(){connections++;}async end(){} async query(){return {rows:[{id:100001}]};}}
 const module={exports:{}},e={...env};vm.runInNewContext(fs.readFileSync(require.resolve("../api/profile-connect.js"),"utf8"),{module,process:{env:e},require:x=>x==="pg"?{Client}:require("../lib/profile-connect.cjs")});
 const send=async(body,patch={})=>{const out={setHeader(){},status(s){this.code=s;return this;},json(x){this.body=x;return this;}};await module.exports({method:"POST",headers:{host:"preview.example",origin:"https://preview.example","content-type":"application/json"},body,...patch},out);return out;};
 assert.equal((await send({action:"redeem",code},{headers:{host:"preview.example",origin:"https://evil.example","content-type":"application/json"}})).code,403);assert.equal((await send({action:"redeem",code:"000000"})).code,400);assert.equal((await send({action:"issue",recoveryToken:"TF-100000"})).code,403);assert.equal(connections,0);
 e.VERCEL_ENV="production";assert.equal((await send({action:"redeem",code})).code,503);assert.equal(connections,0);e.VERCEL_ENV="preview";const r=await send({action:"redeem",code});assert.equal(r.code,200);assert.equal(r.body.id,"TF-100001");assert.equal(connections,1);
});
test("receipt and training lookup use same participant for session, no direct session table reads",async()=>{
 const calls=[];const c={query:async(sql,args)=>{calls.push({sql,args});return {rowCount:1,rows:sql.includes("tf_participants")?[{id:77}]:[]};}};
 const a=require("../lib/result-receipt-db.cjs").adapter(c,{connect:true});assert.equal((await a.member(core.accessHash(session))).id,77);assert.match(calls[0].sql,/tf_profile_access_id/);assert.equal(calls[0].args[0],core.accessHash(session));
 const training=await require("../lib/training-profile.cjs").execute(c,{action:"load",recoveryToken:session},{connect:true});assert.equal(training.rows.length,0);assert.match(calls[1].sql,/tf_profile_access_id/);assert.equal(calls[1].args[0],core.accessHash(session));
});
test("connect QR has separate format and participant QR unchanged",()=>{
 const qr=require("../assets/participant-qr.js");assert.equal(qr("TF-100000").length,21);
 const u="https://trapfan-preview.vercel.app/connect.html?lang=lt&v=1#c="+code;const m=qr.connectMatrix(u);assert(m.length>21);assert(m.every(row=>row.length===m.length&&row.every(v=>typeof v==="boolean")));assert.throws(()=>qr(u));assert.throws(()=>qr.connectMatrix("https://example.com/register.html#recover="+root));assert.throws(()=>qr.connectMatrix("https://example.com/connect.html?v=1#c=1234"));
});

test("connect page strips fragment, requires confirmation, never replaces an existing browser login, demo never calls API",async()=>{
 const js=fs.readFileSync(require.resolve("../assets/connect-page.js"),"utf8");
 async function page(options={}){const elems={},events=[],requests=[],storage=new Map(options.existing?[["trapfan-participant-recovery-v1",options.existing]]:[]);const el=id=>elems[id]??={value:"",hidden:false,textContent:""};const location={search:options.demo?"?demo=1":"?lang=en",hash:"#c="+code,pathname:"/connect.html",replace:path=>events.push(["replace",path])};const ctx={document:{getElementById:el,querySelectorAll:()=>[],documentElement:{}},location,history:{replaceState:(...a)=>events.push(["strip",a[2]])},URLSearchParams,localStorage:{getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)},fetch:async(url,opt)=>{requests.push([url,opt]);assert.equal(events[0][0],"strip");return {ok:true,json:async()=>opt.method?{id:"TF-100007",accessToken:session}:{enabled:true}};}};vm.runInNewContext(js,ctx);await new Promise(r=>setImmediate(r));return {el,events,requests,storage};}
 const fresh=await page();assert.equal(fresh.el("code").value,code);assert.equal(fresh.el("form").hidden,false);assert.equal(fresh.requests.length,1);assert(!fresh.requests[0][0].includes(code));assert.equal(fresh.storage.size,0);
 await fresh.el("form").onsubmit({preventDefault(){}});assert.equal(fresh.storage.get("trapfan-participant-recovery-v1"),session);assert.equal(fresh.el("code").value,"");assert.equal(JSON.parse(fresh.requests[1][1].body).code,code);assert.deepEqual(fresh.events[1],["replace","/me?lang=en"]);
 const occupied=await page({existing:root});assert.equal(occupied.el("form").hidden,true);assert.equal(occupied.requests.length,0);await occupied.el("form").onsubmit({preventDefault(){}});assert.equal(occupied.storage.get("trapfan-participant-recovery-v1"),root);
 const d=await page({demo:true});await d.el("form").onsubmit({preventDefault(){}});assert.equal(d.requests.length,0);assert.equal(d.storage.size,0);
});
test("linked browser cannot create registration; recover resolves session only when Preview flag on",async()=>{
 let calls=[];class Client{async connect(){}async end(){}async query(sql,args){calls.push([sql,args]);return {rowCount:1,rows:[{id:100007,name:"PAIR TEST",city:"",age:null,owns_tfgun:false,gun_serial:null}]};}}
 const module={exports:{}},e={...env,TF_PARTICIPANT_REGISTRATION_ENABLED:"1"};vm.runInNewContext(fs.readFileSync(require.resolve("../api/participant-register.js"),"utf8"),{module,process:{env:e},console,require:x=>x==="pg"?{Client}:require(x)});
 const send=async body=>{const out={setHeader(){},status(s){this.code=s;return this;},json(x){this.body=x;return this;}};await module.exports({method:"POST",headers:{host:"preview.example",origin:"https://preview.example","content-type":"application/json"},body},out);return out;};
 for(const action of ["register","update"])assert.equal((await send({action,token:session})).code,403);assert.equal(calls.length,0);const r=await send({action:"recover",token:session});assert.equal(r.code,200);assert.equal(r.body.participant.id,"TF-100007");assert.match(calls[0][0],/tf_profile_access_id/);assert.equal(calls[0][1][0],core.accessHash(session));e.TF_PROFILE_CONNECT_ENABLED="0";assert.equal((await send({action:"recover",token:session})).code,403);assert.equal(calls.length,1);
});

test("production pairing requires explicit flag and restricted QR scope; root hash resolution never accepts a caller's hash",async()=>{
 const p={VERCEL_ENV:"production",DATABASE_URL:"mock",TF_OWNER_PILOT_ENABLED:"1",TF_OWNER_PILOT_RECOVERY_HASH:hashToken(root),TF_QR_PROFILE_ACCESS_ENABLED:"1",TF_PROFILE_CONNECT_ENABLED:"1"};
 assert.equal(core.connectEnabled(p),true);assert.equal(core.connectEnabled({...p,TF_PROFILE_CONNECT_ENABLED:"0"}),false);
 const calls=[],db={query:async(sql,args)=>{calls.push([sql,args]);return {rows:[{root_hash:hashToken(root)}]};}};
 assert.equal(await core.resolveHash(db,p,session),hashToken(root));assert.equal(calls[0][1][0],core.accessHash(session));
 assert.equal(await core.resolveHash(db,p,root),hashToken(root));assert.equal(calls.length,1);
 await assert.rejects(core.resolveHash(db,{...p,TF_PROFILE_CONNECT_ENABLED:"0"},session),{code:"42501"});
 await assert.rejects(core.resolveHash({query:async()=>({rows:[{root_hash:null}]})},p,session),{code:"42501"});
 assert.equal(calls.length,1);
});
