"use strict";
const A=require("../lib/admin-auth.cjs");
const I=require("../lib/install-enrollment.cjs");
const {hashToken}=require("../lib/participant-registration.cjs");
const {timingSafeEqual}=require("node:crypto");

function config(env){
  const c=A.config(env);
  if(!c||env.TF_ADMIN_INSTALL_WRITE!=="1"||env.TF_ADMIN_INSTALL_LEDGER_READY!=="1"||
    !/^[0-9a-f]{64}$/.test(env.TF_ADMIN_INSTALL_STEPUP_HASH||"")||
    env.TF_ADMIN_INSTALL_STEPUP_HASH===c.rootHash)return null;
  return {...c,stepUpHash:env.TF_ADMIN_INSTALL_STEPUP_HASH};
}
function stepUpMatches(token,c){
  try{return timingSafeEqual(Buffer.from(hashToken(token),"hex"),Buffer.from(c.stepUpHash,"hex"));}
  catch{return false;}
}
async function handler(req,res){
  res.setHeader("Cache-Control","private, no-store");
  res.setHeader("Referrer-Policy","no-referrer");
  res.setHeader("X-Content-Type-Options","nosniff");
  const c=config(process.env);
  if(!c)return res.status(503).json({error:"install_closed"});
  if(req.method!=="POST"){res.setHeader("Allow","POST");return res.status(405).json({error:"method"});}
  if(!A.originAllowed(req.headers,c))return res.status(403).json({error:"origin"});
  if(!/^application\/json(?:\s*;|$)/i.test(String(req.headers["content-type"]||"")))return res.status(415).json({error:"json"});
  const token=A.sessionToken(req.headers.cookie);
  if(!token)return res.status(403).json({error:"forbidden"});
  let x,b;
  try{
    if(Number(req.headers["content-length"]||0)>2048)throw Error();
    b=typeof req.body==="string"?JSON.parse(req.body):req.body;
    if(JSON.stringify(b).length>2048)throw Error();
    x=I.parse(b);
  }catch{return res.status(400).json({error:"invalid"});}
  if(!stepUpMatches(b.stepUp,c))return res.status(403).json({error:"forbidden"});
  const sessionHash=hashToken(token);
  let db;
  try{
    const {Client}=require("pg");
    db=new Client({connectionString:process.env.DATABASE_URL,connectionTimeoutMillis:5000,statement_timeout:5000,query_timeout:7000});
    await db.connect();
    await db.query("BEGIN");
    // Match login's owner-first lock ordering. Revocation/credential changes
    // cannot race a write after authorization has been checked.
    const owner=await db.query("SELECT id FROM public.tf_participants WHERE id=$1 AND recovery_hash=$2 FOR SHARE",[c.id,c.rootHash]);
    const session=await db.query("SELECT 1 FROM public.tf_admin_sessions WHERE session_hash=$1 AND participant_id=$2 AND expires_at>clock_timestamp() FOR SHARE",[sessionHash,c.id]);
    if(owner.rowCount!==1||session.rowCount!==1){
      await db.query("ROLLBACK");return res.status(403).json({error:"forbidden"});
    }
    const result=await I.execute(db,x,sessionHash);
    const active=await db.query("SELECT 1 FROM public.tf_admin_sessions WHERE session_hash=$1 AND participant_id=$2 AND expires_at>clock_timestamp()",[sessionHash,c.id]);
    if(active.rowCount!==1){
      await db.query("ROLLBACK");return res.status(403).json({error:"forbidden"});
    }
    await db.query("COMMIT");
    return res.status(200).json(result);
  }catch(e){
    if(db)await db.query("ROLLBACK").catch(()=>{});
    if(e instanceof I.InstallError)return res.status(e.status).json({error:e.code});
    return res.status(503).json({error:"unavailable"});
  }finally{if(db)await db.end().catch(()=>{});}
}
module.exports=handler;
module.exports.config=config;
module.exports.stepUpMatches=stepUpMatches;
