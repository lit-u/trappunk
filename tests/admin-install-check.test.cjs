"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const {generateKeyPairSync,createHash}=require("node:crypto");
const {parse,inspect}=require("../api/admin-install-check.js");
const der=generateKeyPairSync("ec",{namedCurve:"prime256v1"}).publicKey.export({format:"der",type:"spki"});
const sha=createHash("sha256").update(der).digest("hex");
const input={hardware:"020102030405",keyId:sha.slice(0,8),publicDer:der.toString("hex"),sha256:sha};
const x=parse(input);
test("validate canonical P-256 DER and digest; refuse extra fields or invalid MAC",()=>{
  assert.equal(x.device,input.hardware);
  for(const patch of [{hardware:"010102030405"},{keyId:"00000000"},{sha256:"0".repeat(64)},
    {publicDer:"00".repeat(91)},{extra:true}])assert.throws(()=>parse({...input,...patch}));
});
test("registry lookup is read-only and fail closed",async()=>{
  const device={enabled:true,school_id:null};
  const key={device:x.device,key_id:String(x.id),public_der:der,enabled:true};
  const check=(devices,keys)=>inspect({query:async(sql,args)=>{
    assert.match(sql,/^SELECT /);
    assert.equal(args[0],x.device);
    return {rows:sql.includes("tf_result_devices")?devices:keys};
  }},x);
  assert.equal(await check([],[]),"UNREGISTERED");
  assert.equal(await check([device],[key]),"EXACT_ACTIVE_KEY");
  for(const [d,k] of [[[device],[]],[[],[key]],[[{...device,enabled:false}],[key]],
    [[{...device,school_id:"school"}],[key]],[[device],[{...key,enabled:false}]],
    [[device],[{...key,key_id:"0"}]],[[device],[key,{...key,device:"020102030406"}]],
    [[],[{...key,device:"020102030406"}]]]){
    assert.equal(await check(d,k),"CONFLICT");
  }
});
