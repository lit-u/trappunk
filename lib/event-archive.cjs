"use strict";
const {randomBytes}=require("node:crypto");
const {normalizeScoped,authorized}=require("./compete-sync.cjs");
const {hashToken}=require("./participant-registration.cjs");
const {enabled:linksEnabled}=require("./guest-link.cjs");
class ArchiveError extends Error{constructor(code,status=400){super(code);this.code=code;this.status=status;}}
function enabled(env){return linksEnabled(env)&&env.TF_EVENT_ARCHIVE_ENABLED==="1";}
function archive(raw){
 const s=normalizeScoped(raw);
 if(s.series>8||!s.preset||!["complete","ended","cancelled"].includes(raw.status))throw new ArchiveError("invalid_archive");
 if(s.rows.some(r=>r.id==="TF-000000"))throw new ArchiveError("invalid_participant");
 const complete=s.rows.every(r=>r.scores.every(x=>x!==null));
 if((raw.status==="complete"&&!complete)||(raw.status==="ended"&&complete))throw new ArchiveError("invalid_status");
 // Only immutable archive fields. No live profile/portrait, claimed identity or mutable metadata.
 return {version:2,scope:s.scope,event:s.event,name:s.name,series:s.series,preset:s.preset,status:raw.status,rows:s.rows.map(({no,id,name,scores})=>({no,id,name,scores}))};
}
async function upload(db,raw,authorization,env){
 if(!authorized(authorization,env.TF_COMPETE_SYNC_TOKEN))throw new ArchiveError("operator_required",401);
 const s=archive(raw),ids=s.rows.filter(r=>r.id.startsWith("TF-")).map(r=>Number(r.id.slice(3)));
 if(ids.length){
  const found=await db.query("SELECT id FROM public.tf_participants WHERE id=ANY($1::integer[])",[ids]);
  if(found.rows.length!==ids.length)throw new ArchiveError("unknown_participant",409);
 }
 const receipt=randomBytes(8).toString("hex");
 const r=await db.query(`INSERT INTO tf_guest_link.event_archives(storage_scope,event_id,receipt,snapshot)
 VALUES($1,$2,$3,$4::jsonb) ON CONFLICT(storage_scope,event_id) DO UPDATE
 SET snapshot=tf_guest_link.event_archives.snapshot WHERE tf_guest_link.event_archives.snapshot=EXCLUDED.snapshot
 RETURNING receipt`,[s.scope,s.event,receipt,JSON.stringify(s)]);
 if(!r.rows[0])throw new ArchiveError("archive_conflict",409);
 return {code:r.rows[0].receipt};
}
async function history(db,token){
 let hash;try{hash=hashToken(token);}catch{throw new ArchiveError("profile_required",403);}
 const p=(await db.query("SELECT id FROM public.tf_participants WHERE recovery_hash=$1",[hash])).rows[0];
 if(!p)throw new ArchiveError("profile_required",403);
 const id="TF-"+String(p.id).padStart(6,"0");
 // Read only the caller's row. Links are joined by exact scope + LG identity.
 // If an event contains two aliases for the same person, omit it from history
 // until organizer reconciliation; never sum duplicate rows.
 const rows=(await db.query(`WITH candidates AS (
 SELECT a.storage_scope,a.event_id,a.snapshot,a.received_at
 FROM tf_guest_link.event_archives a
 WHERE a.snapshot->'rows' @> jsonb_build_array(jsonb_build_object('id',$2::text))
 OR EXISTS (SELECT 1 FROM tf_guest_link.links l WHERE l.participant_id=$1
 AND l.storage_scope=a.storage_scope AND a.snapshot->'rows' @> jsonb_build_array(jsonb_build_object('id',l.guest_id)))
 ), matched AS (
 SELECT c.storage_scope,c.event_id,c.snapshot,c.received_at,r.row,
 count(*) OVER(PARTITION BY c.storage_scope,c.event_id) AS aliases
 FROM candidates c CROSS JOIN LATERAL jsonb_array_elements(c.snapshot->'rows') r(row)
 WHERE r.row->>'id'=$2 OR EXISTS (SELECT 1 FROM tf_guest_link.links l WHERE l.participant_id=$1 AND l.storage_scope=c.storage_scope AND l.guest_id=r.row->>'id')
 )
 SELECT snapshot->>'name' AS name,snapshot->>'preset' AS preset,snapshot->>'status' AS status,
 row->'scores' AS scores,received_at AS "receivedAt"
 FROM matched WHERE aliases=1 ORDER BY received_at DESC,storage_scope,event_id LIMIT 100`,[p.id,id])).rows;
 return {id,events:rows.map(r=>({name:r.name,preset:r.preset,status:r.status,scores:r.scores,receivedAt:r.receivedAt}))};
}
module.exports={enabled,archive,upload,history,ArchiveError};
