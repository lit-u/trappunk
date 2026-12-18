"use strict";
const {enabled:qrEnabled}=require("./qr-charts.js");
const {actor,adult,loadCommunityRanking,listScopes,setScopeConsent}=require("../lib/community-charts-db.cjs");
function enabled(env){return qrEnabled(env)&&env.TF_COMMUNITY_CHARTS_ENABLED==="1";}
function handler(env=process.env,makeClient=()=>{const {Client}=require("pg");return new Client({connectionString:env.DATABASE_URL,connectionTimeoutMillis:5000,statement_timeout:5000,query_timeout:7000});}){
 return async(req,res)=>{
  res.setHeader("Cache-Control","private, no-store");res.setHeader("Referrer-Policy","no-referrer");res.setHeader("X-Content-Type-Options","nosniff");
  if(req.method==="GET")return res.status(200).json({enabled:enabled(env)});
  if(req.method!=="POST"){res.setHeader("Allow","GET, POST");return res.status(405).json({error:"method"});}
  if(!enabled(env))return res.status(503).json({error:"charts_closed"});
  if(typeof req.headers.host!=="string"||req.headers.origin!=="https://"+req.headers.host)return res.status(403).json({error:"origin"});
  if(!String(req.headers["content-type"]||"").toLowerCase().startsWith("application/json"))return res.status(415).json({error:"json"});
  let b;try{b=typeof req.body==="string"?JSON.parse(req.body):req.body;if(!b||typeof b!=="object"||Array.isArray(b)||JSON.stringify(b).length>1024||Number(req.headers["content-length"]||0)>1024||!["list","ranking","consent"].includes(b.action)||typeof b.recoveryToken!=="string")throw Error("input");}catch{return res.status(400).json({error:"charts_input"});}
  let db;try{
   db=makeClient();await db.connect();await db.query(b.action==="consent"?"BEGIN ISOLATION LEVEL REPEATABLE READ":"BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
   const p=await actor(db,b.recoveryToken,env,b.action==="consent");
   if(b.action!=="consent"&&(!adult(p)||p.suspended))throw Error("charts_ineligible");
   const out=b.action==="list"?await listScopes(db,p):b.action==="ranking"?await loadCommunityRanking(db,b):await setScopeConsent(db,p,b);
   await db.query("COMMIT");return res.status(200).json(out);
  }catch(e){if(db)await db.query("ROLLBACK").catch(()=>{});const codes={profile_required:403,charts_ineligible:403,charts_input:400,charts_closed:503,charts_capacity:503,charts_roster_conflict:503};return res.status(codes[e.message]||503).json({error:Object.hasOwn(codes,e.message)?e.message:"unavailable"});}
  finally{if(db)await db.end().catch(()=>{});}
 };
}
module.exports=handler();module.exports.handler=handler;module.exports.enabled=enabled;
