"use strict";
const A=require("../lib/admin-auth.cjs");
const {createHash,createPublicKey}=require("node:crypto");

function parse(body){
  if(!body||typeof body!=="object"||Array.isArray(body)||
    Object.keys(body).sort().join(",")!=="hardware,keyId,publicDer,sha256")throw Error("invalid");
  const {hardware,keyId,publicDer,sha256}=body;
  if(typeof hardware!=="string"||!/^[0-9A-Fa-f]{12}$/.test(hardware)||
     hardware==="000000000000"||(parseInt(hardware.slice(0,2),16)&1)||
     typeof keyId!=="string"||!/^[0-9A-Fa-f]{8}$/.test(keyId)||
     typeof publicDer!=="string"||!/^[0-9a-f]{182}$/.test(publicDer)||
     typeof sha256!=="string"||!/^[0-9a-f]{64}$/.test(sha256))throw Error("invalid");
  const der=Buffer.from(publicDer,"hex"),id=parseInt(keyId,16);
  if(!id||id===0xffffffff||createHash("sha256").update(der).digest("hex")!==sha256||
     parseInt(sha256.slice(0,8),16)!==id)throw Error("invalid");
  const key=createPublicKey({key:der,format:"der",type:"spki"});
  if(key.asymmetricKeyType!=="ec"||key.asymmetricKeyDetails?.namedCurve!=="prime256v1"||
     !key.export({format:"der",type:"spki"}).equals(der))throw Error("invalid");
  return {device:hardware.toLowerCase(),id,der};
}

async function inspect(db,x){
  const d=await db.query("SELECT enabled,school_id FROM public.tf_result_devices WHERE device=$1",[x.device]);
  const k=await db.query("SELECT device,key_id,public_der,enabled FROM public.tf_result_keys WHERE device=$1 OR public_der=$2",[x.device,x.der]);
  const rows=k.rows;
  if(!d.rows.length&&!rows.length)return "UNREGISTERED";
  if(d.rows.length!==1||!d.rows[0].enabled||d.rows[0].school_id!==null||rows.length!==1)return "CONFLICT";
  const r=rows[0];
  return r.device===x.device&&Number(r.key_id)===x.id&&r.enabled===true&&
    Buffer.isBuffer(r.public_der)&&r.public_der.equals(x.der)?"EXACT_ACTIVE_KEY":"CONFLICT";
}

async function handler(req,res){
  res.setHeader("Cache-Control","private, no-store");
  res.setHeader("Referrer-Policy","no-referrer");
  res.setHeader("X-Content-Type-Options","nosniff");
  const c=A.config(process.env);
  if(!c||process.env.TF_ADMIN_INSTALL_CHECK!=="1")return res.status(503).json({error:"install_closed"});
  if(req.method!=="POST"){res.setHeader("Allow","POST");return res.status(405).json({error:"method"});}
  if(!A.originAllowed(req.headers,c))return res.status(403).json({error:"origin"});
  if(!/^application\/json(?:\s*;|$)/i.test(String(req.headers["content-type"]||"")))return res.status(415).json({error:"json"});
  const token=A.sessionToken(req.headers.cookie);
  if(!token)return res.status(403).json({error:"forbidden"});
  let x;
  try{
    if(Number(req.headers["content-length"]||0)>1024)throw Error();
    const b=typeof req.body==="string"?JSON.parse(req.body):req.body;
    if(JSON.stringify(b).length>1024)throw Error();
    x=parse(b);
  }catch{return res.status(400).json({error:"invalid"});}
  let db;
  try{
    const {Client}=require("pg");
    db=new Client({connectionString:process.env.DATABASE_URL,connectionTimeoutMillis:5000,statement_timeout:5000,query_timeout:7000});
    await db.connect();
    await db.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
    if(!await A.authorized(db,c,token)){
      await db.query("ROLLBACK");return res.status(403).json({error:"forbidden"});
    }
    const status=await inspect(db,x);
    await db.query("COMMIT");
    return res.status(200).json({status,registryKeyMatches:status==="EXACT_ACTIVE_KEY",
      proofOfPossession:false,installComplete:false,writesPerformed:false});
  }catch{
    if(db)await db.query("ROLLBACK").catch(()=>{});
    return res.status(503).json({error:"unavailable"});
  }finally{if(db)await db.end().catch(()=>{});}
}
module.exports=handler;
module.exports.parse=parse;
module.exports.inspect=inspect;
