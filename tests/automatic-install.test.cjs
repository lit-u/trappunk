"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),crypto=require("node:crypto");
const I=require("../lib/automatic-install.cjs"),P=require("../lib/install-proof.cjs"),A=require("../api/automatic-install.js");
const manifest="a".repeat(64),hardware="B81F3FC98FAB";
function fixture(){
 const {publicKey,privateKey}=crypto.generateKeyPairSync("ec",{namedCurve:"prime256v1"});
 const publicDer=publicKey.export({format:"der",type:"spki"}).toString("hex"),sha256=crypto.createHash("sha256").update(Buffer.from(publicDer,"hex")).digest("hex"),keyId=sha256.slice(0,8).toUpperCase();
 const report={device:hardware,serial:8,label:"TFG008",installedAtUtc:"2026-12-30T08:00:00+00:00",board:"Waveshare ESP32-S3 Touch LCD 3.49B V2",flashBytes:16777216,psramBytes:8388608,firmware:I.BASE,version:"V1.1",rtc:"TIME,OK,2026-12-30 08:00:00 UTC",key:{publicDer,sha256,keyId},packageManifestSha256:manifest,status:"LOCAL_INSTALL_PASS_SERVER_REGISTRATION_PENDING",checks:{package:"PASS",flashVerify:"PASS",identity:"PASS",rtc:"PASS",keyReadback:"PASS",reboot:"OPERATOR_CONFIRMED",factoryBatteryTouch:"OPERATOR_CONFIRMED",batteryGameplay:"PENDING",signedQrClaim:"PENDING"}};
 return {report,privateKey};
}
test("reserve and strict report",()=>{
 const {report}=fixture();
 assert.equal(I.parse({action:"reserve",hardware,number:8,manifest},manifest).serial,8);
 assert.equal(I.parse({action:"challenge",report},manifest).device,hardware.toLowerCase());
 for(const wrong of [{...report,serial:9},{...report,firmware:"x"},{...report,packageManifestSha256:"b".repeat(64)},{...report,key:{...report.key,sha256:"f".repeat(64)}},{...report,checks:{...report.checks,batteryGameplay:"PASS"}},{...report,privateKey:"secret"}])
  assert.throws(()=>I.parse({action:"challenge",report:wrong},manifest));
});
test("proof binds key, MAC, number and nonce",()=>{
 const {report,privateKey}=fixture(),nonce=P.newNonce();
 const x={hardware,number:8,nonce,...report.key};
 const signature=crypto.sign("sha256",P.payload(hardware,8,x.keyId,nonce),{key:privateKey,dsaEncoding:"ieee-p1363"}).toString("hex");
 assert.equal(P.verifyProof({...x,signature}),true);
 assert.equal(P.verifyProof({...x,signature,number:9}),false);
 assert.equal(P.verifyProof({...x,signature,nonce:P.newNonce()}),false);
});
test("Production and unauthorized requests never connect",async()=>{
 const token="1".repeat(64),other="2".repeat(64),hash=t=>crypto.createHash("sha256").update(t).digest("hex");
 const env={VERCEL_ENV:"preview",TF_AUTO_INSTALL_ENABLED:"1",TF_AUTO_INSTALL_LEDGER_READY:"1",TF_AUTO_INSTALL_DB_URL:"isolated",DATABASE_URL:"different",TF_AUTO_INSTALL_MANIFEST_SHA:manifest,TF_AUTO_INSTALL_TOKEN_HASH:hash(token),TF_AUTO_VIEW_TOKEN_HASH:hash(other)};
 let called=false;
 const run=async(e,body,auth)=>{
  const res={setHeader(){},status(s){this.s=s;return this;},json(){return this.s;}};
  return A.handler(e,()=>{called=true;throw Error();})({method:"POST",headers:{"content-type":"application/json",authorization:auth},body},res);
 };
 assert.equal(await run({...env,VERCEL_ENV:"production"},{action:"list"},"Bearer "+other),503);
 assert.equal(await run(env,{action:"list"},"Bearer "+token),403);
 assert.equal(await run(env,{action:"reserve",hardware,number:8,manifest},"Bearer "+other),403);
 assert.equal(called,false);
});
