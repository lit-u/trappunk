"use strict";
const {test}=require("node:test");
const assert=require("node:assert/strict");
const {generateKeyPairSync,sign}=require("node:crypto");
const {decode,authenticate,inspect,claim,loadProfile,updateProfile,loadPublicProfile,normalizeSettings,PILOT}=require("../lib/result-receipt.cjs");
const {withTransaction}=require("../lib/result-receipt-db.cjs");
const handler=require("../api/result-receipt.js");
const keys=generateKeyPairSync("ec",{namedCurve:"prime256v1"});
const wrong=generateKeyPairSync("ec",{namedCurve:"prime256v1"});
const der=keys.publicKey.export({format:"der",type:"spki"});
const a="a".repeat(64),b="b".repeat(64);
function make({keyId=1,attempt=10,h=2,c=2,program=3,key=keys.privateKey,mutate=()=>{},localSeries,seriesSerial=1}={}){
  const p=Buffer.alloc(localSeries===undefined?34:42);p.write("TR");p[2]=localSeries===undefined?1:2;p[3]=h*16+c;p[4]=program;
  Buffer.from("010203040506","hex").copy(p,5);
  p.writeUInt32BE(keyId,11);p.writeUInt32BE(attempt,15);
  p.writeUInt32BE(1796200300,19);p.writeUInt32BE(1796200397,23);
  for(let i=0;i<25;i++)p[27+(i>>2)]|=(i<18?1:i<21?2:3)<<(6-2*(i%4));
  if(localSeries!==undefined){p.writeUInt32BE(seriesSerial,34);p.writeUInt32BE(localSeries,38);}
  mutate(p);
  return Buffer.concat([p,sign("sha256",p,{key,dsaEncoding:"ieee-p1363"})]).toString("base64url");
}
function memory({school=null,known=true}={}){
  const members=new Map(),attempts=new Map(),enrolled=new Set();
  return {members,attempts,enrolled,key:async(d,k)=>known&&d==="010203040506"&&(k===1||k===2)?{public_der:der,school_id:school}:null,
    seriesSerial:async()=>({serial:1}),
    member:async h=>members.get(h)||null,
    async createMember(h,name){if(!members.has(h))members.set(h,{id:members.size+1,name});return members.get(h);},
    enrollment:async(id,s)=>enrolled.has(id)&&s===school?{school_id:s,class_code:"4A"}:null,
    async insertAttempt(p,m,s){const id=p.device+":"+p.attempt;if(attempts.has(id))return false;
      attempts.set(id,{participant_id:m.id,school_id:s?.school_id??null,proof_id:p.proofId,p});return true;},
    attempt:async(d,n)=>attempts.get(d+":"+n),
    async profile(m){const history=[...attempts.values()].filter(r=>r.participant_id===m.id).map(r=>r.p.score);
      return {id:"TF-"+m.id,name:m.name,history};}
  };
}
const body=(token,recoveryToken=a)=>({token,recoveryToken,nickname:"TEST ALPHA",consent:true});
test("canonical signed 25-target receipt",()=>{
  const x=authenticate(decode(make()),der);
  assert.equal(x.score,21);assert.equal(x.first,18);assert.equal(x.second,3);
  assert.equal(x.end-x.start,97);assert.equal(x.h,2);assert.equal(x.c,2);assert.equal(x.program,3);
  assert.equal(x.proofId.length,64);
});
test("each of 98 modified bytes is rejected",()=>{
  const raw=Buffer.from(make(),"base64url");
  for(let i=0;i<raw.length;i++){const changed=Buffer.from(raw);changed[i]^=1;
    assert.throws(()=>authenticate(decode(changed.toString("base64url")),der),undefined,"byte "+i);}
});
test("malformed fields, signature, canonical token, wrong curve/key rejected",()=>{
  for(const opt of [{h:0},{c:3},{program:11},{attempt:0},{keyId:0},{mutate:p=>p[33]|=1},{mutate:p=>p[27]&=63},
    {mutate:p=>p.writeUInt32BE(0,23)}])assert.throws(()=>decode(make(opt)));
  assert.throws(()=>decode(make()+"="));assert.throws(()=>decode("a".repeat(130)));
  assert.throws(()=>authenticate(decode(make({key:wrong.privateKey})),der),{code:"untrusted"});
});
test("reserved pilot can display decoded data, never authenticate or claim",async()=>{
  const token=make({keyId:PILOT});const db=new Proxy({},{get(){throw Error("DB accessed");}});
  const r=await inspect(db,token,a);assert.equal(r.kind,"test");assert.equal(r.verified,false);assert.equal(r.profile,null);assert.equal(r.result.outcomes.length,25);
  await assert.rejects(claim(db,body(token)),{code:"test_only"});
});
test("unknown device key rejected; explicit consent required",async()=>{
  await assert.rejects(inspect(memory({known:false}),make(),a),{code:"untrusted"});
  const db=memory();await assert.rejects(claim(db,{...body(make()),consent:false}),{code:"invalid_nickname"});
  assert.equal(db.attempts.size,0);
});
test("one credential, one player, repeated scans idempotent, rotation cannot reassign",async()=>{
  const db=memory(),token=make();
  const first=await claim(db,body(token));assert.equal(first.created,true);assert.equal(first.profile.name,"TEST ALPHA");
  assert.equal((await claim(db,body(token))).created,false);
  assert.equal((await claim(db,body(make({attempt:11}),a))).profile.id,first.profile.id);
  assert.equal((await loadProfile(db,a)).profile.history.length,2);
  assert.equal(db.members.size,1);
  await assert.rejects(claim(db,body(token,b)),{code:"already_claimed"});
  await assert.rejects(claim(db,body(make({keyId:2}),b)),{code:"already_claimed"});
  assert.equal(db.attempts.size,2);
});
test("school enrollment requires approved existing identity",async()=>{
  const db=memory({school:"demo-school"}),token=make();
  await assert.rejects(claim(db,body(token)),{code:"school_enrollment"});
  const {hashToken}=require("../lib/participant-registration.cjs");
  const m=await db.createMember(hashToken(a),"TEST ALPHA");
  await assert.rejects(claim(db,body(token)),{code:"school_enrollment"});
  db.enrolled.add(m.id);
  assert.equal((await claim(db,body(token))).created,true);
  assert.equal([...db.attempts.values()][0].school_id,"demo-school");
  assert.equal(db.members.size,1);
});
test("responses do not expose credentials, device IDs, proof or public keys",async()=>{
  const db=memory(),token=make();await claim(db,body(token));
  const result=JSON.stringify(await inspect(db,token,a));
  for(const secret of [a,token,"010203040506","public_der","signature","proofId","payload"])assert.ok(!result.includes(secret));
});
test("transaction commits or rolls back",async()=>{
  const calls=[],client={query:async q=>{calls.push(q);return {rows:[]};}};
  assert.equal(await withTransaction(client,async()=>7),7);assert.deepEqual(calls,["BEGIN","COMMIT"]);
  calls.length=0;await assert.rejects(withTransaction(client,async()=>{throw Error("failure");}));
  assert.deepEqual(calls,["BEGIN","ROLLBACK"]);
});
async function call(body,headers={},method="POST"){
  const req={method,body,headers:{host:"preview.example.invalid",origin:"https://preview.example.invalid","content-type":"application/json",...headers}};
  const res={headers:{},setHeader(k,v){this.headers[k]=v;},status(n){this.code=n;return this;},json(x){this.data=x;return this;}};
  return handler(req,res);
}
test("HTTP gate defaults closed; pilot display has no DB; no origin denied",async()=>{
  const old=process.env.TF_RESULT_RECEIPTS_ENABLED;delete process.env.TF_RESULT_RECEIPTS_ENABLED;
  try{
    const token=make({keyId:PILOT});
    assert.equal((await call({action:"inspect",token})).data.verified,false);
    assert.equal((await call({action:"claim",token})).code,403);
    assert.equal((await call({action:"claim",...body(make())})).code,503);
    assert.equal((await call({action:"inspect",token},{origin:"https://foreign.example.invalid"})).code,403);
    assert.equal((await call({action:"inspect",token},{origin:""})).code,403);
    assert.equal((await call(null,{},"GET")).data.enabled,false);
  }finally{if(old===undefined)delete process.env.TF_RESULT_RECEIPTS_ENABLED;else process.env.TF_RESULT_RECEIPTS_ENABLED=old;}
});
test("production remains disabled even with explicit preview flag",async()=>{
  const old={...process.env};
  try{
    process.env.VERCEL_ENV="production";process.env.TF_RESULT_RECEIPTS_ENABLED="1";process.env.DATABASE_URL="not-used";
    assert.equal((await call({action:"claim",...body(make())})).code,503);
    assert.equal((await call(null,{},"GET")).data.enabled,false);
  }finally{for(const key of ["VERCEL_ENV","TF_RESULT_RECEIPTS_ENABLED","DATABASE_URL"]){if(old[key]===undefined)delete process.env[key];else process.env[key]=old[key];}}
});

