"use strict";
const {accessHash,resolveHash,isSession}=require("./profile-connect.cjs");
const {hashToken,restrictedPilot,pilotAuthorized}=require("./participant-registration.cjs");
const SS=require("./club-self-service.cjs");
const enabled=e=>restrictedPilot(e)&&!!e.DATABASE_URL&&e.TF_CLUB_ACCESS_ENABLED==="1"&&e.TF_CLUB_MEMBER_ADMIN_ENABLED==="1";
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function validate(b){
 if(!b||typeof b!=="object"||Array.isArray(b)||!["load","leave","remove"].includes(b.action))throw Error("invalid_request");
 const keys=["action","recoveryToken",...(b.action==="load"?[]:["clubId"]),...(b.action==="remove"?["memberId"]:[])];
 if(Object.keys(b).some(k=>!keys.includes(k))||keys.some(k=>!Object.hasOwn(b,k)))throw Error("invalid_request");
 if(b.action!=="load"&&(typeof b.clubId!=="string"||!UUID.test(b.clubId)))throw Error("invalid_request");
 if(b.action==="remove"&&(!Number.isInteger(b.memberId)||b.memberId<1||b.memberId>999999))throw Error("invalid_request");
 return [accessHash(b.recoveryToken),b.action,b.clubId??null,b.memberId??null];
}
function handler(env=process.env,makeClient=()=>{const {Client}=require("pg");return new Client({connectionString:env.DATABASE_URL,connectionTimeoutMillis:5000,statement_timeout:5000,query_timeout:7000});}){
 return async(req,res)=>{
  res.setHeader("Cache-Control","private, no-store");res.setHeader("Referrer-Policy","no-referrer");res.setHeader("X-Content-Type-Options","nosniff");
  if(req.method==="GET")return res.status(200).json({enabled:enabled(env)});
  if(req.method!=="POST")return res.status(405).json({error:"method"});
  if(!enabled(env))return res.status(503).json({error:"closed"});
  if(typeof req.headers.host!=="string"||req.headers.origin!=="https://"+req.headers.host)return res.status(403).json({error:"origin"});
  if(!/^application\/json(?:\s*;|$)/i.test(String(req.headers["content-type"]||"")))return res.status(415).json({error:"json"});
  let args;try{const b=typeof req.body==="string"?JSON.parse(req.body):req.body;if(!b||Number(req.headers["content-length"]||0)>1024||JSON.stringify(b).length>1024)throw Error();args=validate(b);}catch{return res.status(400).json({error:"invalid_request"});}
  const actorToken=typeof req.body==="string"?JSON.parse(req.body).recoveryToken:req.body.recoveryToken;
  if(args[1]==="remove"&&!pilotAuthorized(env,actorToken)&&!SS.selfService(env))return res.status(403).json({error:"forbidden"});
  let db;try{db=makeClient();await db.connect();args[0]=await resolveHash(db,env,actorToken);if(args[1]==="remove"&&!await SS.authorize(db,env,actorToken,args[0]))return res.status(403).json({error:"forbidden"});const r=await db.query("SELECT tf_community.club_membership($1,$2,$3,$4) AS data",args);return res.status(200).json(r.rows[0].data);}
  catch(e){const [code,error]=({"42501":[403,"forbidden"],"22023":[400,"invalid_request"],"P0002":[404,"not_available"]})[e.code]||[503,"unavailable"];return res.status(code).json({error});}
  finally{if(db)await db.end().catch(()=>{});}
 };
}
module.exports={enabled,handler,validate};
