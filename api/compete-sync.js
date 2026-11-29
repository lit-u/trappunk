"use strict";
const crypto=require("node:crypto");
const {Client}=require("pg");
const {normalize,merge,publicSnapshot,authorized,MAX_BODY,hex16}=require("../lib/compete-sync.cjs");
module.exports=async function handler(req,res){
  res.setHeader("Cache-Control","private, no-store");
  res.setHeader("X-Content-Type-Options","nosniff");
  res.setHeader("Referrer-Policy","no-referrer");
  const method=req.method;
  if(method!=="GET"&&method!=="POST"){res.setHeader("Allow","GET, POST");return res.status(405).json({error:"Method not allowed"});}
  if(method==="POST"&&!authorized(req.headers.authorization,process.env.TF_COMPETE_SYNC_TOKEN))return res.status(401).json({error:"Unauthorized"});
  let next,code;
  try{
    if(method==="POST"){
      if(!String(req.headers["content-type"]||"").toLowerCase().startsWith("application/json"))return res.status(415).json({error:"JSON required"});
      if(Number(req.headers["content-length"]||0)>MAX_BODY)return res.status(413).json({error:"Payload too large"});
      const body=typeof req.body==="string"?JSON.parse(req.body):req.body;
      next=normalize(body);
    }else{
      code=typeof req.query?.code==="string"?req.query.code.toLowerCase():"";
      if(!hex16.test(code))return res.status(400).json({error:"Invalid view code"});
    }
  }catch(e){return res.status(400).json({error:e.status===400?e.message:"Invalid JSON"});}
  if(!process.env.DATABASE_URL)return res.status(503).json({error:"Sync storage not configured"});
  const db=new Client({connectionString:process.env.DATABASE_URL,connectionTimeoutMillis:5000,statement_timeout:5000,query_timeout:7000});
  let transaction=false;
  try{
    await db.connect();
    if(method==="GET"){
      const r=await db.query("SELECT snapshot,updated_at FROM tf_compete_events WHERE view_code=$1",[code]);
      if(!r.rowCount)return res.status(404).json({error:"Event not found"});
      return res.status(200).json({...publicSnapshot(r.rows[0].snapshot),updatedAt:r.rows[0].updated_at});
    }
    await db.query("BEGIN");transaction=true;
    // INSERT first obtains the unique event lock even for concurrent initial syncs.
    await db.query("INSERT INTO tf_compete_events(event_id,view_code,snapshot) VALUES($1,$2,$3::jsonb) ON CONFLICT(event_id) DO NOTHING",[next.event,crypto.randomBytes(8).toString("hex"),JSON.stringify(next)]);
    const r=await db.query("SELECT view_code,snapshot FROM tf_compete_events WHERE event_id=$1 FOR UPDATE",[next.event]);
    const combined=merge(r.rows[0].snapshot,next);
    await db.query("UPDATE tf_compete_events SET snapshot=$2::jsonb,updated_at=now() WHERE event_id=$1",[next.event,JSON.stringify(combined)]);
    await db.query("COMMIT");transaction=false;
    const body=JSON.stringify({code:r.rows[0].view_code});
    res.setHeader("Content-Type","application/json; charset=utf-8");
    res.setHeader("Content-Length",Buffer.byteLength(body));
    return res.status(200).end(body);
  }catch(e){
    if(transaction)await db.query("ROLLBACK").catch(()=>{});
    if(e.status===409)return res.status(409).json({error:e.message});
    console.error("TF COMPETE sync failed",e.code||e.name);
    return res.status(503).json({error:"Sync unavailable; local results remain saved"});
  }finally{await db.end().catch(()=>{});}
};
