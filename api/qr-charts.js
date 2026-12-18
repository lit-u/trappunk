"use strict";
const {readQrCharts,setChartsConsent}=require("../lib/qr-charts-preview.cjs");
const {accessHash,accessWhere,connectEnabled}=require("../lib/profile-connect.cjs");
const {restrictedPilot,pilotEnabled}=require("../lib/participant-registration.cjs");
const HOST="ep-gentle-sky-bc322g4p.c-16.us-east-1.aws.neon.tech";
function enabled(env){
 if(env.VERCEL_ENV!=="preview"||env.TF_QR_CHARTS_ENABLED!=="1"||env.TF_QR_CHARTS_ISOLATED_DB!=="1"||restrictedPilot(env)||!pilotEnabled(env,"TF_RESULT_RECEIPTS_ENABLED"))return false;
 try{const u=new URL(env.DATABASE_URL);return ["postgres:","postgresql:"].includes(u.protocol)&&u.hostname===HOST&&decodeURIComponent(u.username)==="tf_training_preview_app"&&u.pathname==="/neondb";}catch{return false;}
}
async function status(db,token,env){
 let hash;try{hash=accessHash(token);}catch{throw Error("profile_required");}
 const {rows}=await db.query("SELECT m.id,m.age,m.age_group,p.is_public,p.handle,p.charts_public FROM public.tf_participants m LEFT JOIN public.tf_profile_preferences p ON p.participant_id=m.id WHERE m."+accessWhere(hash,connectEnabled(env)),[hash]);
 const m=rows[0];if(!m)throw Error("profile_required");
 return {enabled:m.charts_public===true&&m.is_public===true&&!!m.handle&&["18+","22+","60+"].includes(m.age_group)&&(m.age==null||m.age>=18),eligible:m.is_public===true&&!!m.handle&&["18+","22+","60+"].includes(m.age_group)&&(m.age==null||m.age>=18)};
}
function handler(env=process.env,makeClient=()=>{const {Client}=require("pg");return new Client({connectionString:env.DATABASE_URL,connectionTimeoutMillis:5000,statement_timeout:5000,query_timeout:7000});}){
 return async(req,res)=>{
  res.setHeader("Cache-Control","private, no-store");res.setHeader("Referrer-Policy","no-referrer");res.setHeader("X-Content-Type-Options","nosniff");
  if(req.method==="GET")return res.status(200).json({enabled:enabled(env)});
  if(req.method!=="POST"){res.setHeader("Allow","GET, POST");return res.status(405).json({error:"method"});}
  if(!enabled(env))return res.status(503).json({error:"charts_closed"});
  if(typeof req.headers.host!=="string"||req.headers.origin!=="https://"+req.headers.host)return res.status(403).json({error:"origin"});
  if(!String(req.headers["content-type"]||"").toLowerCase().startsWith("application/json"))return res.status(415).json({error:"json"});
  let b;try{b=typeof req.body==="string"?JSON.parse(req.body):req.body;if(!b||typeof b!=="object"||Array.isArray(b)||JSON.stringify(b).length>1024||Number(req.headers["content-length"]||0)>1024||!["status","consent","ranking"].includes(b.action)||typeof b.recoveryToken!=="string")throw Error("input");}catch{return res.status(400).json({error:"charts_input"});}
  let db;try{
   db=makeClient();await db.connect();await db.query(b.action==="consent"?"BEGIN":"BEGIN READ ONLY");
   let out;
   if(b.action==="consent")out=await setChartsConsent(db,b,env);
   else{const s=await status(db,b.recoveryToken,env);out=b.action==="status"?s:await readQrCharts(db,b,env);}
   await db.query("COMMIT");return res.status(200).json(out);
  }catch(e){if(db)await db.query("ROLLBACK").catch(()=>{});const codes={profile_required:403,charts_ineligible:403,charts_input:400,charts_closed:503,charts_capacity:503};return res.status(codes[e.message]||503).json({error:Object.hasOwn(codes,e.message)?e.message:"unavailable"});}
  finally{if(db)await db.end().catch(()=>{});}
 };
}
module.exports=handler();module.exports.handler=handler;module.exports.enabled=enabled;
