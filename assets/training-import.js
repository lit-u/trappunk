/* Shared strict parser: browser previews raw export; server accepts only normalized rows. */
(function(root,factory){if(typeof module==="object"&&module.exports)module.exports=factory();else root.TrapTraining=factory();})(typeof globalThis==="object"?globalThis:this,()=>{
"use strict";
const MAX=2000;
const identifier=x=>typeof x==="string"&&/^[A-Za-z0-9_.:-]{1,80}$/.test(x);
const int=(x,a,b)=>Number.isInteger(x)&&x>=a&&x<=b;
function endedFrom(r){
 const x=r.attempt_ended_utc;
 const iso=int(x,1,4294967295)?new Date(x*1000).toISOString():typeof r.ended_at==="string"&&/(?:Z|[+-]\d{2}:\d{2})$/i.test(r.ended_at)?r.ended_at:"";
 if(!/^\d{4}-\d{2}-\d{2}T/.test(iso)||!Number.isFinite(Date.parse(iso)))return null;
 return new Date(Date.parse(iso)).toISOString();
}
function validDay(d){return d===null||typeof d==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(Date.parse(d)).toISOString().slice(0,10)===d;}
function normalize(r){
 const endedAt=r?.endedAt??null;
 if(!r||!identifier(r.device)||!identifier(r.player)||!identifier(r.round)||!int(r.h,1,3)||!int(r.c,1,2)||!int(r.program,1,10)||
 !Array.isArray(r.outcomes)||r.outcomes.length!==25||!r.outcomes.every(x=>int(x,1,3))||!validDay(r.day)|| (endedAt!==null&&(typeof endedAt!=="string"||!Number.isFinite(Date.parse(endedAt))||new Date(Date.parse(endedAt)).toISOString()!==endedAt||endedAt.slice(0,10)!==r.day)))throw Error("training_invalid");
 return {device:r.device,player:r.player,round:r.round,h:r.h,c:r.c,program:r.program,outcomes:r.outcomes.slice(),day:r.day,endedAt};
}
function parse(doc){
 if(!doc||doc.schema!=="trap-coach-export"||doc.version!==1||!Array.isArray(doc.rounds)||doc.rounds.length>MAX)throw Error("training_format");
 let skipped=0;const rows=[];
 for(const r of doc.rounds){
  try{
   if(r.schema!=="trap-coach-round"||r.version!==1||r.session_type!=="SERIES"||r.target_count!==25)throw Error();
   const h=/^H([1-3])$/.exec(r.hit_code)?.[1],c=/^C([12])$/.exec(r.clay_code)?.[1];
   const endedAt=endedFrom(r);
   const row=normalize({device:r.device_serial||doc.device_serial,player:r.player_id||doc.player_id,round:r.id,
    h:Number(h),c:Number(c),program:r.issf,outcomes:r.outcomes,day:endedAt?.slice(0,10)??null,endedAt});
   if(r.hits!==row.outcomes.filter(x=>x!==3).length)throw Error();
   rows.push(row);
  }catch{skipped++;}
 }
 return {rows,skipped};
}
const score=r=>r.outcomes.filter(x=>x!==3).length;
function identity(r){return JSON.stringify([r.device,r.player,r.round,r.h,r.c,r.program,r.outcomes]);}
function stats(rows){
 const best=new Map();let total=0;
 for(const r of rows){const s=score(r);total+=s;const k=[r.h,r.c,r.program].join(":");if(!best.has(k)||best.get(k).score<s)best.set(k,{h:r.h,c:r.c,program:r.program,score:s});}
 return {count:rows.length,average:rows.length?total/rows.length:null,best:[...best.values()]};
}
return {parse,normalize,identity,score,stats,MAX};
});