// Execute the actual browser script with the same minimal DOM approach as
// the existing results tests. Real visual/phone review remains a preview task.
function runPage(search,hash="",fetch=()=>{throw Error("unexpected network");},stored=null,preferences=new Map(),pathname="/result.html"){
  const vm=require("node:vm"),fs=require("node:fs"),path=require("node:path");
  class E {
    constructor(){this.children=[];this._text="";this.classList={toggle(){},add(){}};this.dataset={};this.value="";}
    set textContent(s){this._text=String(s);this.children=[];}
    get textContent(){return this._text+this.children.map(e=>e.textContent).join("");}
    setAttribute(k,v){this[k]=v;}
    removeAttribute(k){delete this[k];}
    getContext(){return {fillRect(){}};}
    add(e){this.children.push(e);}
    focus(){this.focused=true;}
    append(...e){this.children.push(...e);} replaceChildren(...e){this.children=e;}
  }
  const elements={},get=id=>elements[id]??=new E(),writes=[],qrPayloads=[];
  const ctx=vm.createContext({document:{getElementById:get,createElement:()=>new E(),querySelectorAll:()=>[],documentElement:{setAttribute(k,v){this[k]=v;}}},
    location:{search,hash,pathname},history:{replaceState(...x){writes.push(x);}},
    localStorage:{getItem:k=>k==="trapfan-participant-recovery-v1"?stored:preferences.get(k)||null,setItem(k,v){
      if(!k.startsWith("trapfan-profile-skin-v1:")&&!k.startsWith("trapfan-profile-avatar-v1:"))throw Error("unexpected storage write");
      preferences.set(k,v);
    }},
    URLSearchParams,structuredClone,fetch,Intl,Option:class extends E{constructor(text,value){super();this.textContent=text;this.value=value;}},ProfileAgeGroups:require("../assets/profile-age-groups.js"),ProfileCountries:require("../assets/profile-countries.js"),ProfileLocations:require("../assets/profile-locations.js"),TrapfanRecords:require("../assets/records-model.js"),TrapResultView:require("../assets/result-view.js"),trapfanQR:id=>{qrPayloads.push(id);return [[true]];}});
  const ready=vm.runInContext(fs.readFileSync(path.join(__dirname,"../result.js"),"utf8"),ctx);
  return {get,ready,writes,root:ctx.document.documentElement,preferences,qrPayloads};
}
test("demo displays fictional profile; save updates record once; language toggles, no network/storage",async()=>{
  const {get,ready}=runPage("?demo=1");
  await ready;
  assert.equal(get("score").textContent,"21");assert.ok(get("records").children.some(r=>r.children[2].textContent==="19"));assert.equal(get("player-id").textContent,"ID 1 · DEMO");
  assert.equal(get("claim").hidden,false);
  assert.equal(get("targets").children.length,25);
  assert.equal(get("targets").children.filter(c=>c.className==="target first").length,18);
  assert.equal(get("targets").children.filter(c=>c.className==="target second").length,3);
  assert.equal(get("targets").children.filter(c=>c.className==="target miss").length,4);
  assert.equal(get("badges").children.filter(c=>c.className==="achievement earned").length,1);
  assert.equal(get("record-celebration").hidden,false);
  await get("claim").onsubmit({preventDefault(){}});
  assert.ok(get("records").children.some(r=>r.children[2].textContent==="21"));assert.equal(get("history").children.filter(r=>r.className==="series-row").length,4);
  assert.equal(get("claim").hidden,true);
  assert.equal(get("badges").children.filter(c=>c.className==="achievement earned").length,3);
  assert.match(get("record-message").textContent,/NAUJAS ASMENINIS REKORDAS/);
  await get("claim").onsubmit({preventDefault(){}});assert.equal(get("history").children.filter(r=>r.className==="series-row").length,4);
  get("lang").onclick();assert.match(get("saved").textContent,/DEMO/);
});
test("compact badges appear after verified records and history, within achievements",()=>{
  const html=require("node:fs").readFileSync(require("node:path").join(__dirname,"../result.html"),"utf8");
  const section=html.slice(html.indexOf('id="panel-achievements"'),html.indexOf('id="panel-charts"'));
  assert.ok(section.indexOf('id="records"')>=0);
  assert.ok(section.indexOf('id="records"')<section.indexOf('id="history"'));
  assert.ok(section.indexOf('id="history"')<section.indexOf('id="collection"'));
  assert.match(section,/id="badges" class="badges"/);
  assert.doesNotMatch(section,/collectionHint/);
});
test("pilot page displays test warning with no save or fabricated profile",async()=>{
  const token=make({keyId:PILOT});let requests=0;
  const {get,ready,writes}=runPage("","#p="+token,async(url,o)=>{
    requests++;assert.equal(url,"/api/result-receipt");
    assert.equal(JSON.parse(o.body).token,token);
    return {ok:true,json:()=>inspect(null,token)};
  });
  await ready;assert.equal(requests,1);assert.equal(get("score").textContent,"21");
  assert.match(get("badge").textContent,/NEPATVIRTINTA/);assert.equal(get("claim").hidden,true);
  assert.equal(get("profile").hidden,true);assert.equal(get("record-celebration").hidden,true);assert.equal(get("targets").children.length,25);assert.equal(writes.length,0);
});
test("existing-profile receipt assigns to existing player only after explicit save",async()=>{
  const token=make(),calls=[];
  const p={name:"TEST ALPHA",id:"TF-100000",history:[],best:[]};
  const {get,ready,writes}=runPage("","#p="+token,async(url,o)=>{
    const req=JSON.parse(o.body);calls.push(req);assert.equal(req.recoveryToken,a);
    const data={result:{h:2,c:2,program:3,score:21,first:18,second:3,miss:4,duration:97},verified:true,profile:p};
    return {ok:true,json:async()=>req.action==="inspect"?{...data,kind:"result"}:{...data,kind:"saved",created:true}};
  },a);
  await ready;assert.equal(calls.length,1);assert.match(get("owner").textContent,/TEST ALPHA/);
  await get("claim").onsubmit({preventDefault(){}});
  assert.equal(calls.length,2);assert.equal(calls[1].action,"claim");assert.equal(calls[1].nickname,undefined);
  assert.equal(get("claim").hidden,true);assert.equal(writes.length,1);
});
test("all six H/C presets display their established category name and keep the code",async()=>{
  for(const [h,c,name] of [[1,1,"MASTER"],[1,2,"PRO"],[2,1,"FAN"],[2,2,"FAN"],[3,1,"FUNNY"],[3,2,"FUNNY"]]){
    const token=make({keyId:PILOT,h,c});
    const {get,ready}=runPage("","#p="+token,async()=>({ok:true,json:()=>inspect(null,token)}));
    await ready;
    assert.equal(get("category").textContent,name);
    assert.equal(get("preset").textContent,"H"+h+"C"+c);
    assert.equal(get("category").dataset.category,name);
  }
  const {get,ready}=runPage("?demo=1");await ready;
  assert.match(get("records").textContent,/FAN.*H2C2/);
  assert.match(get("records").textContent,/PRO.*H1C2/);
  assert.match(get("history").textContent,/FAN.*H2C2/);
});
test("five design skins are age-neutral, presentation-only, and persist for the same profile",async()=>{
  const preferences=new Map(),{get,ready,root}=runPage("?demo=1","",undefined,null,preferences);
  await ready;assert.equal(root["data-skin"],"play");
  const history=get("history").textContent,records=get("records").textContent,badges=get("badges").textContent;
  for(const name of ["master","pro","fan","funny","play"]){
    get("skin").value=name;get("skin").onchange();
    assert.equal(root["data-skin"],name);assert.equal(get("category").textContent,"FAN");
    assert.equal(get("preset").textContent,"H2C2");assert.equal(get("score").textContent,"21");
    assert.equal(get("history").textContent,history);assert.equal(get("records").textContent,records);
    assert.equal(get("badges").textContent,badges);
  }
  get("skin").value="master";get("skin").onchange();
  const next=runPage("?demo=1","",undefined,null,preferences);await next.ready;
  assert.equal(next.root["data-skin"],"master");
  assert.equal(preferences.size,1);assert.equal(preferences.get("trapfan-profile-skin-v1:demo"),"master");
  assert.equal(next.get("records").textContent,records);
  next.get("skin").value="not-a-skin";next.get("skin").onchange();assert.equal(next.root["data-skin"],"play");
});
test("skin preferences are isolated by participant ID and do not read the demo preference",async()=>{
  const pref=new Map([["trapfan-profile-skin-v1:demo","master"]]);
  const open=id=>runPage("","",async()=>({ok:true,json:async()=>({profile:{name:"TEST",id,history:[],best:[]}})}),a,pref);
  const x=open("TF-100000");await x.ready;assert.equal(x.root["data-skin"],"play");
  x.get("skin").value="fan";x.get("skin").onchange();
  const y=open("TF-100001");await y.ready;assert.equal(y.root["data-skin"],"play");
  const again=open("TF-100000");await again.ready;assert.equal(again.root["data-skin"],"fan");
});
test("avatar selection remembers only that participant's preference in this browser",async()=>{
  const pref=new Map();
  const open=id=>runPage("","",async()=>({ok:true,json:async()=>({profile:{name:"TEST",id,history:[],best:[]}})}),a,pref);
  const x=open("TF-100000");await x.ready;
  assert.equal(x.get("avatar-art")["data-avatar"],"silhouette");
  for(const name of ["punk","goth","emo","neon","diva","witch","rockabilly","grandpa","professor","alien","robot","vampire","ghost"]){
    x.get("avatar-select").value=name;x.get("avatar-select").onchange();
    assert.equal(x.get("avatar-art")["data-avatar"],name);
  }
  const y=open("TF-100001");await y.ready;assert.equal(y.get("avatar-art")["data-avatar"],"silhouette");
  const again=open("TF-100000");await again.ready;assert.equal(again.get("avatar-art")["data-avatar"],"ghost");
  again.get("avatar-select").value="bad";again.get("avatar-select").onchange();
  assert.equal(again.get("avatar-art")["data-avatar"],"silhouette");
  const demo=runPage("?demo=1","",undefined,null,pref);await demo.ready;
  demo.get("avatar-select").value="goth";demo.get("avatar-select").onchange();
  assert.equal(pref.get("trapfan-profile-avatar-v1:demo"),"goth");
  assert.equal(pref.get("trapfan-profile-avatar-v1:TF-100000"),"silhouette");
  const anon=runPage("");await anon.ready;assert.equal(anon.get("avatar-select").disabled,true);
});
test("owner profile settings validate explicit privacy and allowed values",()=>{
  const valid={handle:"  Test-Nick ",skin:"fan",avatar:"punk",isPublic:true};
  assert.deepEqual(normalizeSettings(valid),{...valid,handle:"test-nick"});
  for(const partial of [{handle:"a"},{handle:"a/b"},{handle:"@test"},{handle:""},{skin:"bad"},{avatar:"https://bad"},{isPublic:"true"}])
    assert.throws(()=>normalizeSettings({...valid,...partial}));
  assert.deepEqual(normalizeSettings({...valid,handle:"",isPublic:false}),{handle:null,skin:"fan",avatar:"punk",isPublic:false});
});
test("private profile writes require credential; duplicate handle reports conflict",async()=>{
  const writes=[],m={id:1,name:"TEST PLAYER"};
  const db={member:async h=>h===require("../lib/participant-registration.cjs").hashToken(a)?m:null,
    savedHandle:async()=>null,nickBaseline:async()=>{throw Error("unexpected rename");},updateSettings:async(member,s)=>writes.push([member,s]),profile:async()=>({name:"TEST",settings:writes.at(-1)?.[1]})};
  const prefs={recoveryToken:a,handle:"untrusted-address",skin:"play",avatar:"goth",isPublic:false,participantId:2};
  await assert.rejects(updateProfile(db,{...prefs,recoveryToken:b}),{code:"profile_required"});
  assert.equal(writes.length,0);
  assert.equal((await updateProfile(db,prefs)).profile.settings.handle,"test-player");
  assert.equal(writes[0][0].id,1);
  db.updateSettings=async()=>{throw Object.assign(Error(),{code:"23505",constraint:"tf_profile_preferences_handle_key"});};
  await assert.rejects(updateProfile(db,prefs),{code:"handle_taken",status:409});
  db.updateSettings=async()=>{throw Object.assign(Error(),{code:"23505",constraint:"tf_profile_handles_reserved"});};
  await assert.rejects(updateProfile(db,prefs),{code:"handle_reserved",status:409});
  db.updateSettings=async()=>{throw Object.assign(Error(),{code:"23514",constraint:"tf_profile_handle_change_limit"});};
  await assert.rejects(updateProfile(db,prefs),{code:"handle_limit",status:409});
  db.updateSettings=async()=>{throw Object.assign(Error(),{code:"23505",constraint:"tf_profile_handle_registry_pkey"});};
  await assert.rejects(updateProfile(db,prefs),{code:"handle_taken",status:409});
});
test("public profile explicitly strips private fields, private handle returns 404",async()=>{
  const db={publicProfile:async h=>h==="some-nick"?{id:1,name:"PRIVATE",handle:h,skin:"fan",avatar:"punk",
    history:[{end:123}],best:[{h:2,c:2,program:3,score:21,series:1,device:"secret",end:123}]}:null};
  const r=await loadPublicProfile(db,"SOME-NICK");
  assert.deepEqual(r,{profile:{handle:"some-nick",settings:{skin:"fan",avatar:"punk"},country:null,best:[{h:2,c:2,program:3,score:21,series:1}]}});
  await assert.rejects(loadPublicProfile(db,"not-public"),{code:"public_not_found",status:404});
});
test("server settings override local preferences; owner submits exact change",async()=>{
  const requests=[];
  const p={name:"TEST",id:"TF-100000",handleChangesRemaining:3,card:{city:"VILNIUS",age:31,gunSerial:"003"},history:[],best:[],settings:{handle:"test-old",skin:"pro",avatar:"goth",isPublic:false}};
  const {get,ready,root,preferences,qrPayloads}=runPage("","",async(url,o)=>{
    const req=JSON.parse(o.body);requests.push(req);
    return {ok:true,json:async()=>({profile:req.action==="profile"?p:{...p,handleChangesRemaining:2,name:req.card.name.toUpperCase(),card:{city:req.card.city,ageGroup:req.card.ageGroup,gunSerial:req.card.gunSerial},settings:{handle:req.card.name.toLowerCase(),skin:req.skin,avatar:req.avatar,isPublic:req.isPublic}}})};
  },a,new Map([["trapfan-profile-skin-v1:TF-100000","master"]]),"/me");
  await ready;assert.equal(root["data-skin"],"pro");assert.equal(get("avatar-art")["data-avatar"],"goth");
  assert.equal(get("profile-tabs").hidden,false);assert.equal(get("panel-profile").hidden,true);assert.equal(get("panel-achievements").hidden,false);
  get("tab-profile").onclick();assert.equal(get("panel-profile").hidden,false);assert.equal(get("panel-achievements").hidden,true);
  assert.equal(get("handle-quota").textContent,"Liko Nick pakeitimų: 3 / 12 mėn.");assert.equal(get("handle-quota").hidden,false);
  assert.equal(get("card-name").value,"TEST");assert.equal(get("card-city").value,"VILNIUS");assert.equal(get("card-age-group").value,"");assert.equal(get("card-serial").value,"003");
  get("card-name").value="Benino";get("card-name").oninput();get("card-age-group").value="22+";get("public-toggle").checked=true;
  get("skin").value="funny";get("skin").onchange();get("avatar-select").value="punk";get("avatar-select").onchange();
  get("lang").onclick();assert.equal(get("handle").textContent,"trapfan.com/@benino");
  await get("profile-settings").onsubmit({preventDefault(){}});
  assert.deepEqual(requests[1],{action:"updateProfile",recoveryToken:a,isPublic:true,skin:"funny",avatar:"punk",shareGallery:true,shareSeriesLabel:true,card:{name:"Benino",city:"VILNIUS",ageGroup:"22+",gunSerial:"003",gender:null,country:null,countryPublic:false}});
  assert.equal(get("public-link").href,"/@benino");assert.equal(get("public-link").hidden,false);assert.equal(get("member-card").hidden,false);assert.equal(get("handle-quota").textContent,"Nick changes remaining: 2 / 12 months");assert.equal(get("member-qr-name").textContent,"BENINO");assert.equal(get("member-qr-id").textContent,"ID 100000");assert.deepEqual(qrPayloads,["TF-100000"]);assert.equal(get("profile-nick").textContent,"BENINO");assert.equal(get("panel-profile").hidden,false);get("tab-achievements").onclick();assert.equal(get("panel-profile").hidden,true);assert.equal(get("panel-achievements").hidden,false);
  assert.equal(preferences.get("trapfan-profile-skin-v1:TF-100000"),"master");
});
test("public route ignores demo, fragment, and owner credential; no settings or private history",async()=>{
  const calls=[];
  const {get,ready,root,preferences}=runPage("?demo=1","#p=secret",async(url,o)=>{
    calls.push(JSON.parse(o.body));
    return {ok:true,json:async()=>({profile:{handle:"test-public",settings:{skin:"master",avatar:"robot"},best:[]}})};
  },a,new Map(),"/@test-public");
  await ready;assert.deepEqual(calls,[{action:"publicProfile",handle:"test-public"}]);
  assert.equal(root["data-skin"],"master");assert.equal(get("profile-nick").textContent,"@test-public");
  for(const id of ["skin-picker","avatar-picker","player-id","private-history","profile-settings","current","no-profile","member-card","profile-tabs","panel-profile"])assert.equal(get(id).hidden,true,id);
  await get("profile-settings").onsubmit({preventDefault(){}});assert.equal(calls.length,1);assert.equal(preferences.size,0);
});

