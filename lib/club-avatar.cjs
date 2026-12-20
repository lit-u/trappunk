"use strict";
const {accessHash,resolveHash,isSession}=require("./profile-connect.cjs");
const {hashToken,restrictedPilot,pilotAuthorized}=require("./participant-registration.cjs");
const SS=require("./club-self-service.cjs");
const {sanitizeImage}=require("./private-gallery.cjs");
const enabled=e=>restrictedPilot(e)&&!!e.DATABASE_URL&&e.TF_OWNER_CLUB_ENABLED==="1"&&e.TF_CLUB_AVATAR_ENABLED==="1";
function validate(b){
 if(!b||typeof b!=="object"||Array.isArray(b)||!["load","save","remove"].includes(b.action))throw Error("invalid_request");
 const keys=["action","recoveryToken",...(b.action==="save"?["image"]:[])];
 if(Object.keys(b).some(k=>!keys.includes(k))||keys.some(k=>!Object.hasOwn(b,k)))throw Error("invalid_request");
 return [accessHash(b.recoveryToken),b.action,b.action==="save"?sanitizeImage(b.image,{square:true}):null];
}
function handler(env=process.env,makeClient=()=>{const {Client}=require("pg");return new Client({connectionString:env.DATABASE_URL,connectionTimeoutMillis:5000,statement_timeout:5000,query_timeout:7000});}){
 return async(req,res)=>{
  res.setHeader("Cache-Control","private, no-store");res.setHeader("Referrer-Policy","no-referrer");res.setHeader("X-Content-Type-Options","nosniff");
  if(req.method==="GET")return res.status(200).json({enabled:enabled(env)});
  if(req.method!=="POST")return res.status(405).json({error:"method"});
  if(!enabled(env))return res.status(503).json({error:"closed"});
  if(typeof req.headers.host!=="string"||req.headers.origin!=="https://"+req.headers.host)return res.status(403).json({error:"origin"});
  if(!/^application\/json(?:\s*;|$)/i.test(String(req.headers["content-type"]||"")))return res.status(415).json({error:"json"});
  let b,args;try{if(Number(req.headers["content-length"]||0)>60000)return res.status(413).json({error:"size"});b=typeof req.body==="string"?JSON.parse(req.body):req.body;if(!b||JSON.stringify(b).length>60000)throw Error();}catch{return res.status(400).json({error:"invalid_request"});}
  if(!pilotAuthorized(env,b.recoveryToken)&&!SS.selfService(env))return res.status(403).json({error:"forbidden"});
  try{args=validate(b);}catch{return res.status(400).json({error:"invalid_request"});}
  let db;try{db=makeClient();await db.connect();args[0]=await resolveHash(db,env,b.recoveryToken);if(!await SS.authorize(db,env,b.recoveryToken,args[0]))return res.status(403).json({error:"forbidden"});const r=await db.query("SELECT tf_community.club_avatar($1,$2,$3) AS data",args);return res.status(200).json(r.rows[0].data);}
  catch(e){return res.status(e.code==="42501"?403:e.code==="22023"?400:503).json({error:"unavailable"});}
  finally{if(db)await db.end().catch(()=>{});}
 };
}
module.exports={enabled,handler,validate};
