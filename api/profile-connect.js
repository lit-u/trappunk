"use strict";
const {connectEnabled,validate,execute,ConnectError}=require("../lib/profile-connect.cjs");
module.exports=async(req,res)=>{
 res.setHeader("Cache-Control","private, no-store");res.setHeader("Referrer-Policy","no-referrer");res.setHeader("X-Content-Type-Options","nosniff");
 const enabled=connectEnabled(process.env);
 if(req.method==="GET")return res.status(200).json({enabled});
 if(req.method!=="POST"){res.setHeader("Allow","GET, POST");return res.status(405).json({error:"method"});}
 if(!enabled)return res.status(503).json({error:"connect_closed"});
 if(typeof req.headers.host!=="string"||req.headers.origin!=="https://"+req.headers.host)return res.status(403).json({error:"origin"});
 if(!String(req.headers["content-type"]||"").toLowerCase().startsWith("application/json"))return res.status(415).json({error:"json"});
 let body;try{if(Number(req.headers["content-length"]||0)>1024)throw new ConnectError("invalid_request");body=validate(typeof req.body==="string"?JSON.parse(req.body):req.body);}catch(e){return res.status(e instanceof ConnectError?e.status:400).json({error:e instanceof ConnectError?e.code:"invalid_request"});}
 let db;try{
  const {Client}=require("pg");db=new Client({connectionString:process.env.DATABASE_URL,connectionTimeoutMillis:5000,statement_timeout:5000,query_timeout:7000});
  await db.connect();return res.status(200).json(await execute(db,body));
 }catch(e){return res.status(e instanceof ConnectError?e.status:503).json({error:e instanceof ConnectError?e.code:"unavailable"});}
 finally{if(db)await db.end().catch(()=>{});}
};
