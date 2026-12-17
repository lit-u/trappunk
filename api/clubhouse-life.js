"use strict";
const {enabled:clubhouseEnabled}=require("./clubhouse.js");
const {execute,ACTIONS}=require("../lib/clubhouse-life.cjs");
const enabled=e=>clubhouseEnabled(e)&&e.TF_CLUBHOUSE_LIFE_ENABLED==="1";
function handler(env=process.env,makeClient=()=>{const {Client}=require("pg");return new Client({connectionString:env.DATABASE_URL,connectionTimeoutMillis:5000,statement_timeout:5000,query_timeout:7000});}){
 return async(req,res)=>{
  res.setHeader("Cache-Control","private, no-store");res.setHeader("Referrer-Policy","no-referrer");res.setHeader("X-Content-Type-Options","nosniff");
  if(req.method==="GET")return res.status(200).json({enabled:enabled(env)});
  if(req.method!=="POST"){res.setHeader("Allow","GET, POST");return res.status(405).json({error:"method"});}
  if(!enabled(env))return res.status(503).json({error:"clubhouse_life_closed"});
  if(typeof req.headers.host!=="string"||req.headers.origin!=="https://"+req.headers.host)return res.status(403).json({error:"origin"});
  if(!String(req.headers["content-type"]||"").toLowerCase().startsWith("application/json"))return res.status(415).json({error:"json"});
  let b;try{b=typeof req.body==="string"?JSON.parse(req.body):req.body;if(!b||typeof b!=="object"||Array.isArray(b)||JSON.stringify(b).length>2048||Number(req.headers["content-length"]||0)>2048||!ACTIONS.includes(b.action)||typeof b.recoveryToken!=="string")throw Error("input");}catch{return res.status(400).json({error:"invalid_request"});}
  let db;try{
   db=makeClient();await db.connect();await db.query("BEGIN");const out=await execute(db,b,env);await db.query("COMMIT");return res.status(200).json(out);
  }catch(e){if(db)await db.query("ROLLBACK").catch(()=>{});const codes={profile_required:403,primary_required:403,forbidden:403,verified_device_required:403,not_available:404,invalid_request:400,already_member:409,club_membership_required:409,mixed_category_required:409,mixed_category_conflict:409,capacity:409,rate_limit:429,contact_details:400};const code=e.code==="23505"?"already_member":typeof e.code==="string"&&Object.hasOwn(codes,e.code)?e.code:e.message;return res.status(codes[code]||503).json({error:Object.hasOwn(codes,code)?code:"unavailable"});}
  finally{if(db)await db.end().catch(()=>{});}
 };
}
module.exports=handler();module.exports.handler=handler;module.exports.enabled=enabled;
