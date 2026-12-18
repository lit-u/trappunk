"use strict";
const {createHash,randomBytes}=require("node:crypto");
const {hashToken}=require("./participant-registration.cjs");
const {authorized}=require("./compete-sync.cjs");
const scopeOk=s=>typeof s==="string"&&/^[0-9a-f]{32}$/.test(s)&&s!=="0".repeat(32);
const guestOk=s=>typeof s==="string"&&/^LG-[0-9]{6}$/.test(s)&&s!=="LG-000000";
const codeOk=s=>typeof s==="string"&&/^[0-9a-f]{64}$/.test(s);
const hashCode=c=>createHash("sha256").update("tf-guest-link-v1:"+c).digest("hex");
const tfId=n=>"TF-"+String(n).padStart(6,"0");
class GuestLinkError extends Error{constructor(code,status=400){super(code);this.code=code;this.status=status;}}
function enabled(env){
 return env.VERCEL_ENV==="preview"&&!!env.DATABASE_URL&&env.TF_PARTICIPANT_REGISTRATION_ENABLED==="1"&&env.TF_GUEST_LINK_ENABLED==="1"&&typeof env.TF_COMPETE_SYNC_TOKEN==="string"&&env.TF_COMPETE_SYNC_TOKEN.length>=32;
}
function validate(body,authorization,env){
 if(!body||typeof body!=="object"||Array.isArray(body)||JSON.stringify(body).length>1024)throw new GuestLinkError("invalid_request");
 const a=body.action;
 if(a==="issue"||a==="lookup"){
  if(!authorized(authorization,env.TF_COMPETE_SYNC_TOKEN))throw new GuestLinkError("operator_required",401);
  if(!scopeOk(body.scope)||!guestOk(body.guestId))throw new GuestLinkError("invalid_guest");
  if(Object.keys(body).some(k=>!["action","scope","guestId"].includes(k)))throw new GuestLinkError("invalid_request");
 }else if(a==="redeem"){
  if(!codeOk(body.code)||body.confirm!==true||!codeOk(body.recoveryToken))throw new GuestLinkError("confirmation_required");
  if(Object.keys(body).some(k=>!["action","code","recoveryToken","confirm"].includes(k)))throw new GuestLinkError("invalid_request");
 }else throw new GuestLinkError("invalid_request");
 return body;
}
// Single atomic statement per mutation; concurrent ticket rotation and redemption
// serialize on the same row. No name matching or caller-supplied TF ID.
async function execute(db,b,authorization,env){
 validate(b,authorization,env);
 const one=async(s,a)=>(await db.query(s,a)).rows[0];
 if(b.action==="issue"){
  const code=randomBytes(32).toString("hex");
  const row=await one(`INSERT INTO tf_guest_link.links(storage_scope,guest_id,ticket_hash,expires_at)
    VALUES($1,$2,$3,now()+interval '10 minutes')
    ON CONFLICT(storage_scope,guest_id) DO UPDATE SET ticket_hash=EXCLUDED.ticket_hash,expires_at=EXCLUDED.expires_at
    WHERE tf_guest_link.links.participant_id IS NULL RETURNING expires_at`,[b.scope,b.guestId,hashCode(code)]);
  if(!row)throw new GuestLinkError("already_linked",409);
  return {code,expiresAt:new Date(row.expires_at).toISOString()};
 }
 if(b.action==="lookup"){
  const row=await one("SELECT participant_id FROM tf_guest_link.links WHERE storage_scope=$1 AND guest_id=$2",[b.scope,b.guestId]);
  return {id:row?.participant_id?tfId(row.participant_id):null};
 }
 const credentialHash=hashToken(b.recoveryToken);
 const row=await one(`UPDATE tf_guest_link.links AS l SET participant_id=p.id,linked_at=COALESCE(l.linked_at,now())
   FROM public.tf_participants AS p
   WHERE p.recovery_hash=$1 AND l.ticket_hash=$2 AND
     ((l.participant_id IS NULL AND l.expires_at>now()) OR l.participant_id=p.id)
   RETURNING l.participant_id`,[credentialHash,hashCode(b.code)]);
 if(!row)throw new GuestLinkError("link_unavailable",409);
 return {id:tfId(row.participant_id)};
}
module.exports={enabled,validate,execute,GuestLinkError,scopeOk,guestOk,hashCode};
