"use strict";
const {enabled,upload,history,ArchiveError}=require("../lib/event-archive.cjs");
const {authorized}=require("../lib/compete-sync.cjs");
module.exports=async(req,res)=>{
 res.setHeader("Cache-Control","private, no-store");res.setHeader("Referrer-Policy","no-referrer");res.setHeader("X-Content-Type-Options","nosniff");
 const env=process.env;
 if(req.method==="GET")return res.status(200).json({enabled:enabled(env)});
 if(req.method!=="POST"){res.setHeader("Allow","GET, POST");return res.status(405).json({error:"method"});}
 if(!enabled(env))return res.status(503).json({error:"archive_closed"});
 if(!String(req.headers["content-type"]||"").toLowerCase().startsWith("application/json"))return res.status(415).json({error:"json"});
 let b;try{
  if(Number(req.headers["content-length"]||0)>32768)throw new ArchiveError("too_large",413);
  b=typeof req.body==="string"?JSON.parse(req.body):req.body;
  if(!b||typeof b!=="object"||JSON.stringify(b).length>32768)throw new ArchiveError("invalid_request");
  if(b.action==="history"){
   if(req.headers.origin!=="https://"+req.headers.host||typeof req.headers.host!=="string")throw new ArchiveError("origin",403);
  }else if(!authorized(req.headers.authorization,env.TF_COMPETE_SYNC_TOKEN))throw new ArchiveError("operator_required",401);
 }catch(e){return res.status(e.status||400).json({error:e instanceof ArchiveError?e.code:"invalid_request"});}
 let db;try{
  const {Client}=require("pg");db=new Client({connectionString:env.DATABASE_URL,connectionTimeoutMillis:5000,statement_timeout:5000,query_timeout:7000});
  await db.connect();
  const result=b.action==="history"?await history(db,b.recoveryToken):await upload(db,b,req.headers.authorization,env);
  return res.status(200).json(result);
 }catch(e){return res.status(e.status||503).json({error:e instanceof ArchiveError?e.code:e.status===400?"invalid_archive":"unavailable"});}
 finally{if(db)await db.end().catch(()=>{});}
};
