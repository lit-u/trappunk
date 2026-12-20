"use strict";
const {createHash,randomBytes}=require("node:crypto");
const {hashToken,restrictedPilot}=require("./participant-registration.cjs");
const SESSION=/^s1_[0-9a-f]{64}$/;
const PAIR=/^[0-9a-f]{64}$/;
const digest=value=>createHash("sha256").update(value).digest("hex");
function isSession(value){return typeof value==="string"&&SESSION.test(value);}
function accessHash(value){return isSession(value)?"s1:"+digest(value):hashToken(value);}
function connectEnabled(env){return !!env.DATABASE_URL&&env.TF_PROFILE_CONNECT_ENABLED==="1"&&(env.VERCEL_ENV==="preview"&&env.TF_RESULT_RECEIPTS_ENABLED==="1"&&env.TF_TRAINING_ENABLED==="1"||restrictedPilot(env)&&env.TF_QR_PROFILE_ACCESS_ENABLED==="1");}
// Resolve only an authenticated session, never accept a caller-supplied root hash.
async function resolveHash(db,env,token){
 if(!isSession(token))return hashToken(token);
 if(!connectEnabled(env)||!restrictedPilot(env))throw Object.assign(Error("forbidden"),{code:"42501"});
 const r=await db.query("SELECT tf_runtime_scope.tf_profile_session_root($1) AS root_hash",[accessHash(token)]);
 const hash=r.rows[0]?.root_hash;
 if(typeof hash!=="string"||!PAIR.test(hash))throw Object.assign(Error("forbidden"),{code:"42501"});
 return hash;
}
function validPair(value){return typeof value==="string"&&PAIR.test(value);}
function accessWhere(hash,enabled){return hash.startsWith("s1:")?enabled?"id=(SELECT tf_runtime_scope.tf_profile_access_id($1))":"id IS NULL AND $1::text IS NOT NULL":"recovery_hash=$1";}
class ConnectError extends Error{constructor(code,status=400){super(code);this.code=code;this.status=status;}}
function validate(body){
 if(!body||typeof body!=="object"||Array.isArray(body)||JSON.stringify(body).length>1024)throw new ConnectError("invalid_request");
 const action=body.action;
 if(!["issue","redeem","cancel","revokeAll","disconnect"].includes(action))throw new ConnectError("invalid_request");
 if(action==="redeem"||action==="cancel"){if(!validPair(body.code))throw new ConnectError("invalid_code");}
 if(action!=="redeem"){try{accessHash(body.recoveryToken);}catch{throw new ConnectError("profile_required",403);}}
 if(action==="revokeAll"&&isSession(body.recoveryToken))throw new ConnectError("primary_required",403);
 if(action==="disconnect"&&!isSession(body.recoveryToken))throw new ConnectError("linked_required",403);
 return body;
}
async function execute(client,body){
 validate(body);
 const q=async(sql,args)=>(await client.query(sql,args)).rows[0];
 const hash=body.action==="redeem"?null:accessHash(body.recoveryToken);
 if(body.action==="issue"){
  const code=randomBytes(32).toString("hex");
  const row=await q("SELECT tf_runtime_scope.tf_profile_pair_issue($1,$2) AS expires_at",[hash,digest("pair:"+code)]);
  if(!row?.expires_at)throw new ConnectError("profile_required",403);
  return {code,expiresAt:new Date(row.expires_at).toISOString()};
 }
 if(body.action==="redeem"){
  const token="s1_"+randomBytes(32).toString("hex");
  const row=await q("SELECT tf_runtime_scope.tf_profile_pair_redeem($1,$2) AS id",[digest("pair:"+body.code),digest(token)]);
  if(!row?.id)throw new ConnectError("invalid_code",404);
  return {accessToken:token,id:"TF-"+String(row.id).padStart(6,"0")};
 }
 if(body.action==="cancel"){
  await q("SELECT tf_runtime_scope.tf_profile_pair_cancel($1,$2)",[hash,digest("pair:"+body.code)]);return {ok:true};
 }
 if(body.action==="revokeAll"){
  const row=await q("SELECT tf_runtime_scope.tf_profile_pair_revoke_all($1) AS ok",[hash]);
  if(!row?.ok)throw new ConnectError("profile_required",403);return {ok:true};
 }
 await q("SELECT tf_runtime_scope.tf_profile_session_disconnect($1)",[hash]);return {ok:true};
}
module.exports={accessHash,accessWhere,isSession,connectEnabled,resolveHash,validPair,validate,execute,ConnectError};
