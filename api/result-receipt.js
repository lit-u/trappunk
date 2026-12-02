"use strict";
const {decode,view,inspect,claim,loadProfile,ReceiptError,PILOT}=require("../lib/result-receipt.cjs");
const {withTransaction}=require("../lib/result-receipt-db.cjs");
// DB writing explicitly disabled unless authorized on a protected Preview.
function enabled(){return process.env.VERCEL_ENV==="preview" &&
  process.env.TF_RESULT_RECEIPTS_ENABLED==="1" && !!process.env.DATABASE_URL;}
function sameOrigin(req){
  const origin=req.headers.origin,host=req.headers.host;
  return typeof origin==="string"&&typeof host==="string"&&origin==="https://"+host;
}
module.exports=async function handler(req,res){
  res.setHeader("Cache-Control","private, no-store");
  res.setHeader("Referrer-Policy","no-referrer");
  res.setHeader("X-Content-Type-Options","nosniff");
  if(req.method==="GET")return res.status(200).json({enabled:enabled()});
  if(req.method!=="POST"){res.setHeader("Allow","GET, POST");return res.status(405).json({error:"method"});}
  if(!sameOrigin(req))return res.status(403).json({error:"origin"});
  if(!String(req.headers["content-type"]||"").toLowerCase().startsWith("application/json"))
    return res.status(415).json({error:"json"});
  let body;
  try{
    if(Number(req.headers["content-length"]||0)>2048)return res.status(413).json({error:"size"});
    body=typeof req.body==="string"?JSON.parse(req.body):req.body;
    if(!body||typeof body!=="object"||Array.isArray(body)||JSON.stringify(body).length>2048)
      throw Error("body");
    if(!["inspect","claim","profile"].includes(body.action))throw Error("action");
  }catch{return res.status(400).json({error:"invalid_request"});}
  let db;
  try{
    // Current physical pilot keys cannot be authenticated by the site. Show
    // decoded TEST data only; never let a reserved test proof reach any DB.
    if(body.action!=="profile"){
      const raw=decode(body.token);
      if(raw.keyId===PILOT){
        if(body.action!=="inspect")return res.status(403).json({error:"test_only"});
        return res.status(200).json({kind:"test",verified:false,result:view(raw),profile:null});
      }
    }
    if(!enabled())return res.status(503).json({error:"pilot_closed"});
    const {Client}=require("pg");
    db=new Client({connectionString:process.env.DATABASE_URL,connectionTimeoutMillis:5000,statement_timeout:5000,query_timeout:7000});
    await db.connect();
    const response=await withTransaction(db,tx=>{
      if(body.action==="inspect")return inspect(tx,body.token,body.recoveryToken);
      if(body.action==="profile")return loadProfile(tx,body.recoveryToken);
      return claim(tx,body);
    });
    return res.status(200).json(response);
  }catch(e){
    if(e instanceof ReceiptError)return res.status(e.status).json({error:e.code});
    // Never log a token, profile credential, driver message, or query.
    return res.status(503).json({error:"unavailable"});
  }finally{if(db)await db.end().catch(()=>{});}
};
