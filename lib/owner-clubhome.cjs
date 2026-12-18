"use strict";
const {hashToken,restrictedPilot,pilotAuthorized}=require("./participant-registration.cjs");
const {cleanText}=require("./community.cjs"),LIFE=require("./etc-life.cjs");
const enabled=e=>restrictedPilot(e)&&!!e.DATABASE_URL&&e.TF_OWNER_CLUB_ENABLED==="1"&&e.TF_OWNER_CLUBHOME_ENABLED==="1";
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const fail=()=>{throw Error("invalid_request");},id=v=>typeof v==="string"&&UUID.test(v)?v:fail();
const keys={load:[],createTeam:["clubId","name","format","emblem","theme"],inviteTeam:["teamId","self"],respondTeam:["teamId","accept"],archiveTeam:["teamId"],leaveTeam:["teamId"],lifeLoad:["clubId"],post:["clubId","kind","text"],calendarAdd:["clubId","title","date","kind","annual"],calendarCancel:["clubId","eventId"],rsvp:["clubId","eventId","occurrence","response"],prefs:["clubId","share","birthday"],honor:["clubId","handle","kind","note"],honorRevoke:["clubId","honorId"]};
function validate(b){
 if(!b||typeof b!=="object"||Array.isArray(b)||!Object.hasOwn(keys,b.action))fail();
 const allowed=["action","recoveryToken",...keys[b.action]];
 if(Object.keys(b).some(k=>!allowed.includes(k))||allowed.some(k=>!Object.hasOwn(b,k)))fail();
 const hash=hashToken(b.recoveryToken),p=Object.fromEntries(keys[b.action].map(k=>[k,b[k]]));
 for(const k of ["clubId","teamId","eventId","honorId"])if(Object.hasOwn(p,k))id(p[k]);
 const a=b.action;
 if(a==="createTeam"){if(typeof p.name!=="string")fail();p.name=p.name.trim();if(p.name.length<2||p.name.length>40||!/^[\p{L}\p{N} &.'-]+$/u.test(p.name)||!["x1+1","x2","x3","x5"].includes(p.format)||!["clay","fox","owl","rocket","wave","bolt","crown","star"].includes(p.emblem)||!["violet","ocean","forest","sunset"].includes(p.theme))fail();}
 if(a==="inviteTeam"&&p.self!==true||a==="respondTeam"&&typeof p.accept!=="boolean")fail();
 if(a==="post"){if(!["chat","announcement"].includes(p.kind))fail();p.text=cleanText(p.text,1000,{peer:true});}
 if(a==="calendarAdd"){if(!LIFE.dateOK(p.date)||!LIFE.kinds.includes(p.kind)||p.annual!==false)fail();p.title=cleanText(p.title,100,{peer:true});}
 if(a==="rsvp"&&(!LIFE.dateOK(p.occurrence)||!["yes","no","maybe"].includes(p.response)))fail();
 if(a==="prefs"&&(typeof p.share!=="boolean"||p.birthday!==""&&!LIFE.birthdayOK(p.birthday)))fail();
 if(a==="honor"){if(typeof p.handle!=="string"||!/^@?[a-z0-9][a-z0-9_-]{2,23}$/.test(p.handle)||!LIFE.honors.includes(p.kind)||typeof p.note!=="string")fail();p.note=p.note.trim()?cleanText(p.note,160,{peer:true}):"";}
 return [hash,a,JSON.stringify(p)];
}
function handler(env=process.env,makeClient=()=>{const {Client}=require("pg");return new Client({connectionString:env.DATABASE_URL,connectionTimeoutMillis:5000,statement_timeout:5000,query_timeout:7000});}){
 return async(req,res)=>{
  res.setHeader("Cache-Control","private, no-store");res.setHeader("Referrer-Policy","no-referrer");res.setHeader("X-Content-Type-Options","nosniff");
  if(req.method==="GET")return res.status(200).json({enabled:enabled(env)});
  if(req.method!=="POST")return res.status(405).json({error:"method"});
  if(!enabled(env))return res.status(503).json({error:"closed"});
  if(typeof req.headers.host!=="string"||req.headers.origin!=="https://"+req.headers.host)return res.status(403).json({error:"origin"});
  if(!/^application\/json(?:\s*;|$)/i.test(String(req.headers["content-type"]||"")))return res.status(415).json({error:"json"});
  let b,args;try{b=typeof req.body==="string"?JSON.parse(req.body):req.body;if(!b||Number(req.headers["content-length"]||0)>4096||JSON.stringify(b).length>4096)fail();}catch{return res.status(400).json({error:"invalid_request"});}
  if(!pilotAuthorized(env,b.recoveryToken))return res.status(403).json({error:"forbidden"});
  try{args=validate(b);}catch(e){return res.status(400).json({error:e.code==="contact_details"?"contact_details":"invalid_request"});}
  let db;try{db=makeClient();await db.connect();const r=await db.query("SELECT tf_community.owner_clubhome($1,$2,$3::jsonb) AS data",args);const data=r.rows[0].data;if(data.prefs?.share&&data.prefs.birthday){const date=LIFE.nextAnnual(data.prefs.birthday,new Date().toISOString().slice(0,10));if(date)data.birthdays=[{handle:data.selfHandle||"Me",date}];}delete data.selfHandle;return res.status(200).json(data);}
  catch(e){const codes={"42501":[403,"forbidden"],"22023":[400,e.message==="mixed_category_required"?"mixed_category_required":"invalid_request"],"22P02":[400,"invalid_request"],"23505":[409,"already_member"],"23514":[409,"capacity"],"P0002":[404,"not_available"]};const [status,error]=codes[e.code]||[503,"unavailable"];return res.status(status).json({error});}
  finally{if(db)await db.end().catch(()=>{});}
 };
}
module.exports={enabled,handler,validate};
