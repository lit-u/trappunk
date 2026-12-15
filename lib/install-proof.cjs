"use strict";
// This pure verifier is not an enrollment endpoint. The caller must issue,
// persist, expire and atomically consume a random challenge bound to the
// authorized admin session, reserved serial and exact public key.
const {randomBytes,createHash,createPublicKey,verify}=require("node:crypto");
const DOMAIN="TRAPFAN-INSTALL-PROOF-V1";
function payload(hardware,number,keyId,nonce){
  if(typeof hardware!=="string"||!/^[0-9A-F]{12}$/.test(hardware)||
     hardware==="000000000000"||(parseInt(hardware.slice(0,2),16)&1)||
     !Number.isInteger(number)||number<1||number>999999999||
     typeof keyId!=="string"||!/^[0-9A-F]{8}$/.test(keyId)||
     keyId==="00000000"||keyId==="FFFFFFFF"||
     typeof nonce!=="string"||!/^[0-9A-F]{64}$/.test(nonce)||nonce==="0".repeat(64))
    throw Error("invalid_install_proof_context");
  return Buffer.from([DOMAIN,hardware,String(number).padStart(9,"0"),keyId,nonce].join(":"),"ascii");
}
function newNonce(){return randomBytes(32).toString("hex").toUpperCase();}
function verifyProof({hardware,number,keyId,nonce,publicDer,sha256,signature}){
  try{
    if(typeof publicDer!=="string"||!/^[0-9a-f]{182}$/.test(publicDer)||
       typeof sha256!=="string"||!/^[0-9a-f]{64}$/.test(sha256)||
       typeof signature!=="string"||!/^[0-9a-f]{128}$/.test(signature))return false;
    const der=Buffer.from(publicDer,"hex");
    const digest=createHash("sha256").update(der).digest("hex");
    if(digest!==sha256||digest.slice(0,8).toUpperCase()!==keyId)return false;
    const key=createPublicKey({key:der,format:"der",type:"spki"});
    if(key.asymmetricKeyType!=="ec"||key.asymmetricKeyDetails?.namedCurve!=="prime256v1"||
       !key.export({format:"der",type:"spki"}).equals(der))return false;
    return verify("sha256",payload(hardware,number,keyId,nonce),
      {key,dsaEncoding:"ieee-p1363"},Buffer.from(signature,"hex"));
  }catch{return false;}
}
module.exports={payload,newNonce,verifyProof};
