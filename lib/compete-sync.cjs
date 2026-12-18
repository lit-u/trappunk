"use strict";
const crypto = require("node:crypto");
const MAX_BODY = 300000;
const hex16 = /^[0-9a-f]{16}$/;
const playerId = /^TF-[0-9]{6}$/;
const label = /^[A-Z0-9 -]{1,20}$/;
function validLabel(s){ return typeof s==="string" && label.test(s) && s.trim().length>0; }
function bad(message){ const e=new Error(message);e.status=400;throw e; }
function conflict(){ const e=new Error("Snapshot conflicts with confirmed results");e.status=409;throw e; }
function cleanAvatar(a){
  if(a===null)return null;
  if(!a||typeof a!=="object"||!Number.isInteger(a.palette)||a.palette<0||a.palette>11||
     typeof a.mask!=="string"||!(/^[0-9a-f]{2048}$/).test(a.mask))bad("Invalid avatar");
  const b=Buffer.from(a.mask,"hex");
  for(const v of b)for(let i=0;i<8;i+=2)if(((v>>i)&3)===3)bad("Invalid avatar tone");
  return {palette:a.palette,mask:a.mask};
}
function normalize(raw){return normalizeVersion(raw,false);}
function normalizeScoped(raw){return normalizeVersion(raw,true);}
function normalizeVersion(raw,scoped){
  if(!raw||typeof raw!=="object"||Array.isArray(raw)||raw.version!==(scoped?2:1)||
     typeof raw.event!=="string"||!hex16.test(raw.event)||raw.event==="0000000000000000"||
     !validLabel(raw.name)||!Number.isInteger(raw.series)||raw.series<1||raw.series>20||
     !Array.isArray(raw.rows)||raw.rows.length<1||raw.rows.length>120)bad("Invalid event");
  if(scoped&&(typeof raw.scope!=="string"||!(/^[0-9a-f]{32}$/).test(raw.scope)||raw.scope==="0".repeat(32)))bad("Invalid storage scope");
  if(Object.hasOwn(raw,"preset")&&(typeof raw.preset!=="string"||!/^H[1-3]C[1-2]$/.test(raw.preset)))bad("Invalid event preset");
  if(JSON.stringify(raw).length>MAX_BODY)bad("Snapshot too large");
  const ids=new Set(),numbers=new Set();
  const rows=raw.rows.map(r=>{
    if(!r||typeof r!=="object"||!Number.isInteger(r.no)||r.no<1||r.no>120||
       typeof r.id!=="string"||!(playerId.test(r.id)||(scoped&&/^LG-[0-9]{6}$/.test(r.id)&&r.id!=="LG-000000"))||ids.has(r.id)||numbers.has(r.no)||
       !validLabel(r.name)||!Array.isArray(r.scores)||r.scores.length!==raw.series||
       r.scores.some(s=>s!==null&&(!Number.isInteger(s)||s<0||s>25)))bad("Invalid player or score");
    ids.add(r.id);numbers.add(r.no);
    const out={no:r.no,id:r.id,name:r.name===r.id?"UNNAMED":r.name,scores:r.scores.slice()};
    if(Object.hasOwn(r,"city")){
      if(r.city!==null&&!validLabel(r.city))bad("Invalid city");
      out.city=r.city===null?null:r.city.trim();
    }
    if(Object.hasOwn(r,"ownGun")){
      if(r.ownGun!==null&&typeof r.ownGun!=="boolean")bad("Invalid ownership");
      out.ownGun=r.ownGun;
    }
    if(Object.hasOwn(r,"avatar"))out.avatar=cleanAvatar(r.avatar);
    return out;
  }).sort((a,b)=>a.no-b.no);
  return {version:scoped?2:1,...(scoped?{scope:raw.scope}:{}),event:raw.event,name:raw.name,series:raw.series,...(raw.preset?{preset:raw.preset}:{}),rows};
}
function merge(old,next){
  if(!old)return next;
  if(old.version!==next.version||old.scope!==next.scope||old.event!==next.event||old.name!==next.name||old.series!==next.series||old.rows.length!==next.rows.length)conflict();
  if(old.preset&&next.preset&&old.preset!==next.preset)conflict();
  const preset=next.preset||old.preset;
  const rows=next.rows.map((r,i)=>{
    const prev=old.rows[i];
    if(prev.id!==r.id||prev.no!==r.no||prev.name!==r.name)conflict();
    for(let j=0;j<r.scores.length;j++)if(prev.scores[j]!==null&&prev.scores[j]!==r.scores[j])conflict();
    // Older firmware omits city; do not erase previously synced city.
    // Score-only sync retains consented portraits. Explicit null clears either field.
    const combined={...r};
    for(const field of ["city","ownGun","avatar"])if(!Object.hasOwn(r,field)&&Object.hasOwn(prev,field))combined[field]=prev[field];
    return combined;
  });
  return {...next,...(preset?{preset}:{}),rows};
}
function publicSnapshot(s){
  if(s.version===2)bad("Scoped snapshots are private");
  return {version:s.version,name:s.name,series:s.series,...(s.preset?{preset:s.preset}:{}),rows:s.rows.map(({no,name,scores,city,ownGun,avatar})=>({no,name,scores,...(city?{city}:{}),...(typeof ownGun==="boolean"?{ownGun}:{}),...(avatar?{avatar}:{})}))};
}
function authorized(header,token){
  if(typeof token!=="string"||token.length<32||typeof header!=="string")return false;
  const hash=x=>crypto.createHash("sha256").update(x).digest();
  return crypto.timingSafeEqual(hash(header),hash("Bearer "+token));
}
// Private projection only. Caller fetches links from the trusted DB by exact
// scope, not from snapshot or phone input. Archived source IDs stay untouched.
// No duplicate participant may be counted twice in the same event.
function projectScoped(snapshot,links){
 const s=normalizeScoped(snapshot);
 if(!(links instanceof Map))bad("Invalid link lookup");
 const seen=new Set();
 const rows=s.rows.map(r=>{
   const linked=r.id.startsWith("LG-")?(links.get(s.scope+":"+r.id)??null):r.id;
   if(linked!==null&&(!playerId.test(linked)||linked==="TF-000000"))bad("Invalid mapped participant");
   if(linked!==null&&seen.has(linked))conflict();
   if(linked!==null)seen.add(linked);
   return {...r,participantId:linked};
 });
 return {...s,rows};
}
module.exports={normalize,normalizeScoped,projectScoped,merge,publicSnapshot,authorized,MAX_BODY,hex16};
