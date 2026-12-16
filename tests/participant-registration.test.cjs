const test = require("node:test");
const assert = require("node:assert/strict");
const {normalizeProfile,hashToken,publicProfile,parseIds} = require("../lib/participant-registration.cjs");
const profile = {name:"Šaulys",city:"Vilnius",age:null,ownsTfgun:true,gunSerial:"7",consent:true};
test("normalize device-compatible profile; optional fields",()=>assert.deepEqual(normalizeProfile(profile),{name:"SAULYS",city:"VILNIUS",age:null,ownsTfgun:true,gunSerial:"007"}));
test("reject missing consent, invalid age/serial and long names",()=>{
  for (const p of [{consent:false},{age:121},{gunSerial:"TFG000"},{ownsTfgun:false},{name:"x".repeat(21)}]) assert.throws(()=>normalizeProfile({...profile,...p}));
});
test("private recovery token hashed and never returned",()=>{
  const token="a".repeat(64); assert.notEqual(hashToken(token),token); assert.equal(hashToken(token).length,64); assert.throws(()=>hashToken("TF-100000"));
  const r=publicProfile({id:100000,name:"A",city:"",age:null,owns_tfgun:false,gun_serial:null,recovery_hash:"secret"});
  assert.equal(r.id,"TF-100000"); assert.equal(r.recovery_hash,undefined);
});
test("bounded authorized batch lookup IDs",()=>{
  assert.deepEqual(parseIds(["TF-100000","TF-000001","TF-100000"]),[100000,1]);
  assert.throws(()=>parseIds(["100000"])); assert.throws(()=>parseIds(Array(121).fill("TF-100000")));
});
test("QR matrix supports only fixed-width ID payload",()=>{
  const qr=require("../assets/participant-qr.js");
  for (const id of ["TF-000000","TF-000001","TF-100000","TF-999999"]) {
    const m=qr(id);
    assert.equal(m.length,21);
    assert.ok(m.every(row=>row.length===21&&row.every(v=>typeof v==="boolean")));
  }
  assert.throws(()=>qr("TF-1"));assert.throws(()=>qr("TF-100000 NAME"));
});

