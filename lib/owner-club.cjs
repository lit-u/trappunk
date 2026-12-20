"use strict";
const {accessHash,resolveHash,isSession}=require("./profile-connect.cjs");
const {hashToken,restrictedPilot,pilotAuthorized}=require("./participant-registration.cjs");
const SS=require("./club-self-service.cjs");
const EMBLEMS=["clay","fox","owl","rocket","wave","bolt","crown","star","alien","stone","chili","skull","tooth","cockroach","mushroom","shrimp","ufo","lobster","underpants","troll"],THEMES=["violet","ocean","forest","sunset","pink","lime","black"];
const enabled=e=>restrictedPilot(e)&&!!e.DATABASE_URL&&e.TF_OWNER_CLUB_ENABLED==="1";
function validate(b){
 if(!b||typeof b!=="object"||Array.isArray(b)||!["load","create","edit"].includes(b.action)||typeof b.recoveryToken!=="string"||!(/^(?:s1_)?[a-f0-9]{64}$/.test(b.recoveryToken)))throw Error("invalid_request");
 const keys=b.action==="load"?["action","recoveryToken"]:["action","recoveryToken","name","city","country","emblem","theme",...(b.action==="create"?["adult","consent"]:[])];
 if(Object.keys(b).some(k=>!keys.includes(k)))throw Error("invalid_request");
 if(b.action==="load")return [accessHash(b.recoveryToken),b.action,null,null,null,null,null,null,false];
 const clean=(v,min,max)=>{if(typeof v!=="string")throw Error("invalid_request");v=v.trim().replace(/ +/g," ");if(v.length<min||v.length>max||v&&!/^[\p{L}\p{N} &.'-]+$/u.test(v))throw Error("invalid_request");return v;};
 const name=clean(b.name,2,40),label=name.normalize("NFD").replace(/\p{M}/gu,"").toUpperCase().replace(/[^A-Z0-9 -]/g,"").trim().slice(0,20).trim();
 if(!/^[A-Z0-9][A-Z0-9 -]{0,19}$/.test(label)||typeof b.country!=="string"||b.country&&!/^[A-Z]{2}$/.test(b.country)||!EMBLEMS.includes(b.emblem)||!THEMES.includes(b.theme)||b.action==="create"&&!(b.adult===true&&!Object.hasOwn(b,"consent")||b.consent===true&&!Object.hasOwn(b,"adult")))throw Error("invalid_request");
 return [accessHash(b.recoveryToken),b.action,name,label,clean(b.city,0,40),b.country,b.emblem,b.theme,b.adult===true||b.consent===true];
}
function handler(env=process.env,makeClient=()=>{const {Client}=require("pg");return new Client({connectionString:env.DATABASE_URL,connectionTimeoutMillis:5000,statement_timeout:5000,query_timeout:7000});}){
 return async(req,res)=>{
  res.setHeader("Cache-Control","private, no-store");res.setHeader("Referrer-Policy","no-referrer");res.setHeader("X-Content-Type-Options","nosniff");
  if(req.method==="GET")return res.status(200).json({enabled:enabled(env),...(SS.selfService(env)?{selfService:true}:{})});
  if(req.method!=="POST")return res.status(405).json({error:"method"});
  if(!enabled(env))return res.status(503).json({error:"closed"});
  if(typeof req.headers.host!=="string"||req.headers.origin!=="https://"+req.headers.host)return res.status(403).json({error:"origin"});
  if(!String(req.headers["content-type"]||"").toLowerCase().startsWith("application/json"))return res.status(415).json({error:"json"});
  let b,args;try{b=typeof req.body==="string"?JSON.parse(req.body):req.body;if(Number(req.headers["content-length"]||0)>1024||JSON.stringify(b).length>1024)throw Error("invalid_request");args=validate(b);}catch{return res.status(400).json({error:"invalid_request"});}
  if(!pilotAuthorized(env,b.recoveryToken)&&!SS.selfService(env))return res.status(403).json({error:"forbidden"});
  let db;try{db=makeClient();await db.connect();args[0]=await resolveHash(db,env,b.recoveryToken);if(!await SS.authorize(db,env,b.recoveryToken,args[0]))return res.status(403).json({error:"forbidden"});const r=await db.query("SELECT tf_community.owner_club($1,$2,$3,$4,$5,$6,$7,$8,$9) AS club",[...args]);return res.status(200).json(r.rows[0].club);}
  catch(e){return res.status(e.code==="42501"?403:e.code==="22023"?400:503).json({error:e.code==="42501"?"forbidden":e.code==="22023"?"invalid_request":"unavailable"});}
  finally{if(db)await db.end().catch(()=>{});}
 };
}
module.exports={enabled,handler,validate};
