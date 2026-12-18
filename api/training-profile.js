"use strict";
const {connectEnabled}=require("../lib/profile-connect.cjs");
const {execute}=require("../lib/training-profile.cjs");
const {restrictedPilot,pilotAuthorized}=require("../lib/participant-registration.cjs");
module.exports=async(req,res)=>{
 res.setHeader("Cache-Control","private, no-store");res.setHeader("Referrer-Policy","no-referrer");res.setHeader("X-Content-Type-Options","nosniff");
 const env=process.env,restricted=restrictedPilot(env);
 if(!env.DATABASE_URL||env.TF_TRAINING_ENABLED!=="1"||!(env.VERCEL_ENV==="preview"||restricted))return res.status(503).json({error:"training_closed"});
 if(req.method!=="POST"||req.headers.origin!=="https://"+req.headers.host)return res.status(403).json({error:"origin"});
 if(!String(req.headers["content-type"]||"").toLowerCase().startsWith("application/json"))return res.status(415).json({error:"json"});
 let b;try{b=typeof req.body==="string"?JSON.parse(req.body):req.body;if(!b||!["load","import","visibility","public"].includes(b.action)||JSON.stringify(b).length>1000000)throw Error();}catch{return res.status(400).json({error:"training_invalid"});}
 if(restricted&&(b.action==="public"||!pilotAuthorized(env,b.recoveryToken)))return res.status(403).json({error:"pilot_invite"});
 let db;try{
  const {Client}=require("pg");db=new Client({connectionString:env.DATABASE_URL,connectionTimeoutMillis:5000,statement_timeout:5000,query_timeout:7000});
  await db.connect();await db.query("BEGIN");const r=await execute(db,b,{restricted,connect:connectEnabled(env)});await db.query("COMMIT");
  return r?res.status(200).json(r):res.status(404).json({error:"profile_required"});
 }catch(e){if(db)await db.query("ROLLBACK").catch(()=>{});return res.status(e.message==="training_invalid"||e.message==="training_public_profile"?400:503).json({error:["training_invalid","training_public_profile"].includes(e.message)?e.message:"unavailable"});}
 finally{if(db)await db.end().catch(()=>{});}
};