test("single optional serial field derives ownership in actual registration script",async()=>{
  const vm=require("node:vm"),fs=require("node:fs"),path=require("node:path");
  const source=fs.readFileSync(path.join(__dirname,"../register.js"),"utf8");
  const html=fs.readFileSync(path.join(__dirname,"../register.html"),"utf8");
  assert.doesNotMatch(html,/name="owns"/);
  assert.match(html,/name="serial"[^>]+pattern="\[0-9\]\{1,3\}"/);
  const elements={},get=id=>elements[id]??={hidden:false,textContent:"",append(){},scrollIntoView(){},
    getContext(){return {fillRect(){}};}};
  get("form").elements={name:{value:"TEST ALPHA"},city:{value:""},age:{value:""},serial:{value:""},consent:{checked:true}};
  const calls=[],qrPayloads=[];
  const ctx=vm.createContext({document:{getElementById:get,querySelectorAll:()=>[],createElement:()=>({})},
    location:{search:"",hash:"",pathname:"/register.html"},URLSearchParams,localStorage:{getItem:()=>"a".repeat(64)},
    fetch:async(path,options)=>{if(!options.method)return {ok:true,json:async()=>({enabled:path==="/api/participant-register"})};
      const body=JSON.parse(options.body);if(body.action==="recover")return {ok:false,status:404};calls.push(body.profile);
      return {ok:true,json:async()=>({participant:{...normalizeProfile(body.profile),id:"TF-000001"}})};},
    trapfanQR:id=>{qrPayloads.push(id);return [[true]];}});
  await vm.runInContext(source,ctx);
  const submit=()=>get("form").onsubmit({preventDefault(){}});
  await submit();assert.equal(calls[0].ownsTfgun,false);assert.equal(calls[0].gunSerial,null);
  assert.equal(get("id").textContent,"ID 1");assert.equal(qrPayloads[0],"TF-000001");
  get("edit").onclick();get("form").elements.serial.value="007";await submit();
  assert.equal(calls[1].ownsTfgun,true);assert.equal(calls[1].gunSerial,"007");
  get("edit").onclick();get("form").elements.serial.value="7X";await submit();assert.equal(calls.length,2);
});
test("registration explains diacritic normalization and has a visible nonshrinking consent checkbox and real logo",()=>{
  const fs=require("node:fs"),path=require("node:path");
  const html=fs.readFileSync(path.join(__dirname,"../register.html"),"utf8");
  assert.match(html,/letter-hint[^>]*data-t="letterHint"/);
  assert.match(html,/Čiūdai → CIUDAI/);
  assert.equal((html.match(/src="\/assets\/trapfan-header-logo\.webp"/g)||[]).length,2);
  assert.match(html,/\.check input\[type="checkbox"\]\{flex:0 0 26px;width:26px;height:26px/);
  assert.match(html,/--orange:#ff883f/);
  const p=normalizeProfile({...profile,name:"Čiūdai",city:"Būtingė"});
  assert.equal(p.name,"CIUDAI");assert.equal(p.city,"BUTINGE");
});

test("English link from profile starts registration in English and retains language",async()=>{
  const vm=require("node:vm"),fs=require("node:fs"),path=require("node:path");
  const source=fs.readFileSync(path.join(__dirname,"../register.js"),"utf8");
  const elements={},get=id=>elements[id]??={hidden:false,textContent:"",append(){}};
  const document={documentElement:{},getElementById:get,querySelectorAll:()=>[],createElement:()=>({})};
  await vm.runInContext(source,vm.createContext({document,location:{search:"?demo=1&lang=en"},URLSearchParams}));
  assert.equal(document.documentElement.lang,"en");
  assert.equal(get("profile-link").href,"/me?lang=en");
  assert.equal(get("footer-docs").href,"/docs/index.html?lang=en");
  assert.equal(get("footer-tree").href,"/challenge.html?lang=en");
  get("lang").value="lt";get("lang").onchange();
  assert.equal(document.documentElement.lang,"lt");
  assert.equal(get("profile-link").href,"/me?lang=lt");
  assert.equal(get("footer-docs").href,"/docs/index.html?lang=lt");
  assert.equal(get("footer-tree").href,"/challenge.html?lang=lt");
});

test("demo uses reserved zero and cannot collide with the new registry starting at ID 1",async()=>{
  const vm=require("node:vm"),fs=require("node:fs"),path=require("node:path");
  const source=fs.readFileSync(path.join(__dirname,"../register.js"),"utf8");
  const elements={},get=id=>elements[id]??={hidden:false,textContent:"",append(){},scrollIntoView(){},getContext(){return {fillRect(){}};}};
  get("form").elements={name:{value:"TEST ALPHA"},city:{value:""},age:{value:""},serial:{value:""},consent:{checked:true}};
  let qrCode;const ctx=vm.createContext({document:{getElementById:get,querySelectorAll:()=>[],createElement:()=>({})},location:{search:"?demo=1",hash:"",pathname:"/register.html"},URLSearchParams,trapfanQR:id=>{qrCode=id;return [[true]];}});
  await vm.runInContext(source,ctx);await get("form").onsubmit({preventDefault(){}});
  assert.equal(get("id").textContent,"ID 0 · DEMO");assert.equal(qrCode,"TF-000000");
  const schema=fs.readFileSync(path.join(__dirname,"../db/participants.sql"),"utf8");assert.match(schema,/START WITH 1 MINVALUE 1 MAXVALUE 999999 NO CYCLE/);assert.match(schema,/CREATE TABLE IF NOT EXISTS/);
});

test("owner card auto-recovers, edits optional age and card fields, cancels and preserves QR",async()=>{
  const vm=require("node:vm"),fs=require("node:fs");
  const source=fs.readFileSync(require("node:path").join(__dirname,"../register.js"),"utf8");
  const elements={},get=id=>elements[id]??={hidden:false,textContent:"",append(){},scrollIntoView(){},getContext(){return {fillRect(){}};}};
  const e=get("form").elements={name:{value:""},city:{value:""},age:{value:""},serial:{value:""},consent:{checked:false}};
  const calls=[],qrs=[];let row={id:"TF-100001",name:"TEST",city:"VILNIUS",age:31,ownsTfgun:true,gunSerial:"003"};
  const token="b".repeat(64);
  await vm.runInContext(source,vm.createContext({document:{getElementById:get,querySelectorAll:()=>[],createElement:()=>({})},
    location:{search:"",hash:"",pathname:"/register.html"},URLSearchParams,localStorage:{getItem:()=>token},
    fetch:async(path,options)=>{if(!options.method)return {ok:true,json:async()=>({enabled:path==="/api/participant-register"})};const body=JSON.parse(options.body);calls.push(body);
      if(body.action==="update")row={...normalizeProfile(body.profile),id:row.id};
      return {ok:true,json:async()=>({participant:row})};},trapfanQR:id=>{qrs.push(id);return [[true]];}}));
  assert.equal(calls[0].action,"recover");assert.equal(get("fields").hidden,true);assert.equal(get("edit").hidden,false);
  get("edit").onclick();assert.equal(e.age.value,"31");assert.equal(e.serial.value,"003");
  e.age.value="32";e.name.value="new nick";e.city.value="Kaunas";e.serial.value="7";
  await get("form").onsubmit({preventDefault(){}});
  assert.equal(calls[1].action,"update");assert.equal(calls[1].token,token);assert.equal(row.age,32);assert.equal(row.name,"NEW NICK");assert.equal(row.city,"KAUNAS");assert.equal(row.gunSerial,"007");
  get("edit").onclick();e.age.value="";await get("form").onsubmit({preventDefault(){}});assert.equal(row.age,null);
  get("edit").onclick();e.name.value="CANCEL";get("cancel").onclick();assert.equal(calls.length,3);assert.equal(e.name.value,"NEW NICK");
  assert.deepEqual(qrs,["TF-100001","TF-100001","TF-100001"]);assert.equal(get("id").textContent,"ID 100001");
});
test("update API only edits recovery-authenticated participant, no insert or historical writes",async()=>{
  const vm=require("node:vm"),fs=require("node:fs"),path=require("node:path");
  const token="c".repeat(64),hash=hashToken(token),queries=[];
  let row={id:100001,name:"OLD",city:"",age:31,owns_tfgun:false,gun_serial:null};
  class Client{async connect(){} async end(){} async query(sql,args){
    queries.push({sql,args});assert.match(sql,/^UPDATE public\.tf_participants SET name=\$2,city=\$3,age=\$4,owns_tfgun=\$5,gun_serial=\$6 WHERE recovery_hash=\$1 RETURNING id, name, city, age, owns_tfgun, gun_serial$/);
    if(args[0]!==hash)return {rowCount:0,rows:[]};row={...row,name:args[1],city:args[2],age:args[3],owns_tfgun:args[4],gun_serial:args[5]};return {rowCount:1,rows:[row]};
  }}
  const module={exports:{}},env={VERCEL_ENV:"preview",TF_PARTICIPANT_REGISTRATION_ENABLED:"1",DATABASE_URL:"mock"};
  const source=fs.readFileSync(path.join(__dirname,"../api/participant-register.js"),"utf8");
  vm.runInNewContext(source,{module,process:{env},console,require:x=>x==="pg"?{Client}:x.includes("compete-sync")?require("../lib/compete-sync.cjs"):require("../lib/participant-registration.cjs")});
  async function send(body,origin="https://preview.example"){const out={setHeader(){},status(s){this.code=s;return this;},json(v){this.body=v;return this;}};
    await module.exports({method:"POST",headers:{host:"preview.example",origin,"content-type":"application/json"},body},out);return out;}
  const update={action:"update",token,profile:{...profile,age:32}};
  let r=await send(update);assert.equal(r.code,200);assert.equal(r.body.participant.id,"TF-100001");assert.equal(row.age,32);
  r=await send({...update,profile:{...profile,age:null}});assert.equal(r.code,200);assert.equal(row.age,null);
  r=await send({...update,token:"d".repeat(64)});assert.equal(r.code,404);
  r=await send({...update,token:"TF-100001"});assert.equal(r.code,400);
  r=await send({...update,id:"TF-100002"});assert.equal(r.code,400);
  r=await send({...update,profile:{...profile,id:"TF-100002"}});assert.equal(r.code,400);
  r=await send({...update,profile:{...profile,age:121}});assert.equal(r.code,400);
  r=await send(update,"https://wrong.example");assert.equal(r.code,403);
  env.VERCEL_ENV="production";r=await send(update);assert.equal(r.code,503);
  assert.equal(queries.length,3);assert.equal(row.id,100001);
});

test("recovered card opens the unified editor when the result-profile pilot is available",async()=>{
  const vm=require("node:vm"),fs=require("node:fs"),path=require("node:path");
  const source=fs.readFileSync(path.join(__dirname,"../register.js"),"utf8");
  const elements={},get=id=>elements[id]??={hidden:false,textContent:"",append(){},scrollIntoView(){},getContext(){return {fillRect(){}};}};
  get("form").elements={name:{value:""},city:{value:""},age:{value:""},serial:{value:""},consent:{checked:false}};
  const calls=[],token="a".repeat(64);
  await vm.runInContext(source,vm.createContext({document:{getElementById:get,querySelectorAll:()=>[],createElement:()=>({})},
    location:{search:"",hash:"",pathname:"/register.html"},URLSearchParams,localStorage:{getItem:()=>token},
    fetch:async(path,options)=>{if(!options.method)return {ok:true,json:async()=>({enabled:true})};calls.push(JSON.parse(options.body));return {ok:true,json:async()=>({participant:{id:"TF-100001",name:"TEST",city:"",age:null,gunSerial:null}})};},
    trapfanQR:()=>[[true]]}));
  assert.equal(get("open-profile").hidden,false);assert.equal(get("open-profile").href,"/me?lang=lt");assert.equal(get("edit").hidden,true);
  assert.equal(get("recover").hidden,true);assert.equal(get("extras").hidden,false);assert.equal(calls.length,1);
});


test("explicit competition profile QR is bounded and legacy ID QR remains unchanged",()=>{
  const qr=require("../assets/participant-qr.js");
  const p={id:"TF-123456",name:"TEST PLAYER",city:"PALANGA",age:64,gunSerial:"000"};
  assert.equal(qr.profilePayload(p),"TFP1|TF-123456|TEST PLAYER|PALANGA|64|000");
  assert.equal(qr.profilePayload({...p,city:null,age:null,gunSerial:null}),"TFP1|TF-123456|TEST PLAYER|||");
  assert.equal(qr.profilePayload({...p,name:"ABCDEFGHIJKLMNOPQRST",city:"ABCDEFGHIJKLMNOPQRST",age:120,gunSerial:"999"}).length,64);
  assert.equal(qr.profile(p).length,37);
  assert.equal(qr(p.id).length,21);
  for(const bad of [{age:121},{gunSerial:"1000"},{name:"A|B"},{city:"x"},{id:"TF-12345X"}])assert.throws(()=>qr.profilePayload({...p,...bad}));
});


test("TFP2 optional preset, category and club reference are bounded",()=>{
  const qr=require("../assets/participant-qr.js");
  const p={id:"TF-123456",name:"TEST PLAYER",city:"PALANGA",age:64,gunSerial:"000",avatar:"robot"};
  assert.equal(qr.profilePayload(p),"TFP2|TF-123456|TEST PLAYER|PALANGA|64|000|13|||");
  const full={...p,name:"ABCDEFGHIJKLMNOPQRST",city:"ABCDEFGHIJKLMNOPQRST",age:120,avatar:"vampire",gender:"female",clubId:"1234567890abcdef",clubName:"ABCDEFGHIJKLMNOPQRST"};
  assert.equal(qr.profilePayload(full).length,107);
  assert.equal(qr.profile(full).length,45);
  assert.equal(qr.profile(p).length,37);
  for(const bad of [{avatar:"invalid"},{gender:"invalid"},{clubName:"CLUB"},{clubId:"0000000000000000",clubName:"CLUB"}])assert.throws(()=>qr.profilePayload({...p,...bad}));
});
