"use strict";
const A=require("../lib/admin-auth.cjs");
module.exports=async(req,res)=>{
  res.setHeader("Cache-Control","private, no-store");
  res.setHeader("Referrer-Policy","no-referrer");
  res.setHeader("X-Content-Type-Options","nosniff");
  const c=A.config(process.env);
  if(!c)return res.status(503).json({error:"admin_closed"});
  if(req.method!=="POST"){res.setHeader("Allow","POST");return res.status(405).json({error:"method"});}
  if(!A.originAllowed(req.headers,c))return res.status(403).json({error:"origin"});
  if(!/^application\/json(?:\s*;|$)/i.test(String(req.headers["content-type"]||"")))return res.status(415).json({error:"json"});
  let b;
  try{
    if(Number(req.headers["content-length"]||0)>1024)throw Error();
    b=typeof req.body==="string"?JSON.parse(req.body):req.body;
    if(!b||Array.isArray(b)||JSON.stringify(b).length>1024||!["login","status","logout"].includes(b.action))throw Error();
    if(Object.keys(b).some(k=>k!=="action"&&!(b.action==="login"&&k==="recoveryToken")))throw Error();
  }catch{return res.status(400).json({error:"invalid"});}
  if(b.action==="login"&&!A.rootMatches(b.recoveryToken,c))return res.status(403).json({error:"forbidden"});
  let db;
  try{
    const {Client}=require("pg");
    db=new Client({connectionString:process.env.DATABASE_URL,connectionTimeoutMillis:5000,statement_timeout:5000,query_timeout:7000});
    await db.connect();
    const token=A.sessionToken(req.headers.cookie);
    if(b.action==="login"){
      await db.query("BEGIN");
      const next=await A.issue(db,c,b.recoveryToken);
      await db.query("COMMIT");
      if(!next)return res.status(403).json({error:"forbidden"});
      res.setHeader("Set-Cookie",A.cookie(next));
      return res.status(200).json({authorized:true});
    }
    if(b.action==="logout"){
      await A.revoke(db,c,token);
      res.setHeader("Set-Cookie",A.cookie(null));
      return res.status(200).json({authorized:false});
    }
    if(!await A.authorized(db,c,token))return res.status(403).json({error:"forbidden"});
    return res.status(200).json({authorized:true});
  }catch{
    if(db)await db.query("ROLLBACK").catch(()=>{});
    return res.status(503).json({error:"unavailable"});
  }finally{if(db)await db.end().catch(()=>{});}
};
