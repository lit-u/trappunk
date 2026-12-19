"use strict";
const {hashToken}=require("./participant-registration.cjs"),{randomBytes}=require("node:crypto");
const {decode,authenticate,ReceiptError}=require("./result-receipt.cjs");
const enabled=e=>e.VERCEL_ENV==="preview"&&e.TF_SUPERCLUB_QA_ENABLED==="1"&&e.TF_SUPERCLUB_ISOLATED_DB==="1"&&!!e.DATABASE_URL;
const fields={load:[],createSchool:["name"],addClass:["classCode"],addCard:["classCode","alias","syntheticConsent"],archiveCard:["cardId"],createEvent:["title","classCode","h","c","program","rounds"],closeEvent:["eventId"],claim:["eventId","cardId","token"]};
const fail=()=>{throw Error("invalid");};
const text=(v,max)=>typeof v==="string"&&v.trim().length>=2&&v.trim().length<=max&&/^[\p{L}\p{N} .'-]+$/u.test(v.trim())?v.trim():fail();
const uuid=v=>typeof v==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v)?v:fail();
const cls=v=>typeof v==="string"&&/^(1[0-2]|[1-9])[A-Z]?$/.test(v)?v:fail();
const num=(v,a,b)=>Number.isInteger(v)&&v>=a&&v<=b?v:fail();
function validate(b){
 if(!b||typeof b!=="object"||Array.isArray(b)||!Object.hasOwn(fields,b.action)||typeof b.schoolId!=="string"||!/^[a-z0-9-]{1,48}$/.test(b.schoolId))fail();
 const keys=["action","recoveryToken","schoolId",...fields[b.action]];
 if(Object.keys(b).some(k=>!keys.includes(k))||keys.some(k=>!Object.hasOwn(b,k)))fail();
 const hash=hashToken(b.recoveryToken),p=Object.fromEntries(fields[b.action].map(k=>[k,b[k]]));
 if("name" in p)p.name=text(p.name,60);
 if("title" in p)p.title=text(p.title,60);
 if("alias" in p){p.alias=text(p.alias,20);if(p.syntheticConsent!==true)fail();p.discardedHash=randomBytes(32).toString("hex");}
 if("classCode" in p&&!(b.action==="createEvent"&&p.classCode===""))p.classCode=cls(p.classCode);
 for(const k of ["cardId","eventId"])if(k in p)p[k]=uuid(p[k]);
 if(b.action==="createEvent"){p.h=num(p.h,1,3);p.c=num(p.c,1,2);p.program=num(p.program,1,10);p.rounds=num(p.rounds,1,8);}
 if(b.action==="claim"&&(typeof p.token!=="string"||p.token.length!==131))fail();
 return {hash,school:b.schoolId,action:b.action,p};
}
function handler(env=process.env,makeClient=()=>{const {Client}=require("pg");return new Client({connectionString:env.DATABASE_URL,connectionTimeoutMillis:5000,statement_timeout:5000,query_timeout:7000});}){
 return async(req,res)=>{
  res.setHeader("Cache-Control","private, no-store");res.setHeader("Referrer-Policy","no-referrer");res.setHeader("X-Content-Type-Options","nosniff");
  if(req.method==="GET")return res.status(200).json({enabled:enabled(env),syntheticOnly:true});
  if(req.method!=="POST")return res.status(405).json({error:"method"});
  if(!enabled(env))return res.status(503).json({error:"closed"});
  if(typeof req.headers.host!=="string"||req.headers.origin!=="https://"+req.headers.host)return res.status(403).json({error:"origin"});
  if(!/^application\/json(?:\s*;|$)/i.test(String(req.headers["content-type"]||"")))return res.status(415).json({error:"json"});
  let args;try{const b=typeof req.body==="string"?JSON.parse(req.body):req.body;if(!b||JSON.stringify(b).length>1024||Number(req.headers["content-length"]||0)>1024)fail();args=validate(b);}catch{return res.status(400).json({error:"invalid"});}
  let db;try{
   db=makeClient();await db.connect();await db.query("BEGIN");const {hash,school,action,p}=args;
   if(action==="claim"){const raw=decode(p.token),r=await db.query("SELECT public_der FROM tf_school.key_for($1,$2,$3,$4)",[hash,school,raw.device,raw.keyId]);if(!r.rows.length)throw new ReceiptError("untrusted",403);
    const q=authenticate(raw,r.rows[0].public_der);delete p.token;for(const k of ["device","keyId","attempt","proofId","h","c","program","start","end","outcomes"])p[k]=q[k];}
   const r=await db.query("SELECT tf_school.manage($1,$2,$3,$4::jsonb) AS data",[hash,school,action,JSON.stringify(p)]);await db.query("COMMIT");return res.status(200).json(r.rows[0].data);
  }catch(e){if(db)await db.query("ROLLBACK").catch(()=>{});if(e instanceof ReceiptError)return res.status(e.status).json({error:e.code});
   const known=["forbidden","closed","untrusted","not_found","empty_roster","wrong_settings","check_clock","rounds_full","already_claimed","capacity"];
   const statuses={"42501":403,"22023":400,"22P02":400,"23503":400,"23505":409,"23514":409,"P0002":404};return res.status(statuses[e.code]||503).json({error:known.includes(e.message)?e.message:e.code==="23505"?"duplicate":statuses[e.code]?"invalid":"unavailable"});
  }finally{if(db)await db.end().catch(()=>{});}
 };
}
module.exports={handler,enabled,validate};