test("single authenticated profile update validates card fields and preserves immutable member identity",async()=>{
  const m={id:100001,name:"TEST",city:"",age:null,gun_serial:null},calls=[];
  const db={member:async(h,lock)=>h===require("../lib/participant-registration.cjs").hashToken(a)&&lock?m:null,
    savedHandle:async()=>null,nickBaseline:async()=>{},updateSettings:async(member,s)=>calls.push(["settings",member.id,s]),
    updateCard:async(member,p)=>{calls.push(["card",member.id,p]);return {...member,name:p.name,city:p.city,age:p.age,gun_serial:p.gunSerial};},
    profile:async(member)=>({id:member.id,name:member.name,card:{age:member.age,city:member.city,gunSerial:member.gun_serial},history:[17]})};
  const prefs={recoveryToken:a,handle:"benino",skin:"pro",avatar:"punk",isPublic:true,card:{name:"Benino",city:"Šventoji",age:64,gunSerial:"7",id:2}};
  const r=await updateProfile(db,prefs);assert.deepEqual(r.profile,{id:100001,name:"BENINO",card:{age:64,city:"SVENTOJI",gunSerial:"007"},history:[17]});
  assert.equal(calls[0][1],100001);assert.equal(calls[1][1],100001);assert.equal(calls[0][2].handle,"benino");
  await assert.rejects(updateProfile(db,{...prefs,recoveryToken:b}),{code:"profile_required"});
  await assert.rejects(updateProfile(db,{...prefs,card:{...prefs.card,age:121}}),{code:"invalid_card"});
  assert.equal(calls.length,2);
  db.updateSettings=async()=>{throw Object.assign(Error(),{code:"23505",constraint:"tf_profile_handles_reserved"});};
  await assert.rejects(updateProfile(db,{...prefs,card:{...prefs.card,name:"admin"}}),{code:"handle_reserved"});
  assert.equal(calls.length,2);
});
test("private card controls hidden for public view; visible checkbox uses theme text and nonshrinking target",()=>{
  const fs=require("node:fs"),path=require("node:path");
  const html=fs.readFileSync(path.join(__dirname,"../result.html"),"utf8"),css=fs.readFileSync(path.join(__dirname,"../assets/result-profile.css"),"utf8");
  assert.match(html,/class="agreement public-agreement"><input id="public-toggle"/);
  assert.match(css,/\.profile-settings \.public-agreement span\{color:var\(--ink\)\}/);
  assert.match(css,/flex:0 0 24px;width:24px;height:24px/);
  assert.match(html,/<details class="player-card" id="member-card" hidden>/);
  assert.match(html,/<details class="card-extras">/);
});

