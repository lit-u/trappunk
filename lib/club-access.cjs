"use strict";
const {randomBytes,createHash}=require("node:crypto");
const {hashToken,restrictedPilot,pilotAuthorized}=require("./participant-registration.cjs");
const enabled=e=>restrictedPilot(e)&&!!e.DATABASE_URL&&e.TF_CLUB_ACCESS_ENABLED==="1";
const hash=s=>createHash("sha256").update(s).digest("hex");
const ownerActions=["load","listClub","issue","revokeAll"],joinActions=["redeem","memberships"];
function validate(b){
 if(!b||typeof b!=="object"||Array.isArray(b)||![...ownerActions,...joinActions].includes(b.action))throw Error("invalid_request");
 const keys=["action","recoveryToken",...(b.action==="listClub"?["listed"]:b.action==="redeem"?["invite"]:[])];
 if(Object.keys(b).some(k=>!keys.includes(k))||keys.some(k=>!Object.hasOwn(b,k)))throw Error("invalid_request");
 const actorHash=hashToken(b.recoveryToken);
 if(b.action==="listClub"&&typeof b.listed!=="boolean")throw Error("invalid_request");
 if(b.action==="redeem"&&(typeof b.invite!=="string"||!(/^[a-f0-9]{64}$/.test(b.invite))))throw Error("invalid_request");
 return {actorHash,action:b.action,listed:b.listed??null,inviteHash:b.action==="redeem"?hash(b.invite):null};
}
function handler(env=process.env,makeClient=()=>{const {Client}=require("pg");return new Client({connectionString:env.DATABASE_URL,connectionTimeoutMillis:5000,statement_timeout:5000,query_timeout:7000});}){
 return async(req,res)=>{
  res.setHeader("Cache-Control","private, no-store");res.setHeader("Referrer-Policy","no-referrer");res.setHeader("X-Content-Type-Options","nosniff");
  if(req.method!=="GET"&&req.method!=="POST")return res.status(405).json({error:"method"});
  if(!enabled(env))return req.method==="GET"?res.status(200).json({enabled:false,clubs:[]}):res.status(503).json({error:"closed"});
  let args,invite=null;
  if(req.method==="POST"){
   if(typeof req.headers.host!=="string"||req.headers.origin!=="https://"+req.headers.host)return res.status(403).json({error:"origin"});
   if(!/^application\/json(?:\s*;|$)/i.test(String(req.headers["content-type"]||"")))return res.status(415).json({error:"json"});
   let b;try{b=typeof req.body==="string"?JSON.parse(req.body):req.body;if(Number(req.headers["content-length"]||0)>1024||JSON.stringify(b).length>1024)throw Error("invalid_request");args=validate(b);}catch{return res.status(400).json({error:"invalid_request"});}
   if(ownerActions.includes(args.action)&&!pilotAuthorized(env,b.recoveryToken))return res.status(403).json({error:"forbidden"});
   if(args.action==="issue"){invite=randomBytes(32).toString("hex");args.inviteHash=hash(invite);}
  }
  let db;try{db=makeClient();await db.connect();
   if(req.method==="GET"){const r=await db.query("SELECT tf_community.public_clubs() AS clubs");return res.status(200).json({enabled:true,clubs:r.rows[0].clubs});}
   const r=await db.query("SELECT tf_community.club_access($1,$2,$3,$4) AS data",[args.actorHash,args.action,args.listed,args.inviteHash]);return res.status(200).json({...r.rows[0].data,...(invite?{invite}: {})});
  }catch(e){const errors={"42501":[403,"forbidden"],"22023":[400,"invalid_request"],"23505":[409,"already_member"],"23514":[409,"capacity"],"P0002":[404,"invite_unavailable"]};const [code,error]=errors[e.code]||[503,"unavailable"];return res.status(code).json({error});}
  finally{if(db)await db.end().catch(()=>{});}
 };
}
module.exports={enabled,handler,validate};
