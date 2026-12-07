"use strict";
const {enabled,validate,execute,CommunityError}=require("../lib/community.cjs");
module.exports=async(req,res)=>{
 res.setHeader("Cache-Control","private, no-store");res.setHeader("Referrer-Policy","no-referrer");res.setHeader("X-Content-Type-Options","nosniff");
 const env=process.env;
 if(req.method==="GET")return res.status(200).json({enabled:enabled(env)});
 if(req.method!=="POST"){res.setHeader("Allow","GET, POST");return res.status(405).json({error:"method"});}
 if(!enabled(env))return res.status(503).json({error:"community_closed"});
 if(typeof req.headers.host!=="string"||req.headers.origin!=="https://"+req.headers.host)return res.status(403).json({error:"origin"});
 if(!String(req.headers["content-type"]||"").toLowerCase().startsWith("application/json"))return res.status(415).json({error:"json"});
 let b;try{if(Number(req.headers["content-length"]||0)>6000)throw new CommunityError("invalid_request");b=validate(typeof req.body==="string"?JSON.parse(req.body):req.body);}catch(e){return res.status(e instanceof CommunityError?e.status:400).json({error:e instanceof CommunityError?e.code:"invalid_request"});}
 let db;try{
  const {Client}=require("pg");db=new Client({connectionString:env.DATABASE_URL,connectionTimeoutMillis:5000,statement_timeout:5000,query_timeout:7000});
  await db.connect();await db.query("BEGIN");const r=await execute(db,b,env);await db.query("COMMIT");return res.status(200).json(r);
 }catch(e){if(db)await db.query("ROLLBACK").catch(()=>{});return res.status(e instanceof CommunityError?e.status:503).json({error:e instanceof CommunityError?e.code:"unavailable"});}
 finally{if(db)await db.end().catch(()=>{});}
};
