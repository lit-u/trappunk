"use strict";
const {createHash,createPublicKey,verify}=require("node:crypto");
const {normalizeProfile}=require("./participant-registration.cjs");
const {accessHash}=require("./profile-connect.cjs");
const countries=require("../assets/profile-countries.js");
const ageGroups=require("../assets/profile-age-groups.js");
class ReceiptError extends Error {
  constructor(code,status=400){super(code);this.code=code;this.status=status;}
}
const fail=(code,status)=>{throw new ReceiptError(code,status);};
const PILOT=0xffffffff;
function decode(token){
  if(typeof token!=="string"||! /^(?:[A-Za-z0-9_-]{131}|[A-Za-z0-9_-]{142})$/.test(token))fail("invalid_qr");
  const raw=Buffer.from(token,"base64url");
  const bytes=raw[2]===1?34:raw[2]===2?42:0;
  if(!bytes||raw.length!==bytes+64||raw.toString("base64url")!==token)fail("invalid_qr");
  const p=raw.subarray(0,bytes);
  const h=p[3]>>>4,c=p[3]&15,program=p[4],device=p.subarray(5,11).toString("hex");
  const keyId=p.readUInt32BE(11),attempt=p.readUInt32BE(15),start=p.readUInt32BE(19),end=p.readUInt32BE(23);
  if(p[0]!==84||p[1]!==82||h<1||h>3||c<1||c>2||program<1||program>10||
      device==="000000000000"||!keyId||!attempt||!start||end<=start||(p[33]&63))fail("invalid_qr");
  const outcomes=Array.from({length:25},(_,i)=>(p[27+(i>>2)]>>>(6-2*(i%4)))&3);
  if(outcomes.includes(0))fail("invalid_qr");
  const first=outcomes.filter(x=>x===1).length,second=outcomes.filter(x=>x===2).length;
  let metadata={};
  if(bytes===42){
    const seriesSerial=p.readUInt32BE(34),localSeries=p.readUInt32BE(38);
    if(seriesSerial>999999999||!localSeries||localSeries>attempt)fail("invalid_qr");
    metadata={seriesSerial,localSeries};
  }
  return {payload:p,signature:raw.subarray(bytes),device,keyId,attempt,start,end,h,c,program,outcomes,first,second,score:first+second,...metadata};
}
function authenticate(x,der){
  if(x.keyId===PILOT)fail("test_only",403);
  let key;
  try { key=createPublicKey({key:der,format:"der",type:"spki"}); } catch {fail("untrusted",403);}
  if(key.asymmetricKeyType!=="ec"||key.asymmetricKeyDetails?.namedCurve!=="prime256v1"||
     !verify("sha256",x.payload,{key,dsaEncoding:"ieee-p1363"},x.signature))fail("untrusted",403);
  return {...x,proofId:createHash("sha256").update(x.payload).digest("hex")};
}
// Only after signature verification, bind the signed display serial to an
// operator-managed registry entry. Never use a player's profile serial.
async function bindSeriesLabel(db,x){
  if(x.localSeries===undefined)return x;
  const record=await db.seriesSerial(x.device);
  if(!record||record.serial==null||Number(record.serial)!==x.seriesSerial)fail("untrusted",403);
  return {...x,seriesLabel:"TFG"+String(x.seriesSerial).padStart(3,"0")+"-"+x.localSeries};
}
const view=x=>({...(x.seriesLabel?{seriesLabel:x.seriesLabel}:{}),h:x.h,c:x.c,program:x.program,score:x.score,first:x.first,second:x.second,
  miss:25-x.score,outcomes:x.outcomes.slice(),start:Number(x.start),end:Number(x.end),duration:Number(x.end)-Number(x.start)});
