"use strict";
const {resolveHash}=require("./profile-connect.cjs");
const {restrictedPilot,pilotAuthorizedHash}=require("./participant-registration.cjs");
const {sanitizeImage}=require("./private-gallery.cjs");
const SS=require("./club-self-service.cjs");
const enabled=e=>restrictedPilot(e)&&!!e.DATABASE_URL&&e.TF_CLUB_ACCESS_ENABLED==="1"&&e.TF_CLUB_GALLERY_ENABLED==="1";
const publicEnabled=e=>enabled(e)&&e.TF_CLUB_DIRECTORY_ENABLED==="1"&&e.TF_CLUB_GALLERY_PUBLIC_ENABLED==="1";
const uuid=s=>typeof s==="string"&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(s);
function validate(b){if(!b||typeof b!=="object"||Array.isArray(b)||!["access","list","add","remove","share","approve"].includes(b.action)||!uuid(b.clubId)||typeof b.recoveryToken!=="string"||! /^(?:s1_)?[a-f0-9]{64}$/.test(b.recoveryToken)||!Number.isInteger(b.page)||b.page<0||b.page>8)throw Error("invalid_request");
 const keys=["action","clubId","recoveryToken","page",...(["access","list"].includes(b.action)?[]:["id"]),...(b.action==="add"?["image","caption"]:[]),...(["add","share","approve"].includes(b.action)?["share"]:[])];
 if(Object.keys(b).some(k=>!keys.includes(k))||keys.some(k=>!Object.hasOwn(b,k))||!["access","list"].includes(b.action)&&!uuid(b.id)||["add","share","approve"].includes(b.action)&&typeof b.share!=="boolean"||b.action==="add"&&(typeof b.caption!=="string"||b.caption.length>160||/[\u0000-\u001f\u007f]/.test(b.caption)||typeof b.image!=="string"||b.image.length>53336))throw Error("invalid_request");
 return b;}
function handler(env=process.env,makeClient=()=>{const {Client}=require("pg");return new Client({connectionString:env.DATABASE_URL,connectionTimeoutMillis:5000,statement_timeout:5000,query_timeout:7000});}){
 return async(req,res)=>{
 res.setHeader("Cache-Control","private, no-store");res.setHeader("Referrer-Policy","no-referrer");res.setHeader("X-Content-Type-Options","nosniff");
 if(req.method!=="GET"&&req.method!=="POST")return res.status(405).json({error:"method"});
 const query=new URL(req.url||"/api/club-gallery","https://local.invalid").searchParams,slug=req.query?.slug??query.get("slug");
 if(req.method==="GET"&&slug==null)return res.status(200).json({enabled:enabled(env),public:publicEnabled(env),limit:100,adultOnly:true});
 if(!enabled(env)||req.method==="GET"&&!publicEnabled(env))return res.status(503).json({error:"closed"});
 let b,page=0;
 if(req.method==="GET"){page=Number(req.query?.page??query.get("page")??0);if(typeof slug!=="string"||!/^[a-z0-9][a-z0-9_-]{1,23}$/.test(slug)||!Number.isInteger(page)||page<0||page>8)return res.status(400).json({error:"invalid_request"});}
 else{if(typeof req.headers.host!=="string"||req.headers.origin!=="https://"+req.headers.host)return res.status(403).json({error:"origin"});
 if(!/^application\/json(?:\s*;|$)/i.test(String(req.headers["content-type"]||"")))return res.status(415).json({error:"json"});
 try{if(Number(req.headers["content-length"]||0)>60000)return res.status(413).json({error:"size"});b=typeof req.body==="string"?JSON.parse(req.body):req.body;if(!b||JSON.stringify(b).length>60000)throw Error();validate(b);}catch{return res.status(400).json({error:"invalid_request"});}}
 let db;try{db=makeClient();await db.connect();if(req.method==="GET"){const r=await db.query("SELECT tf_community.club_gallery_public($1,$2) AS data",[slug,page]);return res.status(200).json(r.rows[0].data);}
 const hash=await resolveHash(db,env,b.recoveryToken);if(!pilotAuthorizedHash(env,hash)&&!await SS.authorize(db,env,b.recoveryToken,hash))return res.status(403).json({error:"forbidden"});
 const sql="SELECT tf_community.club_gallery($1,$2,$3,$4,$5,$6,$7,$8) AS data";let image=null;
 if(b.action==="add"){await db.query(sql,[hash,b.clubId,"access",null,null,null,null,0]);try{image=sanitizeImage(b.image);}catch{return res.status(400).json({error:"invalid_photo"});}}
 const r=await db.query(sql,[hash,b.clubId,b.action,b.id??null,b.caption?.trim()??null,image,b.share??null,b.page]);return res.status(200).json(r.rows[0].data);
 }catch(e){const [code,error]=({"42501":[403,"forbidden"],"22023":[400,"invalid_request"],"23505":[409,"photo_conflict"],"23514":[409,"photo_limit"]})[e.code]||[503,"unavailable"];return res.status(code).json({error});}
 finally{if(db)await db.end().catch(()=>{});}
 };
}
module.exports={enabled,publicEnabled,validate,handler};