test("14 original avatar options agree with allowlist and SVG selectors, retired avatars are unavailable",()=>{
  const fs=require("node:fs"),path=require("node:path");
  const read=p=>fs.readFileSync(path.join(__dirname,"..",p),"utf8");
  const html=read("result.html"),css=read("assets/result-profile.css");
  const picker=html.match(/<select id="avatar-select"[^>]*>([\s\S]*?)<\/select>/)[1];
  const ids=[...picker.matchAll(/<option value="([^"]+)"/g)].map(m=>m[1]);
  assert.deepEqual(ids,["silhouette","punk","goth","emo","ghost","neon","diva","witch","rockabilly","grandpa","professor","alien","robot","vampire"]);
  for(const avatar of ids){assert.match(html,new RegExp('class="avatar-art '+avatar+'"'));assert.ok(css.includes('#avatar-art[data-avatar="'+avatar+'"] .'+avatar));
    assert.equal(normalizeSettings({handle:"benino",skin:"play",avatar,isPublic:false}).avatar,avatar);}
  for(const avatar of ["owl","fox","clay","unknown"])assert.throws(()=>normalizeSettings({handle:"benino",skin:"play",avatar,isPublic:false}),{code:"invalid_settings"});
});
test("previous retired avatar preference falls back to silhouette without writing",async()=>{
  for(const avatar of ["owl","fox","clay"]){
    const p={name:"TEST",id:"TF-100000",history:[],best:[],settings:{handle:"benino",skin:"play",avatar,isPublic:false}};
    const {get,ready}=runPage("","",async()=>({ok:true,json:async()=>({profile:p})}),a);await ready;
    assert.equal(get("avatar-art")["data-avatar"],"silhouette");
  }
});

