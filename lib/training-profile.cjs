"use strict";
const {createHash}=require("node:crypto");
const {normalize,identity,MAX,stats,score}=require("../assets/training-import.js");
const {accessHash,accessWhere}=require("./profile-connect.cjs");
const fingerprint=r=>createHash("sha256").update(identity(r)).digest("hex");
function prepare(rows){
 if(!Array.isArray(rows)||!rows.length||rows.length>MAX)throw Error("training_invalid");
 const unique=new Map();
 for(const raw of rows){const r=normalize(raw);const k=fingerprint(r);if(!unique.has(k))unique.set(k,{...r,fingerprint:k});}
 return [...unique.values()];
}
const projection=r=>({h:r.h,c:r.c,program:r.program,outcomes:r.outcomes,day:r.day??null,endedAt:r.ended_at?new Date(r.ended_at).toISOString():r.endedAt??null,score:score(r)});
async function execute(client,body,{restricted=false,connect=false}={}){
 const q=(sql,args)=>client.query(sql,args);
 if(body.action==="public"){
  if(restricted||typeof body.handle!=="string"||! /^[a-z0-9][a-z0-9_-]{2,23}$/.test(body.handle))return null;
  const r=await q("SELECT p.participant_id FROM public.tf_profile_preferences p JOIN public.tf_training_visibility v USING(participant_id) WHERE p.handle=$1 AND p.is_public AND v.is_public",[body.handle]);
  if(!r.rowCount)return null;
  // No dates, source IDs, import times or recovery data in public projection.
  const data=await q("SELECT h,c,program,outcomes FROM public.tf_training_series WHERE participant_id=$1 ORDER BY day DESC NULLS LAST,ended_at DESC NULLS LAST,imported_at DESC,fingerprint",[r.rows[0].participant_id]);
  const rows=data.rows.map(projection);return {rows,stats:stats(rows),isPublic:true};
 }
 let hash;try{hash=accessHash(body.recoveryToken);}catch{return null;}
 const m=await q("SELECT id FROM public.tf_participants WHERE "+accessWhere(hash,connect)+" FOR SHARE",[hash]);
 if(!m.rowCount)return null;
 const id=m.rows[0].id;let inserted=0;
 if(body.action==="import"){
  const rows=prepare(body.rows);
  // One bounded, parameterized insert with race-safe unique key; no update path.
  const result=await q(`INSERT INTO public.tf_training_series(participant_id,fingerprint,h,c,program,outcomes,day,ended_at)
    SELECT $1,x.fingerprint,x.h,x.c,x.program,x.outcomes,x.day,x."endedAt" FROM jsonb_to_recordset($2::jsonb)
    AS x(fingerprint text,h smallint,c smallint,program smallint,outcomes smallint[],day date,"endedAt" timestamptz)
    ON CONFLICT(participant_id,fingerprint) DO NOTHING`,[id,JSON.stringify(rows.map(({fingerprint,h,c,program,outcomes,day,endedAt})=>({fingerprint,h,c,program,outcomes,day,endedAt})))]);
  inserted=result.rowCount;
 }
 if(body.action==="visibility"){
  if(typeof body.isPublic!=="boolean"||(restricted&&body.isPublic))throw Error("training_invalid");
  if(body.isPublic){const p=await q("SELECT 1 FROM public.tf_profile_preferences WHERE participant_id=$1 AND is_public",[id]);if(!p.rowCount)throw Error("training_public_profile");}
  await q("INSERT INTO public.tf_training_visibility(participant_id,is_public) VALUES($1,$2) ON CONFLICT(participant_id) DO UPDATE SET is_public=EXCLUDED.is_public",[id,body.isPublic]);
 }
 const data=await q("SELECT h,c,program,outcomes,day::text AS day,ended_at FROM public.tf_training_series WHERE participant_id=$1 ORDER BY day DESC NULLS LAST,ended_at DESC NULLS LAST,imported_at DESC,fingerprint",[id]);
 const v=await q("SELECT is_public FROM public.tf_training_visibility WHERE participant_id=$1",[id]);
 const rows=data.rows.map(projection);
 return {rows,stats:stats(rows),isPublic:!restricted&&v.rows[0]?.is_public===true,inserted};
}
module.exports={prepare,fingerprint,execute};
