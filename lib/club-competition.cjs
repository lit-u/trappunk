"use strict";
const QR=require("./club-qr-delegation.cjs");
const {ReceiptError}=require("./result-receipt.cjs");
const {adapter}=require("./result-receipt-db.cjs");
const {resolveHash}=require("./profile-connect.cjs");
const {pilotAuthorizedHash}=require("./participant-registration.cjs");
const SS=require("./club-self-service.cjs");
const enabled=e=>QR.enabled(e)&&e.TF_CLUB_COMPETITIONS_ENABLED==="1";
const uuid=s=>typeof s==="string"&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(s);
const int=(n,a,b)=>Number.isInteger(n)&&n>=a&&n<=b;
const date=s=>typeof s==="string"&&/^20[2-9][0-9]-\d\d-\d\d$|^2100-\d\d-\d\d$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;
const exact=(b,keys)=>b&&typeof b==="object"&&!Array.isArray(b)&&Object.keys(b).length===keys.length&&keys.every(k=>Object.hasOwn(b,k));
function validate(b){
 const actions=["list","personal","load","prepare","copy","start","cancel","claim"];
 if(!b||typeof b!=="object"||Array.isArray(b)||!actions.includes(b.action)||!uuid(b.clubId)||typeof b.recoveryToken!=="string"||! /^(?:s1_)?[a-f0-9]{64}$/.test(b.recoveryToken))throw Error("invalid_request");
 const a=b.action,base=["action","clubId","recoveryToken"];
 if(a==="list"||a==="personal"){if(!exact(b,[...base,"page"])||!int(b.page,0,1000))throw Error("invalid_request");}
 else if(!uuid(b.eventId))throw Error("invalid_request");
 else if(a==="prepare"){const v=b.config;if(!exact(b,[...base,"eventId","config"])||!exact(v,["name","date","category","h","c","programs","roster"])||typeof v.name!=="string"||!v.name.trim()||v.name.trim().length>60||/[\u0000-\u001f\u007f]/.test(v.name)||!date(v.date)||!["all","2+","5+","10+","15+","18+","22+","60+"].includes(v.category)||!int(v.h,1,3)||!int(v.c,1,2)||!Array.isArray(v.programs)||!int(v.programs.length,1,8)||v.programs.some(n=>!int(n,1,10))||!Array.isArray(v.roster)||!int(v.roster.length,1,64)||v.roster.some(n=>!int(n,1,2147483647))||new Set(v.roster).size!==v.roster.length)throw Error("invalid_request");}
 else if(a==="copy"){if(!exact(b,[...base,"eventId","config"])||!exact(b.config,["newId","date"])||!uuid(b.config.newId)||!date(b.config.date))throw Error("invalid_request");}
 else if(a==="claim"){if(!exact(b,[...base,"eventId","target","round","token"])||!int(b.target,1,2147483647)||!int(b.round,1,8)||typeof b.token!=="string"||! /^(?:[A-Za-z0-9_-]{131}|[A-Za-z0-9_-]{142})$/.test(b.token))throw Error("invalid_request");}
 else if(!exact(b,[...base,"eventId"]))throw Error("invalid_request");
 return b;
}
const actionSQL="SELECT tf_community.club_competition_action($1,$2,$3,$4,$5::jsonb) AS data";
async function execute(db,b,hash,tx=adapter(db,{restricted:true})){
 if(b.action==="claim")return QR.delegatedClaim(db,tx,b,hash,async(proof,created)=>{
  const result=(await db.query("SELECT tf_community.club_competition_record($1,$2,$3,$4,$5,$6,$7,$8,$9) AS data",[hash,b.clubId,b.eventId,b.target,b.round,proof.device,proof.attempt,proof.proofId,created])).rows[0]?.data;
  if(!result||result.id!==b.eventId)throw new ReceiptError("event_state",409);return result;
 });
 if(b.action==="personal")return (await db.query("SELECT tf_community.club_competition_personal($1,$2,$3) AS data",[hash,b.clubId,b.page])).rows[0].data;
 const config=b.action==="list"?{page:b.page}:b.config||{};
 return (await db.query(actionSQL,[hash,b.clubId,b.action,b.eventId??null,JSON.stringify(config)])).rows[0].data;
}
function handler(env=process.env,makeClient=()=>{const {Client}=require("pg");return new Client({connectionString:env.DATABASE_URL,connectionTimeoutMillis:5000,statement_timeout:5000,query_timeout:7000});}){
 return async(req,res)=>{
 res.setHeader("Cache-Control","private, no-store");res.setHeader("Referrer-Policy","no-referrer");res.setHeader("X-Content-Type-Options","nosniff");
 if(req.method==="GET")return res.status(200).json({enabled:enabled(env),adultOnly:!QR.juniorEnabled(env),junior:QR.juniorEnabled(env)});
 if(req.method!=="POST")return res.status(405).json({error:"method"});
 if(!enabled(env))return res.status(503).json({error:"closed"});
 if(typeof req.headers.host!=="string"||req.headers.origin!=="https://"+req.headers.host)return res.status(403).json({error:"origin"});
 if(!/^application\/json(?:\s*;|$)/i.test(String(req.headers["content-type"]||"")))return res.status(415).json({error:"json"});
 let b;try{if(Number(req.headers["content-length"]||0)>4096)throw Error();b=typeof req.body==="string"?JSON.parse(req.body):req.body;if(!b||JSON.stringify(b).length>4096)throw Error();validate(b);if(b.action==="prepare"&&["2+","5+","10+","15+"].includes(b.config.category)&&!QR.juniorEnabled(env))throw Error();}catch{return res.status(400).json({error:"invalid_request"});}
 let db;try{db=makeClient();await db.connect();await db.query("BEGIN");await db.query("SELECT set_config('tf.club_junior_enabled',$1,true)",[QR.juniorEnabled(env)?"1":"0"]);await db.query("SELECT pg_advisory_xact_lock(827341,20261207)");const hash=await resolveHash(db,env,b.recoveryToken);
 if(!pilotAuthorizedHash(env,hash)&&!await SS.authorize(db,env,b.recoveryToken,hash))throw new ReceiptError("forbidden",403);
 const result=await execute(db,b,hash);if(b.action==="list")result.juniorEnabled=QR.juniorEnabled(env)&&result.juniorEnabled===true;await db.query("COMMIT");return res.status(200).json(result);
 }catch(e){if(db)await db.query("ROLLBACK").catch(()=>{});if(e instanceof ReceiptError)return res.status(e.status).json({error:e.code});
 const known=["settings_mismatch","event_state","event_running","slot_changed","ineligible_roster"];
 const [code,error]=known.includes(e.message)?[e.message==="ineligible_roster"?403:409,e.message]:({"42501":[403,"forbidden"],"22023":[400,"invalid_request"],"22007":[400,"invalid_request"],"23505":[409,"already_claimed"],"55000":[409,"event_state"]})[e.code]||[503,"unavailable"];return res.status(code).json({error});
 }finally{if(db)await db.end().catch(()=>{});}
 };
}
module.exports={enabled,validate,execute,handler};