test("owner tabs default to achievements, preserve unsaved form, support keyboard and restore default on reload",async()=>{
  const p={name:"TEST",id:"TF-100000",history:[],best:[],card:{city:"",age:null,gunSerial:null},settings:{handle:"benino",skin:"play",avatar:"punk",isPublic:false}};
  const open=()=>runPage("","",async()=>({ok:true,json:async()=>({profile:p})}),a);
  const x=open();await x.ready;
  assert.equal(x.get("panel-achievements").hidden,false);assert.equal(x.get("panel-profile").hidden,true);assert.equal(x.get("tab-achievements")["aria-selected"],"true");
  x.get("tab-achievements").onkeydown({key:"ArrowRight",preventDefault(){}});assert.equal(x.get("tab-charts").focused,true);assert.equal(x.get("tab-charts").tabIndex,0);
  x.get("card-name").value="PENDING";
  x.get("tab-achievements").onclick();x.get("tab-profile").onclick();assert.equal(x.get("card-name").value,"PENDING");
  x.get("lang").onclick();assert.equal(x.get("panel-profile").hidden,false);
  const y=open();await y.ready;assert.equal(y.get("panel-profile").hidden,true);
  const demo=runPage("?demo=1");await demo.ready;assert.equal(demo.get("profile-tabs").hidden,false);assert.equal(demo.get("panel-achievements").hidden,false);
});


test("private QR history groups by real completion day and compact time",async()=>{const {get,ready}=runPage("?demo=1");await ready;const row=get("history").children.find(e=>e.className==="series-row");assert(row);assert.match(row.textContent,/\d{2}:\d{2}/);assert.match(get("history").textContent,/\d{4}-\d{2}-\d{2}/);});


test("nickname address is server-derived, first actual rename counts, appearance does not consume quota",async()=>{
 const m={id:1,name:"OLD NICK",city:"",age:null,gun_serial:null},calls=[];
 let saved="legacy-address";
 const db={member:async()=>m,savedHandle:async()=>saved,nickBaseline:async(member,previous)=>calls.push(["baseline",previous]),
  updateSettings:async(member,s)=>{calls.push(["settings",s.handle]);saved=s.handle;},
  updateCard:async(member,p)=>{member.name=p.name;return member;},profile:async()=>({name:m.name,handle:saved})};
 const body={recoveryToken:a,handle:"arbitrary",skin:"fan",avatar:"alien",isPublic:true};
 await updateProfile(db,body);assert.deepEqual(calls,[["settings","legacy-address"]]);
 calls.length=0;await updateProfile(db,{...body,card:{name:"Naujas Nikas",city:"",age:null,gunSerial:null}});
 assert.deepEqual(calls,[["baseline","old-nick"],["settings","naujas-nikas"]]);
 calls.length=0;await updateProfile(db,{...body,skin:"funny"});assert.deepEqual(calls,[["settings","naujas-nikas"]]);
 await assert.rejects(updateProfile(db,{...body,card:{name:"AB",city:"",age:null,gunSerial:null}}),{code:"invalid_handle"});
});
test("public alias resolves canonical address; private alias is still hidden",async()=>{
 const {adapter}=require("../lib/result-receipt-db.cjs");let sql="";
 const tx=adapter({query:async(q)=>{sql=q;return {rows:[]};}});
 assert.equal(await tx.publicProfile("old-alias"),null);
 assert.match(sql,/tf_profile_handle_registry/);
 assert.match(sql,/p\.is_public/);
});


test("records show only the top 25-target record per category in fixed order; omit empty categories",async()=>{
 const best=[
  {h:3,c:2,program:7,score:25,series:1},
  {h:2,c:2,program:9,score:24,series:1},
  {h:1,c:2,program:6,score:11,series:1},
  {h:2,c:1,program:2,score:24,series:1},
  {h:1,c:2,program:3,score:20,series:1},
  {h:3,c:1,program:2,score:18,series:1},
  {h:2,c:2,program:1,score:18,series:1}];
 const profile={id:"TF-100000",name:"TEST",history:[],best,settings:{handle:"test-player",skin:"play",avatar:"silhouette",isPublic:false},card:{city:"",age:null,gunSerial:null}};
 const {get,ready}=runPage("","",async(url)=>({ok:true,json:async()=>url==="/api/training-profile"?{rows:[],stats:{count:7,average:20,best},isPublic:false}:{profile}}),a);
 await ready;
 const expected=["PROH1C2 · ISSF 320","FANH2C1 · ISSF 224","FUNNYH3C2 · ISSF 725"];
 assert.deepEqual(get("records").children.map(r=>r.children.slice(0,3).map(c=>c.textContent).join("")),expected);
 get("tab-charts").onclick();assert.equal(get("panel-charts").hidden,false);
});


