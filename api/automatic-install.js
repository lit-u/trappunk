"use strict";
const crypto=require("node:crypto");
const I=require("../lib/automatic-install.cjs");
function handler(env=process.env,makeClient=()=>{const {Client}=require("pg");return new Client({connectionString:env.TF_AUTO_INSTALL_DB_URL,connectionTimeoutMillis:5000,statement_timeout:5000,query_timeout:7000});}){
 return async(req,res)=>{
  res.setHeader("Cache-Control","private, no-store");
  res.setHeader("X-Content-Type-Options","nosniff");
  res.setHeader("Referrer-Policy","no-referrer");
  // Deliberately isolated: no fallback to main DATABASE_URL or Production.
  if(env.VERCEL_ENV!=="preview"||env.TF_AUTO_INSTALL_ENABLED!=="1"||env.TF_AUTO_INSTALL_LEDGER_READY!=="1"||!env.TF_AUTO_INSTALL_DB_URL||env.TF_AUTO_INSTALL_DB_URL===env.DATABASE_URL||!I.hex(env.TF_AUTO_INSTALL_MANIFEST_SHA,64)||!I.hex(env.TF_AUTO_INSTALL_TOKEN_HASH,64)||!I.hex(env.TF_AUTO_VIEW_TOKEN_HASH,64)||env.TF_AUTO_INSTALL_TOKEN_HASH===env.TF_AUTO_VIEW_TOKEN_HASH)return res.status(503).json({error:"install_closed"});
  if(req.method!=="POST")return res.status(405).json({error:"method"});
  if(req.headers.origin&&req.headers.origin!==env.TF_AUTO_INSTALL_ORIGIN)return res.status(403).json({error:"origin"});
  if(!/^application\/json(?:\s*;|$)/i.test(String(req.headers["content-type"]||"")))return res.status(415).json({error:"json"});
  let b,x;
  try{
    if(Number(req.headers["content-length"]||0)>4096)throw Error();
    b=typeof req.body==="string"?JSON.parse(req.body):req.body;
    if(JSON.stringify(b).length>4096)throw Error();
    const m=/^Bearer ([0-9a-f]{64})$/.exec(String(req.headers.authorization||""));
    const hash=b?.action==="list"?env.TF_AUTO_VIEW_TOKEN_HASH:env.TF_AUTO_INSTALL_TOKEN_HASH;
    if(!m||!crypto.timingSafeEqual(crypto.createHash("sha256").update(m[1]).digest(),Buffer.from(hash,"hex")))return res.status(403).json({error:"forbidden"});
    x=I.parse(b,env.TF_AUTO_INSTALL_MANIFEST_SHA);
  }catch(e){return res.status(400).json({error:e instanceof I.InstallError?e.code:"invalid"});}
  let db;
  try{
    db=makeClient();await db.connect();await db.query(x.action==="list"?"BEGIN READ ONLY":"BEGIN");
    const out=await I.execute(db,x,env.TF_AUTO_INSTALL_MANIFEST_SHA);
    await db.query("COMMIT");return res.status(200).json(out);
  }catch(e){if(db)await db.query("ROLLBACK").catch(()=>{});return res.status(e instanceof I.InstallError?e.status:503).json({error:e instanceof I.InstallError?e.code:"unavailable"});}
  finally{if(db)await db.end().catch(()=>{});}
 };
}
module.exports=handler();module.exports.handler=handler;