const userView=m=>m?{name:m.name,id:"TF-"+String(m.id).padStart(6,"0")}:null;
function credential(value,required=false){
  if(value==null&&!required)return null;
  try{return accessHash(value);}catch{fail("profile_required",400);}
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
  const x=await bindSeriesLabel(db,authenticate(decoded,key.public_der));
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
const DEFAULT_SETTINGS=Object.freeze({handle:null,isPublic:false,skin:"play",avatar:"silhouette"});
function normalizeHandle(value){
  if(typeof value!=="string")fail("invalid_handle");
  const handle=value.trim().toLowerCase();
  if(!/^[a-z0-9][a-z0-9_-]{2,23}$/.test(handle))fail("invalid_handle");
  return handle;
}
function normalizeSettings(body){
  const handle=body.handle==null||body.handle===""?null:normalizeHandle(body.handle);
  if(typeof body.isPublic!=="boolean"||(body.isPublic&&!handle)||
    !["master","pro","fan","funny","play"].includes(body.skin)||
    !["silhouette","punk","goth","emo","ghost","neon","diva","witch","rockabilly","grandpa","professor","alien","robot","vampire"].includes(body.avatar))fail("invalid_settings");
  const s={handle,isPublic:body.isPublic,skin:body.skin,avatar:body.avatar};
  for(const key of ["shareHistory","shareCharts"])if(Object.hasOwn(body,key)){if(typeof body[key]!=="boolean")fail("invalid_settings");s[key]=body.isPublic&&body[key];}
  if(Object.hasOwn(body,"shareGallery")){
    if(typeof body.shareGallery!=="boolean")fail("invalid_settings");
    s.shareGallery=body.isPublic&&body.shareGallery;
    s.shareHistory=s.shareCharts=s.shareGallery;
  }
  if(Object.hasOwn(body,"shareSeriesLabel")){
    if(typeof body.shareSeriesLabel!=="boolean")fail("invalid_settings");
    s.shareSeriesLabel=body.isPublic&&body.shareSeriesLabel&&s.shareHistory===true;
  }
  return s;
}
function normalizeDemographics(card,member){
  const gender=Object.hasOwn(card,"gender")?card.gender:member.gender??null;
  const country=Object.hasOwn(card,"country")?card.country:member.country_code??null;
  const countryPublic=Object.hasOwn(card,"countryPublic")?card.countryPublic:member.country_public??false;
  if(gender!==null&&!["male","female"].includes(gender))fail("invalid_card");
  if(country!==null&&!countries.valid(country))fail("invalid_card");
  if(typeof countryPublic!=="boolean")fail("invalid_card");
  return {gender,country,countryPublic:!!country&&countryPublic};
}
async function updateProfile(db,body,{restricted=false,publicAllowed=false,youth=false}={}){
  let member=await db.member(credential(body.recoveryToken,true),true);
  if(!member)fail("profile_required",404);
  let card;
  if(Object.hasOwn(body,"card")){
    const p=body.card;
    if(youth&&(!p||p.ageGroup!=="15+"||p.city!==""||p.gunSerial!=null||p.gender!=null||p.country!=null||p.countryPublic!==false||p.age!=null))fail("youth_private_fields",403);
    try{
      if(!p||typeof p!=="object"||Array.isArray(p)||(p.gunSerial!=null&&typeof p.gunSerial!=="string"))throw Error("card");
      card=normalizeProfile({name:p.name,city:p.city,age:Object.hasOwn(p,"age")?p.age:member.age??null,gunSerial:p.gunSerial||null,ownsTfgun:!!p.gunSerial||(!member.gun_serial&&member.owns_tfgun===true),consent:true});
    }catch{fail("invalid_card");}
    Object.assign(card,normalizeDemographics(p,member));
    const group=Object.hasOwn(p,"ageGroup")?p.ageGroup:member.age_group??null;
    if(group!==null&&!ageGroups.valid(group))fail("invalid_card");
    card.ageGroup=group;
  }
  // The competition nickname is the single source of the address. Ignore any
  // separately supplied handle, including callers using an older client.
  const slug=name=>name.toLowerCase().replace(/ +/g,"-");
  const previous=slug(member.name),next=slug(card?.name??member.name);
  // Preserve a previously chosen legacy address until the owner actually
  // changes Nick. Do not spend quota simply by saving a skin/avatar.
  const saved=await db.savedHandle(member);
  const handle=next===previous&&saved?saved:normalizeHandle(next);
  const settings=normalizeSettings({...body,handle});
  if(restricted&&settings.isPublic){const age=card?card.age:member.age,group=card?card.ageGroup:member.age_group;
    if(!publicAllowed||(youth?group!=="15+"||age!==null:!ageGroups.adult(group)||(age!=null&&age<18)))fail("public_adult_required",403);}
  if(restricted&&card&&(!publicAllowed||youth))card.countryPublic=false;
  if(next!==previous)await db.nickBaseline(member,previous);
  try{await db.updateSettings(member,settings);}catch(e){
    if(e.code==="23514"&&e.constraint==="tf_profile_handle_change_limit")fail("handle_limit",409);
    if(e.code==="23505"&&e.constraint==="tf_profile_handles_reserved")fail("handle_reserved",409);
    if(e.code==="23505"&&["tf_profile_preferences_handle_key","tf_profile_handle_registry_pkey"].includes(e.constraint))fail("handle_taken",409);
    throw e;
  }
  if(card){if(!settings.isPublic)card.countryPublic=false;member=await db.updateCard(member,card);}
  return {profile:await db.profile(member)};
}
function publicSeriesLabel(value){
  const label=require("../assets/result-view.js").seriesLabel({seriesLabel:value});
  return label?{seriesLabel:label}:{};
}
async function loadPublicProfile(db,handle){
  const result=await db.publicProfile(normalizeHandle(handle));
  if(!result)fail("public_not_found",404);
  // Only consented sports fields; the optional signed display label requires renewed consent. Never expose timestamps, internal IDs or proofs.
  const profile={handle:result.handle,settings:{skin:result.skin,avatar:result.avatar},
    country:countries.valid(result.country)?result.country:null,
    best:result.best.map(({h,c,program,score,series})=>({h,c,program,score,series}))};
  if(result.shareHistory===true&&Array.isArray(result.history))profile.history=result.history.map(({h,c,program,score,outcomes,series_label})=>({...(result.shareSeriesLabel===true?publicSeriesLabel(series_label):{}),h,c,program,score,outcomes:Array.isArray(outcomes)&&outcomes.length===25&&outcomes.every(v=>[1,2,3].includes(v))?outcomes:null}));
  if(result.shareCharts===true&&Array.isArray(result.charts))profile.charts=result.charts.map(({h,c,latest,best,series})=>({h,c,latest,best,series}));
  if(result.shareGallery===true&&Array.isArray(result.photos))profile.photos=result.photos.slice(0,12).filter(p=>typeof p.caption==="string"&&p.caption.length<=160&&typeof p.image==="string"&&p.image.length<=53336&&/^[A-Za-z0-9+/]+={0,2}$/.test(p.image)).map(({caption,image})=>({caption,image}));
  return {profile};
}
async function loadPublicResults(db,country){
  if(!countries.valid(country))fail("invalid_country");
  const rows=await db.publicResults(country);
  return {country,results:rows.map(({handle,h,c,program,score,series})=>({handle,h,c,program,score,series}))};
}
async function claim(db,body,{qrSignup=false,denyExisting=false,youthSignup=false}={}){
  const raw=decode(body.token);
  if(raw.keyId===PILOT)fail("test_only",403);
  const key=await db.key(raw.device,raw.keyId);
  if(!key)fail("untrusted",403);
  const proof=await bindSeriesLabel(db,authenticate(raw,key.public_der));
  // A standalone result is not a trusted timestamp; retain the device claim.
  const hash=credential(body.recoveryToken,true);
  let member=await db.member(hash);
  if(member&&denyExisting)fail("pilot_invite",403);
  if(!member){
    // School devices require an adult-managed enrollment in the SAME registry;
    // a QR possession or nickname must never grant school membership.
    if(key.school_id)fail("school_enrollment",403);
    if(hash.startsWith("s1:")||typeof body.nickname!=="string")fail("profile_required",404);
    if(qrSignup){
      const name=nickname(body.nickname,body.consent);
      if(name.length<3)fail("invalid_nickname");
      const youth=body.ageGroup==="15+"&&youthSignup;
      if(!youth&&!ageGroups.adult(body.ageGroup))fail("adult_required",403);
      if(await db.attempt(proof.device,proof.attempt))fail("already_claimed",409);
      try{member=youth?await db.createYouthMember(hash,name,proof):await db.createQrMember(hash,name,body.ageGroup,proof);}catch(e){
        if(e.code==="23505")fail(e.message==="already_claimed"?"already_claimed":e.message==="existing_profile"?"profile_required":e.constraint==="tf_profile_handles_reserved"?"handle_reserved":"handle_taken",409);
        if(e.code==="23514")fail("signup_capacity",409);
        if(e.code==="42501")fail("untrusted",403);
        throw e;
      }
    }else{
      if(denyExisting)fail("pilot_invite",403);
      member=await db.createMember(hash,nickname(body.nickname,body.consent));
    }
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
module.exports={publicSeriesLabel,decode,authenticate,bindSeriesLabel,inspect,claim,loadProfile,updateProfile,loadPublicProfile,loadPublicResults,normalizeDemographics,normalizeSettings,DEFAULT_SETTINGS,view,userView,ReceiptError,PILOT};