test("owner form uses 1–8 latest dated scores per category, not personal best or import order",async()=>{
 const fan=Array.from({length:10},(_,i)=>({h:2,c:2,program:3,score:10+i,end:1796200300+i*60}));
 const pro={h:1,c:2,program:3,score:21,end:1796200400};
 const rows=[{h:2,c:2,program:3,score:25,day:"2026-12-04"},fan[9],pro,...fan.slice(0,9),{h:1,c:2,program:3,score:25}];
 const best=[{h:2,c:2,program:3,score:25,series:11},{h:1,c:2,program:3,score:25,series:2}];
 const trainingRows=rows.map(({end,...r})=>({...r,endedAt:end?new Date(end*1000).toISOString():null}));
 const profile={id:"TF-100000",name:"TEST",history:rows,best,settings:{handle:"test-player",skin:"play",avatar:"silhouette",isPublic:false},card:{}};
 const x=runPage("","",async(url)=>({ok:true,json:async()=>url==="/api/training-profile"?{rows:trainingRows,stats:{count:rows.length,average:20,best},isPublic:false}:{profile}}),a);
 await x.ready;
 const check=id=>{const [p,f]=x.get(id).children;assert.equal(p.children[3].children[0].textContent,"84%");assert.equal(f.children[3].children[0].textContent,"62%");assert.deepEqual(f.children[4].children[1].children.map(c=>c.textContent),["19","18","17","16","15","14","13","12"]);};
 check("records");x.get("tab-charts").onclick();assert.equal(x.get("panel-charts").hidden,false);
});


