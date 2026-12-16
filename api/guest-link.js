"use strict";
const {enabled,validate,execute,GuestLinkError}=require("../lib/guest-link.cjs");
module.exports=async(req,res)=>{
 res.setHeader("Cache-Control","private, no-store");res.setHeader("Referrer-Policy","no-referrer");res.setHeader("X-Content-Type-Options","nosniff");
 const env=process.env;
 if(req.method==="GET")return res.status(200).json({enabled:enabled(env)});
 if(req.method!=="POST"){res.setHeader("Allow","GET, POST");return res.status(405).json({error:"method"});}
 if(!enabled(env))return res.status(503).json({error:"link_closed"});
 if(!String(req.headers["content-type"]||"").toLowerCase().startsWith("application/json"))return res.status(415).json({error:"json"});
 let b;try{
  if(Number(req.headers["content-length"]||0)>1024)throw new GuestLinkError("invalid_request");
  b=validate(typeof req.body==="string"?JSON.parse(req.body):req.body,req.headers.authorization,env);
  if(b.action==="redeem"&&(typeof req.headers.host!=="string"||req.headers.origin!=="https://"+req.headers.host))throw new GuestLinkError("origin",403);
 }catch(e){return res.status(e instanceof GuestLinkError?e.status:400).json({error:e instanceof GuestLinkError?e.code:"invalid_request"});}
 let db;try{
  const {Client}=require("pg");db=new Client({connectionString:env.DATABASE_URL,connectionTimeoutMillis:5000,statement_timeout:5000,query_timeout:7000});
  await db.connect();const result=await execute(db,b,req.headers.authorization,env);
  return res.status(200).json(b.action==="issue"?{code:result.code}:result);
 }catch(e){return res.status(e instanceof GuestLinkError?e.status:503).json({error:e instanceof GuestLinkError?e.code:"unavailable"});}
 finally{if(db)await db.end().catch(()=>{});}
};
