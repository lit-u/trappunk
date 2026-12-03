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
    fetch:async(path,options)=>{if(!options.method)return {ok:true,json:async()=>({enabled:true})};
      const body=JSON.parse(options.body);calls.push(body.profile);
      return {ok:true,json:async()=>({participant:{...normalizeProfile(body.profile),id:"TF-000001"}})};},
    trapfanQR:id=>{qrPayloads.push(id);return [[true]];}});
  await vm.runInContext(source,ctx);
  const submit=()=>get("form").onsubmit({preventDefault(){}});
  await submit();assert.equal(calls[0].ownsTfgun,false);assert.equal(calls[0].gunSerial,null);
  assert.equal(get("id").textContent,"ID 1");assert.equal(qrPayloads[0],"TF-000001");
  get("form").elements.serial.value="007";await submit();
  assert.equal(calls[1].ownsTfgun,true);assert.equal(calls[1].gunSerial,"007");
  get("form").elements.serial.value="7X";await submit();assert.equal(calls.length,2);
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
