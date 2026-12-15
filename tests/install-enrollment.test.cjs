"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const {generateKeyPairSync,createHash,sign}=require("node:crypto");
const I=require("../lib/install-enrollment.cjs");
const P=require("../lib/install-proof.cjs");
const A=require("../api/admin-install-enroll.js");
const {hashToken}=require("../lib/participant-registration.cjs");
const hardware="020102030405",device=hardware.toLowerCase(),session="1".repeat(64),stepUp="2".repeat(64);
const kp=generateKeyPairSync("ec",{namedCurve:"prime256v1"});
const der=kp.publicKey.export({format:"der",type:"spki"});
const sha256=createHash("sha256").update(der).digest("hex"),keyId=sha256.slice(0,8).toUpperCase();
const request={hardware,number:102,stepUp};
const reserve=I.parse({action:"reserve",...request});
const challenge=I.parse({action:"challenge",...request,keyId,publicDer:der.toString("hex"),sha256});
function fixture(){
  const state={numbers:[],devices:[],keys:[],challenge:null,expired:false};
  const calls=[];
  const db={query:async(sql,args=[])=>{
    calls.push(sql);
    let rows=[],rowCount=0;
    if(sql.startsWith("LOCK TABLE")){}
    else if(sql.includes("LEFT JOIN public.tf_install_numbers"))rows=state.devices.filter(d=>!state.numbers.some(n=>n.device===d.device&&n.state!=="RESERVED"));
    else if(sql.includes("LEFT JOIN public.tf_result_devices"))rows=state.numbers.filter(n=>n.state==="REGISTERED"&&!state.devices.some(d=>d.device===n.device));
    else if(sql.startsWith("SELECT number,device,state"))rows=state.numbers.filter(n=>n.number===args[0]||n.device===args[1]);
    else if(sql.startsWith("SELECT number,state"))rows=state.numbers.filter(n=>n.device===args[0]);
    else if(sql.startsWith("SELECT 1 FROM public.tf_result_devices")||sql.startsWith("SELECT enabled,school_id"))rows=state.devices.filter(d=>d.device===args[0]);
    else if(sql.startsWith("SELECT device,key_id"))rows=state.keys.filter(k=>k.device===args[0]||k.public_der.equals(args[1]));
    else if(sql.startsWith("INSERT INTO public.tf_install_numbers"))state.numbers.push({number:args[0],device:args[1],state:"RESERVED"});
    else if(sql.startsWith("INSERT INTO public.tf_install_challenges")){
      const [device,nonce,session_hash,key_id,public_der,sha256]=args;
      state.challenge={device,nonce,session_hash,key_id,public_der,sha256,consumed:false};
    }else if(sql.startsWith("SELECT c.device")){
      const c=state.challenge,n=state.numbers.find(n=>n.device===c?.device);
      if(c&&c.nonce===args[0]&&c.session_hash===args[1]&&!state.expired&&!c.consumed&&n?.state==="RESERVED")
        rows=[{...c,number:n.number}];
    }else if(sql.startsWith("UPDATE public.tf_install_challenges")){
      const c=state.challenge;
      if(c&&c.nonce===args[0]&&c.session_hash===args[1]&&!state.expired&&!c.consumed){c.consumed=true;rowCount=1;}
    }else if(sql.startsWith("INSERT INTO public.tf_result_devices"))state.devices.push({device:args[0],enabled:true,school_id:null});
    else if(sql.startsWith("INSERT INTO public.tf_result_keys"))state.keys.push({device:args[0],key_id:args[1],public_der:args[2],enabled:true});
    else if(sql.startsWith("UPDATE public.tf_install_numbers")){
      const n=state.numbers.find(n=>n.device===args[0]&&n.number===args[1]&&n.state==="RESERVED");
      if(n){n.state="REGISTERED";rowCount=1;}
    }else assert.fail("Unexpected SQL: "+sql);
    return {rows,rowCount:rows.length||rowCount};
  }};
  return {state,db,calls};
}
function signed(nonce,number=102){
  const signature=sign("sha256",P.payload(hardware,number,keyId,nonce),{key:kp.privateKey,dsaEncoding:"ieee-p1363"}).toString("hex");
  return I.parse({action:"complete",nonce,signature,stepUp});
}
const rejects=(fn,code)=>assert.rejects(fn,e=>e.code===code);
test("write config fails closed and requires separate step-up",()=>{
  const env={VERCEL_ENV:"preview",DATABASE_URL:"mock",TF_ADMIN_ENABLED:"1",TF_ADMIN_ID:"42",
    TF_ADMIN_ROOT_HASH:hashToken("a".repeat(64)),TF_ADMIN_ORIGIN:"https://preview.example",
    TF_ADMIN_INSTALL_WRITE:"1",TF_ADMIN_INSTALL_LEDGER_READY:"1",TF_ADMIN_INSTALL_STEPUP_HASH:hashToken(stepUp)};
  assert.ok(A.stepUpMatches(stepUp,A.config(env)));
  assert.equal(A.stepUpMatches("a".repeat(64),A.config(env)),false);
  for(const patch of [{VERCEL_ENV:"production"},{TF_ADMIN_INSTALL_WRITE:"0"},{TF_ADMIN_INSTALL_LEDGER_READY:"0"},{TF_ADMIN_INSTALL_STEPUP_HASH:env.TF_ADMIN_ROOT_HASH}])
    assert.equal(A.config({...env,...patch}),null);
  assert.throws(()=>I.parse({action:"reserve",...request,number:0}));
  assert.throws(()=>I.parse({action:"reserve",...request,extra:true}));
});
test("reserve -> challenge -> valid proof; replay and reactivation refused",async()=>{
  const {db,state}=fixture();
  await rejects(()=>I.execute(db,challenge,session),"reservation_conflict");
  assert.equal((await I.execute(db,reserve,session)).status,"RESERVED");
  assert.equal((await I.execute(db,reserve,session)).status,"RESERVED");
  await rejects(()=>I.execute(db,{...reserve,device:"020102030406"},session),"reservation_conflict");
  await rejects(()=>I.execute(db,{...reserve,number:103},session),"reservation_conflict");
  const a=await I.execute(db,challenge,session);
  const b=await I.execute(db,challenge,session);
  assert.notEqual(a.nonce,b.nonce);
  await rejects(()=>I.execute(db,signed(a.nonce),session),"challenge_invalid");
  await rejects(()=>I.execute(db,signed(b.nonce),"3".repeat(64)),"challenge_invalid");
  await rejects(()=>I.execute(db,signed(b.nonce,103),session),"proof_invalid");
  assert.equal(state.devices.length,0);
  assert.equal(state.challenge.consumed,false);
  state.expired=true;
  await rejects(()=>I.execute(db,signed(b.nonce),session),"challenge_invalid");
  state.expired=false;
  const result=await I.execute(db,signed(b.nonce),session);
  assert.equal(result.status,"REGISTERED");
  assert.equal(result.installComplete,false);
  assert.equal(state.numbers[0].state,"REGISTERED");
  assert.equal(state.keys.length,1);
  assert.equal(state.challenge.consumed,true);
  await rejects(()=>I.execute(db,signed(b.nonce),session),"challenge_invalid");
  await rejects(()=>I.execute(db,reserve,session),"registry_conflict");
  await rejects(()=>I.execute(db,challenge,session),"reservation_conflict");
});
test("unmapped legacy registry and duplicate DER stop enrollment",async()=>{
  const {db,state}=fixture();
  state.devices.push({device:"020102030406",enabled:false,school_id:null});
  await rejects(()=>I.execute(db,reserve,session),"ledger_incomplete");
  state.numbers.push({number:101,device:"020102030406",state:"LEGACY"});
  await I.execute(db,reserve,session);
  state.keys.push({device:"020102030406",key_id:1,public_der:der,enabled:false});
  await rejects(()=>I.execute(db,challenge,session),"registry_conflict");
});
