"use strict";
const {enabled:chartsEnabled}=require("./qr-charts.js");
const QA=require("../lib/clubhouse-qa-scope.cjs");
const {execute,ACTIONS}=require("../lib/family.cjs");
const {ReceiptError}=require("../lib/result-receipt.cjs");
const enabled=e=>chartsEnabled(e)&&QA.enabled(e)&&e.TF_FAMILY_ENABLED==="1";
const fields={load:[],create:["alias","ageGroup","avatar","guardianConsent"],edit:["memberId","alias","avatar"],archive:["memberId"],claim:["memberId","token"]};
function handler(env=process.env,makeClient=()=>{const {Client}=require("pg");return new Client({connectionString:env.DATABASE_URL,connectionTimeoutMillis:5000,statement_timeout:5000,query_timeout:7000});}){
 return async(req,res)=>{
  res.setHeader("Cache-Control","private, no-store");res.setHeader("Referrer-Policy","no-referrer");res.setHeader("X-Content-Type-Options","nosniff");
  if(req.method==="GET")return res.status(200).json({enabled:enabled(env)});
  if(req.method!=="POST")return res.status(405).json({error:"method"});
  if(!enabled(env))return res.status(503).json({error:"family_closed"});
  if(typeof req.headers.host!=="string"||req.headers.origin!=="https://"+req.headers.host)return res.status(403).json({error:"origin"});
  if(!String(req.headers["content-type"]||"").toLowerCase().startsWith("application/json"))return res.status(415).json({error:"json"});
  let b;try{b=typeof req.body==="string"?JSON.parse(req.body):req.body;if(!b||typeof b!=="object"||Array.isArray(b)||JSON.stringify(b).length>1024||Number(req.headers["content-length"]||0)>1024||!ACTIONS.includes(b.action)||typeof b.recoveryToken!=="string"||Object.keys(b).some(k=>!["action","recoveryToken",...fields[b.action]].includes(k)))throw Error("input");}catch{return res.status(400).json({error:"invalid_family"});}
  let db;try{
   db=makeClient();await db.connect();await db.query("BEGIN");const out=await execute(db,b,env);await db.query("COMMIT");return res.status(200).json(out);
  }catch(e){if(db)await db.query("ROLLBACK").catch(()=>{});if(e instanceof ReceiptError)return res.status(e.status).json({error:e.code});
   const codes={family_forbidden:403,profile_required:403,family_not_found:404,invalid_family:400,family_capacity:409};
   const code=e.code==="23505"?"alias_taken":e.code==="42501"?"family_forbidden":e.message;
   return res.status(code==="alias_taken"?409:codes[code]||503).json({error:Object.hasOwn(codes,code)||code==="alias_taken"?code:"unavailable"});}
  finally{if(db)await db.end().catch(()=>{});}
 };
}
module.exports=handler();module.exports.handler=handler;module.exports.enabled=enabled;
