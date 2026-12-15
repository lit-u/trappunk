"use strict";
const {randomBytes,timingSafeEqual}=require("node:crypto");
const {hashToken}=require("./participant-registration.cjs");
const COOKIE="__Host-tf-admin";
const TTL=900;
function config(env){
  if(env.VERCEL_ENV!=="preview"||env.TF_ADMIN_ENABLED!=="1"||!env.DATABASE_URL||
    !/^[1-9][0-9]{0,5}$/.test(env.TF_ADMIN_ID||"")||
    !/^[0-9a-f]{64}$/.test(env.TF_ADMIN_ROOT_HASH||""))return null;
  let u;try{u=new URL(env.TF_ADMIN_ORIGIN);}catch{return null;}
  if(u.protocol!=="https:"||u.origin!==env.TF_ADMIN_ORIGIN||u.username||u.password)return null;
  return {id:Number(env.TF_ADMIN_ID),rootHash:env.TF_ADMIN_ROOT_HASH,origin:u.origin};
}
function rootMatches(token,c){
  try{return timingSafeEqual(Buffer.from(hashToken(token),"hex"),Buffer.from(c.rootHash,"hex"));}catch{return false;}
}
function sessionToken(header){
  const values=String(header||"").split(";").map(s=>s.trim()).filter(s=>s.startsWith(COOKIE+"="));
  if(values.length!==1)return null;
  const token=values[0].slice(COOKIE.length+1);
  return /^[a-f0-9]{64}$/.test(token)?token:null;
}
function cookie(token){
  return COOKIE+"="+(token||"")+"; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age="+(token?TTL:0);
}
function originAllowed(headers,c){
  return headers.origin===c.origin&&headers.host===new URL(c.origin).host;
}
async function issue(db,c,root){
  if(!rootMatches(root,c))return null;
  // Called in a transaction; lock the owner row to serialize session replacement.
  const owner=await db.query("SELECT id FROM public.tf_participants WHERE id=$1 AND recovery_hash=$2 FOR UPDATE",[c.id,c.rootHash]);
  if(owner.rowCount!==1)return null;
  await db.query("DELETE FROM public.tf_admin_sessions WHERE participant_id=$1 OR expires_at<=now()",[c.id]);
  const token=randomBytes(32).toString("hex");
  await db.query("INSERT INTO public.tf_admin_sessions(session_hash,participant_id,expires_at) VALUES($1,$2,now()+interval '15 minutes')",[hashToken(token),c.id]);
  return token;
}
async function authorized(db,c,token){
  if(!token||!/^[a-f0-9]{64}$/.test(token))return false;
  const result=await db.query("SELECT 1 FROM public.tf_admin_sessions s JOIN public.tf_participants p ON p.id=s.participant_id WHERE s.session_hash=$1 AND s.participant_id=$2 AND p.recovery_hash=$3 AND s.expires_at>now()",[hashToken(token),c.id,c.rootHash]);
  return result.rowCount===1;
}
async function revoke(db,c,token){
  if(token&&/^[a-f0-9]{64}$/.test(token))await db.query("DELETE FROM public.tf_admin_sessions WHERE session_hash=$1 AND participant_id=$2",[hashToken(token),c.id]);
}
module.exports={config,rootMatches,sessionToken,cookie,originAllowed,issue,authorized,revoke};
