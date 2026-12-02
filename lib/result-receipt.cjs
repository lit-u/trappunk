"use strict";
const {createHash,createPublicKey,verify}=require("node:crypto");
const {hashToken,normalizeProfile}=require("./participant-registration.cjs");
class ReceiptError extends Error {
  constructor(code,status=400){super(code);this.code=code;this.status=status;}
}
const fail=(code,status)=>{throw new ReceiptError(code,status);};
const PILOT=0xffffffff;
function decode(token){
  if(typeof token!=="string"||! /^[A-Za-z0-9_-]{131}$/.test(token))fail("invalid_qr");
  const raw=Buffer.from(token,"base64url");
  if(raw.length!==98||raw.toString("base64url")!==token)fail("invalid_qr");
  const p=raw.subarray(0,34);
  const h=p[3]>>>4,c=p[3]&15,program=p[4],device=p.subarray(5,11).toString("hex");
  const keyId=p.readUInt32BE(11),attempt=p.readUInt32BE(15),start=p.readUInt32BE(19),end=p.readUInt32BE(23);
  if(p[0]!==84||p[1]!==82||p[2]!==1||h<1||h>3||c<1||c>2||program<1||program>10||
      device==="000000000000"||!keyId||!attempt||!start||end<=start||(p[33]&63))fail("invalid_qr");
  const outcomes=Array.from({length:25},(_,i)=>(p[27+(i>>2)]>>>(6-2*(i%4)))&3);
  if(outcomes.includes(0))fail("invalid_qr");
  const first=outcomes.filter(x=>x===1).length,second=outcomes.filter(x=>x===2).length;
  return {payload:p,signature:raw.subarray(34),device,keyId,attempt,start,end,h,c,program,outcomes,first,second,score:first+second};
}
function authenticate(x,der){
  if(x.keyId===PILOT)fail("test_only",403);
  let key;
  try { key=createPublicKey({key:der,format:"der",type:"spki"}); } catch {fail("untrusted",403);}
  if(key.asymmetricKeyType!=="ec"||key.asymmetricKeyDetails?.namedCurve!=="prime256v1"||
     !verify("sha256",x.payload,{key,dsaEncoding:"ieee-p1363"},x.signature))fail("untrusted",403);
  return {...x,proofId:createHash("sha256").update(x.payload).digest("hex")};
}
const view=x=>({h:x.h,c:x.c,program:x.program,score:x.score,first:x.first,second:x.second,
  miss:25-x.score,outcomes:x.outcomes.slice(),start:Number(x.start),end:Number(x.end),duration:Number(x.end)-Number(x.start)});
const userView=m=>m?{name:m.name,id:"TF-"+String(m.id).padStart(6,"0")}:null;
function credential(value,required=false){
  if(value==null&&!required)return null;
  try{return hashToken(value);}catch{fail("profile_required",400);}
}
function nickname(value,consent){
  try{return normalizeProfile({name:value,city:"",age:null,ownsTfgun:false,consent}).name;}
  catch{fail("invalid_nickname",400);}
}
// The DB adapter owns the transaction and row locks. Identity never comes from
// the QR, display name, player id, or editable school/class fields.
async function inspect(db,token,recoveryToken){
  const decoded=decode(token);
  if(decoded.keyId===PILOT)return {kind:"test",verified:false,result:view(decoded),profile:null};
  const key=await db.key(decoded.device,decoded.keyId);
  if(!key)fail("untrusted",403);
  const x=authenticate(decoded,key.public_der);
  const hash=credential(recoveryToken);
  const member=hash?await db.member(hash):null;
  return {kind:"result",verified:true,result:view(x),school:!!key.school_id,
    profile:member?await db.profile(member):null};
}
async function loadProfile(db,recoveryToken){
  const member=await db.member(credential(recoveryToken,true));
  if(!member)fail("profile_required",404);
  return {profile:await db.profile(member)};
}
async function claim(db,body){
  const raw=decode(body.token);
  if(raw.keyId===PILOT)fail("test_only",403);
  const key=await db.key(raw.device,raw.keyId);
  if(!key)fail("untrusted",403);
  const proof=authenticate(raw,key.public_der);
  // A standalone result is not a trusted timestamp; retain the device claim.
  const hash=credential(body.recoveryToken,true);
  let member=await db.member(hash);
  if(!member){
    // School devices require an adult-managed enrollment in the SAME registry;
    // a QR possession or nickname must never grant school membership.
    if(key.school_id)fail("school_enrollment",403);
    if(typeof body.nickname!=="string")fail("profile_required",404);
    member=await db.createMember(hash,nickname(body.nickname,body.consent));
  }
  let school=null;
  if(key.school_id){
    school=await db.enrollment(member.id,key.school_id);
    if(!school)fail("school_enrollment",403);
  }
  const created=await db.insertAttempt(proof,member,school);
  const saved=await db.attempt(proof.device,proof.attempt);
  if(!saved||Number(saved.participant_id)!==Number(member.id)||saved.proof_id!==proof.proofId||
     (saved.school_id??null)!==(school?.school_id??null))fail("already_claimed",409);
  return {kind:"saved",verified:true,created,result:view(proof),profile:await db.profile(member)};
}
module.exports={decode,authenticate,inspect,claim,loadProfile,view,userView,ReceiptError,PILOT};