test("demographics are optional, validated, independently clearable and do not consume Nick quota",async()=>{
  const {normalizeDemographics}=require("../lib/result-receipt.cjs");
  const genderField=require("node:fs").readFileSync(require("node:path").join(__dirname,"../result.html"),"utf8").match(/<select id="card-gender">([\s\S]*?)<\/select>/)[1];
  assert.deepEqual([...genderField.matchAll(/<option value="([^"]*)"/g)].map(m=>m[1]),["","male","female"]);
  const member={gender:"female",country_code:"LT",country_public:true};
  assert.deepEqual(normalizeDemographics({},{}),{gender:null,country:null,countryPublic:false});
  assert.deepEqual(normalizeDemographics({},member),{gender:"female",country:"LT",countryPublic:true});
  assert.deepEqual(normalizeDemographics({gender:null,country:null},member),{gender:null,country:null,countryPublic:false});
  assert.throws(()=>normalizeDemographics({country:"ZZ"},member),{code:"invalid_card"});
  assert.throws(()=>normalizeDemographics({gender:"anything"},member),{code:"invalid_card"});
  assert.throws(()=>normalizeDemographics({gender:"other"},member),{code:"invalid_card"});
  assert.equal(normalizeDemographics({gender:"male"},member).gender,"male");
  assert.equal(normalizeDemographics({gender:"female"},member).gender,"female");
  assert.equal(normalizeDemographics({gender:null},member).gender,null);
  assert.throws(()=>normalizeDemographics({countryPublic:"true"},member),{code:"invalid_card"});
  const calls=[];
  const db={member:async()=>({...member,id:7,name:"TEST"}),savedHandle:async()=>"test",
    nickBaseline:async()=>{throw Error("quota should not be used");},updateSettings:async()=>{},
    updateCard:async(m,p)=>{calls.push(p);return m;},profile:async m=>({id:m.id})};
  const prefs={recoveryToken:a,skin:"pro",avatar:"punk",isPublic:false,card:{name:"TEST",city:"VILNIUS",age:null,gunSerial:null,gender:"male",country:"LT",countryPublic:true}};
  assert.deepEqual(await updateProfile(db,prefs),{profile:{id:7}});
  assert.equal(calls[0].countryPublic,false);assert.equal(calls[0].gender,"male");
});
test("public country filter validates country and exposes only explicit record projection",async()=>{
  const {loadPublicResults}=require("../lib/result-receipt.cjs");
  const db={publicResults:async country=>{assert.equal(country,"LT");return [{handle:"benino",h:1,c:2,program:3,score:23,series:2,gender:"male",age:42,id:7,city:"PRIVATE"}];}};
  assert.deepEqual(await loadPublicResults(db,"LT"),{country:"LT",results:[{handle:"benino",h:1,c:2,program:3,score:23,series:2}]});
  await assert.rejects(loadPublicResults(db,"ZZ"),{code:"invalid_country"});
  const countries=require("../assets/profile-countries.js");assert.equal(countries.codes.length,249);assert.equal(countries.flag("LT"),"🇱🇹");assert.equal(countries.name("LT","lt"),"Lietuva");
});
test("profile editor persists and clears optional fields, private flag visible to owner",async()=>{
  let p={name:"TEST",id:"TF-100000",handleChangesRemaining:3,card:{city:"VILNIUS",age:null,gunSerial:null,gender:null,country:null,countryPublic:false},history:[],best:[],settings:{handle:"test",skin:"play",avatar:"silhouette",isPublic:false}};
  const {get,ready}=runPage("","",async(url,o)=>{
    const req=JSON.parse(o.body);
    if(req.action==="updateProfile")p={...p,card:req.card,settings:{...p.settings,isPublic:req.isPublic}};
    return {ok:true,json:async()=>({profile:p})};
  },a,new Map(),"/me");
  await ready;assert.equal(get("card-country").children.length,250);assert.equal(get("profile-flag").hidden,true);
  get("tab-profile").onclick();get("card-country").value="LT";get("card-country").onchange();get("card-gender").value="female";get("card-age-group").value="22+";
  await get("profile-settings").onsubmit({preventDefault(){}});
  assert.equal(p.card.gender,"female");assert.equal(p.card.ageGroup,"22+");assert.equal(p.card.country,"LT");assert.equal(p.card.countryPublic,false);assert.equal(get("profile-flag").textContent,"🇱🇹");
  get("card-gender").value="";get("card-country").value="";get("card-country").onchange();get("card-age-group").value="";
  await get("profile-settings").onsubmit({preventDefault(){}});
  assert.equal(p.card.gender,null);assert.equal(p.card.ageGroup,null);assert.equal(p.card.country,null);assert.equal(get("profile-flag").hidden,true);
});

test("local city catalog offers country-qualified options, diacritics and country-only choices",()=>{
  const locations=require("../assets/profile-locations.js"),fs=require("node:fs"),path=require("node:path");
  const cities=q=>locations.cityResults(fs.readFileSync(path.join(__dirname,"../assets/profile-cities",locations.bucket(q)+".txt"),"utf8"),q,20);
  assert.ok(locations.cityResults(fs.readFileSync(path.join(__dirname,"../assets/profile-cities/p.txt"),"utf8"),"Pal",10,"LT").some(x=>x.city==="Palanga"&&x.code==="LT"));
  assert.ok(cities("Palanga").some(x=>x.city==="Palanga"&&x.code==="LT"));
  assert.ok(cities("Palermo").some(x=>x.city==="Palermo"&&x.code==="IT"));
  assert.ok(cities("Šventoji").some(x=>x.city==="Sventoji"&&x.label==="Šventoji"&&x.code==="LT"));
  assert.ok(cities("Springfield").some(x=>x.code==="US"));
  assert.ok(locations.countryResults("Lietuva","lt").some(x=>x.code==="LT"&&x.city===""));
  assert.ok(locations.countryResults("Lithuania","en").some(x=>x.code==="LT"));
  assert.equal(locations.bucket("P"),null);
  assert.equal(locations.cityValid("Šventoji"),true);
  assert.equal(locations.cityValid("x".repeat(21)),false);
});
test("combined location selection, country-only and manual edit preserve explicit privacy",async()=>{
  let p={name:"TEST",id:"TF-100000",handleChangesRemaining:3,card:{city:"VILNIUS",age:35,gunSerial:null,gender:null,country:null,countryPublic:false},history:[],best:[],settings:{handle:"test",skin:"play",avatar:"silhouette",isPublic:true}};
  const calls=[];
  const {get,ready}=runPage("","",async(url,o)=>{
    calls.push(url);
    if(url.startsWith("/assets/profile-cities/"))return {ok:true,text:async()=>"Palanga\tLT\nPalermo\tIT\nPalma\tES\n"};
    const req=JSON.parse(o.body);
    if(req.action==="updateProfile")p={...p,card:req.card};
    return {ok:true,json:async()=>({profile:p})};
  },a,new Map(),"/me");
  await ready;
  assert.equal(get("card-location").value,"VILNIUS");assert.equal(get("card-country").value,"");
  get("tab-profile").onclick();
  get("card-location").value="Pal";await get("card-location").oninput();
  assert.ok(get("location-options").children.length>=3);
  assert.ok(calls.includes("/assets/profile-cities/p.txt"));
  assert.ok(!calls.some(x=>x.includes("Pal")));
  const first=get("location-options").children.find(x=>x.textContent.includes("Palanga"));first.onclick();
  assert.equal(get("card-location").value,"Palanga, Lietuva");assert.equal(get("card-country").value,"LT");assert.equal(get("country-public").checked,false);
  await get("profile-settings").onsubmit({preventDefault(){}});
  assert.equal(p.card.city,"Palanga");assert.equal(p.card.country,"LT");assert.equal(p.card.countryPublic,false);
  get("card-location").value="Lietuva";await get("card-location").oninput();
  get("location-options").children.find(x=>x.textContent.includes("Tik šalis")).onclick();
  assert.equal(get("card-city").value,"");assert.equal(get("card-country").value,"LT");
  get("card-location").value="Nedidelis kaimas";await get("card-location").oninput();
  get("location-manual").onclick();get("card-country").value="LT";get("card-country").onchange();
  await get("profile-settings").onsubmit({preventDefault(){}});
  assert.equal(p.card.city,"Nedidelis kaimas");assert.equal(p.card.country,"LT");
  get("location-clear").onclick();await get("profile-settings").onsubmit({preventDefault(){}});
  assert.equal(p.card.city,"");assert.equal(p.card.country,null);
});

test("age group save/clear never infers or rewrites legacy age, rejects unsupported groups",async()=>{
  let m={id:100001,name:"TEST",city:"",age:31,age_group:null,gun_serial:null};
  const db={member:async()=>({...m}),savedHandle:async()=>"test",nickBaseline:async()=>{throw Error("unexpected quota change");},updateSettings:async()=>{},
    updateCard:async(member,p)=>{assert.equal(member.id,100001);assert.equal(p.age,31);m={...m,age_group:p.ageGroup};return m;},
    profile:async member=>({id:member.id,card:{ageGroup:member.age_group},history:[17]})};
  const body={recoveryToken:a,skin:"pro",avatar:"punk",isPublic:false,card:{name:"TEST",city:"",gunSerial:null}};
  for(const group of ["22+","60+",null]){
    assert.deepEqual(await updateProfile(db,{...body,card:{...body.card,ageGroup:group}}),{profile:{id:100001,card:{ageGroup:group},history:[17]}});
    assert.equal(m.age,31);
  }
  await assert.rejects(updateProfile(db,{...body,card:{...body.card,ageGroup:"33"}}),{code:"invalid_card"});
});

test("closed Preview registration cannot be bypassed via a signed QR claim",async()=>{
  const vm=require("node:vm"),fs=require("node:fs");
  const core=require("../lib/result-receipt.cjs"),{hashToken}=require("../lib/participant-registration.cjs");
  const db=memory(),env={VERCEL_ENV:"preview",DATABASE_URL:"mock",TF_RESULT_RECEIPTS_ENABLED:"1",TF_PARTICIPANT_REGISTRATION_ENABLED:"0"};
  const module={exports:{}};
  class Client{async connect(){}async end(){}}
  vm.runInNewContext(fs.readFileSync(require.resolve("../api/result-receipt.js"),"utf8"),{
    module,process:{env},require:x=>x==="pg"?{Client}:x==="../lib/result-receipt-db.cjs"?{withTransaction:async(client,fn)=>fn(db)}:require(x)
  });
  const callApi=async(payload)=>{
    const res={setHeader(){},status(n){this.code=n;return this;},json(data){this.data=data;return this;}};
    return module.exports({method:"POST",headers:{host:"preview.example",origin:"https://preview.example","content-type":"application/json"},body:payload},res);
  };
  const unknown=await callApi({action:"claim",...body(make())});
  assert.equal(unknown.code,404);assert.equal(unknown.data.error,"profile_required");
  assert.equal(db.members.size,0);assert.equal(db.attempts.size,0);
  await db.createMember(hashToken(a),"TEST ALPHA");
  const known=await callApi({action:"claim",...body(make())});
  assert.equal(known.code,200);assert.equal(known.data.verified,true);
  assert.equal(db.members.size,1);assert.equal(db.attempts.size,1);
});


test("v1/v2 coexist; signed local label, stable attempt ownership, repeated visible numbers",async()=>{
  const db=memory(),old=make({attempt:10}),fresh=make({attempt:11,localSeries:1});
  assert.equal((await claim(db,body(old))).result.seriesLabel,undefined);
  assert.equal((await inspect(db,fresh,a)).result.seriesLabel,"TFG001-1");
  assert.equal((await claim(db,body(fresh))).result.seriesLabel,"TFG001-1");
  assert.equal((await claim(db,body(fresh))).created,false);
  await assert.rejects(claim(db,body(fresh,b)),{code:"already_claimed"});
  await assert.rejects(claim(db,body(make({attempt:10,localSeries:1}))),{code:"already_claimed"});
  await assert.rejects(claim(db,body(make({attempt:11}))),{code:"already_claimed"});
  assert.equal((await claim(db,body(make({attempt:12,localSeries:1}),b))).result.seriesLabel,"TFG001-1");
  assert.equal(db.attempts.size,3);
  assert.equal([...db.attempts.values()][1].p.seriesLabel,"TFG001-1");
});
test("v2 serial mismatch, malformed metadata, tampering, reserved pilot",async()=>{
  const db=memory(),token=make({localSeries:1});
  await assert.rejects(inspect(db,make({localSeries:1,seriesSerial:2}),a),{code:"untrusted"});
  for(const opt of [{localSeries:0},{localSeries:11},{localSeries:1,seriesSerial:1000000000}])assert.throws(()=>decode(make(opt)));
  const bytes=Buffer.from(token,"base64url");
  for(let i=0;i<bytes.length;i++){const bad=Buffer.from(bytes);bad[i]^=1;assert.throws(()=>authenticate(decode(bad.toString("base64url")),der),undefined,"byte "+i);}
  assert.equal((await inspect(null,make({keyId:PILOT,localSeries:1}))).result.seriesLabel,undefined);
});

test("public sports projection is independently opt-in and strips private fields",async()=>{
 const raw={handle:"test-public",skin:"play",avatar:"punk",country:null,best:[],history:[{h:1,c:2,program:3,score:25,outcomes:Array(25).fill(1),end:123,device:"private",seriesLabel:"TFG001-2"}],charts:[{h:1,c:2,latest:190,best:195,series:9,private:"secret"}]};
 const get=async flags=>(await loadPublicProfile({publicProfile:async()=>({...raw,...flags})},"test-public")).profile;
 const no=await get({});assert.equal(no.history,undefined);assert.equal(no.charts,undefined);
 const history=await get({shareHistory:true});assert.deepEqual(history.history,[{h:1,c:2,program:3,score:25,outcomes:Array(25).fill(1)}]);assert.equal(history.charts,undefined);
 const labeled=await loadPublicProfile({publicProfile:async()=>({...raw,shareHistory:true,shareSeriesLabel:true,history:[{...raw.history[0],series_label:"TFG001-2"},{...raw.history[0],series_label:"<bad>"},{...raw.history[0],series_label:null}]})},"test-public");
 assert.equal(labeled.profile.history[0].seriesLabel,"TFG001-2");assert.equal(labeled.profile.history[1].seriesLabel,undefined);assert.equal(labeled.profile.history[2].seriesLabel,undefined);assert.equal(labeled.profile.history[0].device,undefined);assert.equal(labeled.profile.history[0].end,undefined);
 assert.equal(normalizeSettings({handle:"test-public",skin:"play",avatar:"punk",isPublic:true,shareGallery:true,shareSeriesLabel:true}).shareSeriesLabel,true);
 assert.equal(normalizeSettings({handle:"test-public",skin:"play",avatar:"punk",isPublic:false,shareGallery:true,shareSeriesLabel:true}).shareSeriesLabel,false);
 const charts=await get({shareCharts:true});assert.equal(charts.history,undefined);assert.deepEqual(charts.charts,[{h:1,c:2,latest:190,best:195,series:9}]);
 assert.equal(normalizeSettings({handle:"test-public",isPublic:false,skin:"play",avatar:"punk",shareHistory:true}).shareHistory,false);
 assert.throws(()=>normalizeSettings({handle:"test-public",isPublic:true,skin:"play",avatar:"punk",shareCharts:"true"}),{code:"invalid_settings"});
});

test("public sports cards show identical result strips and CHARTS without private controls",async()=>{
  const shared={handle:"test-public",settings:{skin:"master",avatar:"robot"},best:[],history:[{h:1,c:2,program:3,score:23,outcomes:[...Array(23).fill(1),3,3]}],charts:[{h:1,c:2,latest:183,best:190,series:10}]};
  const {get,ready}=runPage("","",async()=>({ok:true,json:async()=>({profile:shared})}),a,new Map(),"/@test-public");
  await ready;
  assert.equal(get("private-history").hidden,false);
  assert.equal(get("history").children.length,1);
  assert.equal(get("history").children[0].children[1].children.length,25);
  assert.equal(get("public-charts").hidden,false);
  assert.match(get("public-chart-overview").textContent,/183\/200/);
  assert.match(get("public-chart-overview").textContent,/190\/200/);
  assert.equal(get("profile-settings").hidden,true);
  assert.equal(get("my-charts").hidden,true);
});
test("restricted adult and youth share the same gated sports query; no consent means no history read",async()=>{
  const {adapter}=require("../lib/result-receipt-db.cjs");
  const history=Array.from({length:9},(_,i)=>({h:1,c:2,program:3,score:20+i%3,first_hits:20+i%3,second_hits:0,outcomes:Array(25).fill(1),ended_utc:1800000000-i*100}));
  for(const youth of [false,true])for(const shareHistory of [false,true])for(const shareCharts of [false,true]){
    const calls=[];
    const tx=adapter({query:async(sql,args)=>{
      calls.push(sql);
      if(sql.includes("information_schema.columns"))return {rows:[{ready:true}]};
      if(sql.includes("tf_profile_preferences p JOIN"))return {rows:sql.includes("m.age_group='15+'")!==youth?[]:[{participant_id:7,handle:"test-public",skin:"play",avatar:"punk",country:null,share_history:shareHistory,share_charts:shareCharts}]};
      if(sql.includes("MAX(score)"))return {rows:[]};
      if(sql.includes("ORDER BY ended_utc DESC"))return {rows:history};
      throw Error("unexpected query");
    }},{restricted:true,publicOwnerHash:"owner",publicQr:true,publicYouth:true});
    const p=(await loadPublicProfile(tx,"test-public")).profile;
    assert.equal(Array.isArray(p.history),shareHistory);
    assert.equal(Array.isArray(p.charts),shareCharts);
    assert.equal(calls.some(s=>s.includes("ORDER BY ended_utc DESC")),shareHistory||shareCharts);
    if(shareCharts){const c=p.charts.find(x=>x.h===1&&x.c===2);assert.equal(c.series,9);assert.equal(c.latest,167);assert.equal(c.best,169);}
    if(shareHistory)assert.equal(Object.hasOwn(p.history[0],"ended_utc"),false);
  }
});

test("single renewed public consent covers history, charts and gallery, without changing old consent silently",async()=>{
 const base={handle:"test-public",skin:"play",avatar:"punk",isPublic:true};
 assert.equal(Object.hasOwn(normalizeSettings(base),"shareGallery"),false);
 const on=normalizeSettings({...base,shareGallery:true});assert.equal(on.shareHistory,true);assert.equal(on.shareCharts,true);assert.equal(on.shareGallery,true);
 const off=normalizeSettings({...base,isPublic:false,shareGallery:true});assert.equal(off.shareHistory,false);assert.equal(off.shareCharts,false);assert.equal(off.shareGallery,false);
 assert.throws(()=>normalizeSettings({...base,shareGallery:"yes"}),{code:"invalid_settings"});
 const raw={handle:"test-public",skin:"play",avatar:"punk",best:[],photos:[{caption:"Sports",image:"YWJj",id:"private",created_at:123}]};
 const get=async flags=>(await loadPublicProfile({publicProfile:async()=>({...raw,...flags})},"test-public")).profile;
 assert.equal((await get({})).photos,undefined);
 assert.deepEqual((await get({shareGallery:true})).photos,[{caption:"Sports",image:"YWJj"}]);
});
test("legacy public profile must renew wider consent; public gallery has no editing controls",async()=>{
 const legacy={name:"TEST",id:"TF-100000",history:[],best:[],settings:{handle:"test-public",isPublic:true,skin:"play",avatar:"punk",shareHistory:true,shareCharts:true}};
 const owner=runPage("","",async()=>({ok:true,json:async()=>({profile:legacy})}),a,new Map(),"/me");
 await owner.ready;
 assert.equal(owner.get("public-toggle").checked,false);
 assert.equal(owner.get("public-renew-note").hidden,false);
 const viewer=runPage("","",async()=>({ok:true,json:async()=>({profile:{handle:"test-public",best:[],settings:{skin:"play",avatar:"punk"},photos:[{caption:"Sports moment",image:"YWJj"}]}})}),a,new Map(),"/@test-public");
 await viewer.ready;
 assert.equal(viewer.get("public-gallery").hidden,false);
 assert.match(viewer.get("public-photo-grid").textContent,/Sports moment/);
 assert.equal(viewer.get("profile-settings").hidden,true);
});
