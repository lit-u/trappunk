"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const {generateKeyPairSync,createHash,sign}=require("node:crypto");
const P=require("../lib/install-proof.cjs");
const keys=generateKeyPairSync("ec",{namedCurve:"prime256v1"});
const der=keys.publicKey.export({format:"der",type:"spki"});
const sha=createHash("sha256").update(der).digest("hex");
const ctx={hardware:"020102030405",number:102,keyId:sha.slice(0,8).toUpperCase(),
  nonce:"12".repeat(32),publicDer:der.toString("hex"),sha256:sha};
function signature(message,key=keys.privateKey){
  return sign("sha256",message,{key,dsaEncoding:"ieee-p1363"}).toString("hex");
}
const msg=P.payload(ctx.hardware,ctx.number,ctx.keyId,ctx.nonce);
const proof={...ctx,signature:signature(msg)};
test("fixed canonical payload and fresh random nonce",()=>{
  assert.equal(msg.toString("ascii"),"TRAPFAN-INSTALL-PROOF-V1:020102030405:000000102:"+ctx.keyId+":"+ctx.nonce);
  const a=P.newNonce(),b=P.newNonce();
  assert.match(a,/^[0-9A-F]{64}$/);assert.notEqual(a,b);
});
test("real P-256 possession proof and all identity/context changes rejected",()=>{
  assert.ok(P.verifyProof(proof));
  for(const patch of [{hardware:"020102030406"},{number:103},{nonce:"13".repeat(32)},
    {keyId:"FFFFFFFF"},{sha256:"0".repeat(64)},{publicDer:"00".repeat(91)},
    {signature:"00".repeat(64)},{number:0},{nonce:"0".repeat(64)}]){
    assert.equal(P.verifyProof({...proof,...patch}),false);
  }
  const other=generateKeyPairSync("ec",{namedCurve:"prime256v1"});
  assert.equal(P.verifyProof({...proof,signature:signature(msg,other.privateKey)}),false);
  assert.equal(P.verifyProof({...proof,signature:signature(Buffer.alloc(34))}),false);
});
