"use strict";
const {enabled:chartsEnabled}=require("./qr-charts.js");
const {actor,adult}=require("../lib/community-charts-db.cjs");
const {isSession}=require("../lib/profile-connect.cjs");
const QA=require("../lib/clubhouse-qa-scope.cjs");
const enabled=e=>chartsEnabled(e)&&QA.enabled(e)&&e.TF_SUNS_ENABLED==="1";
function handler(env=process.env,makeClient=()=>{const {Client}=require("pg");return new Client({connectionString:env.DATABASE_URL,connectionTimeoutMillis:5000,statement_timeout:5000,query_timeout:7000});}){
 return async(req,res)=>{
  res.setHeader("Cache-Control","private, no-store");res.setHeader("Referrer-Policy","no-referrer");res.setHeader("X-Content-Type-Options","nosniff");
  if(req.method==="GET")return res.status(200).json({enabled:enabled(env)});
  if(req.method!=="POST")return res.status(405).json({error:"method"});
  if(!enabled(env))return res.status(503).json({error:"suns_closed"});
  if(typeof req.headers.host!=="string"||req.headers.origin!=="https://"+req.headers.host)return res.status(403).json({error:"origin"});
  if(!String(req.headers["content-type"]||"").toLowerCase().startsWith("application/json"))return res.status(415).json({error:"json"});
  let b;try{b=typeof req.body==="string"?JSON.parse(req.body):req.body;if(!b||typeof b!=="object"||Array.isArray(b)||JSON.stringify(b).length>1024||b.action!=="wallet"||typeof b.recoveryToken!=="string"||Object.keys(b).some(k=>!["action","recoveryToken"].includes(k)))throw Error("input");}catch{return res.status(400).json({error:"invalid_request"});}
  let db;try{
   if(isSession(b.recoveryToken))throw Error("forbidden");
   db=makeClient();await db.connect();await db.query("BEGIN");
   const p=await actor(db,b.recoveryToken,env,true);if(!adult(p)||p.suspended||!QA.allowed(env,p.id))throw Error("forbidden");
   const {rows}=await db.query("SELECT tf_suns.wallet($1) AS wallet",[p.id]);await db.query("COMMIT");return res.status(200).json(rows[0].wallet);
  }catch(e){if(db)await db.query("ROLLBACK").catch(()=>{});return res.status(e.code==="42501"||["forbidden","profile_required"].includes(e.message)?403:503).json({error:"unavailable"});}
  finally{if(db)await db.end().catch(()=>{});}
 };
}
const suns=handler(),family=require("../lib/family-api.cjs"),ownerClub=require("../lib/owner-club.cjs").handler(),gallery=require("../lib/private-gallery.cjs").handler(),avatar=require("../lib/club-avatar.cjs").handler(),clubhome=require("../lib/owner-clubhome.cjs").handler(),clubAccess=require("../lib/club-access.cjs").handler(),clubMembership=require("../lib/club-membership.cjs").handler(),clubGallery=require("../lib/club-gallery.cjs").handler(),clubQr=require("../lib/club-qr-delegation.cjs").handler(),clubCompetition=require("../lib/club-competition.cjs").handler();
module.exports=(req,res)=>{
 let url;try{url=new URL(req.url||"/api/suns","https://local.invalid");}catch{return res.status(400).json({error:"invalid_request"});}
 const mode=req.query?.module??url.searchParams.get("module");
 if(mode==="club-competition"||url.pathname==="/api/club-competition")return clubCompetition(req,res);
 if(mode==="club-qr"||url.pathname==="/api/club-qr")return clubQr(req,res);
 if(mode==="club-gallery"||url.pathname==="/api/club-gallery")return clubGallery(req,res);
 if(mode==="club-membership"||url.pathname==="/api/club-membership")return clubMembership(req,res);
 if(mode==="club-access"||url.pathname==="/api/club-access")return clubAccess(req,res);
 if(mode==="clubhome"||url.pathname==="/api/clubhome")return clubhome(req,res);
 if(mode==="club-avatar"||url.pathname==="/api/club-avatar")return avatar(req,res);
 if(mode==="gallery"||url.pathname==="/api/gallery")return gallery(req,res);
 if(mode==="owner-club"||url.pathname==="/api/owner-club")return ownerClub(req,res);
 if(mode==="family"||url.pathname==="/api/family")return family(req,res);
 if(mode!=null)return res.status(404).json({error:"not_found"});
 return suns(req,res);
};
module.exports.handler=handler;module.exports.enabled=enabled;
