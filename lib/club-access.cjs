"use strict";
const {accessHash,resolveHash,isSession}=require("./profile-connect.cjs");
const SS=require("./club-self-service.cjs");
const {randomBytes,createHash}=require("node:crypto");
const {hashToken,restrictedPilot,pilotAuthorized,normalizeProfile}=require("./participant-registration.cjs");
const enabled=e=>restrictedPilot(e)&&!!e.DATABASE_URL&&e.TF_CLUB_ACCESS_ENABLED==="1";
const directoryEnabled=e=>enabled(e)&&e.TF_CLUB_DIRECTORY_ENABLED==="1";
const statsEnabled=e=>directoryEnabled(e)&&e.TF_CLUB_STATISTICS_ENABLED==="1";
const statsActions=["statsLoad","statsMember","statsClub"];
const uuid=s=>typeof s==="string"&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(s);
const slugValid=s=>typeof s==="string"&&/^[a-z0-9][a-z0-9_-]{1,23}$/.test(s);
const hash=s=>createHash("sha256").update(s).digest("hex");
// Admissions stay closed until multi-member clubhouse and revocation are verified.
const admissionsReady=e=>enabled(e)&&e.TF_CLUB_MULTI_MEMBER_READY==="1"&&require("./owner-clubhome.cjs").multi(e);
const onboarding=e=>admissionsReady(e)&&e.TF_CLUB_ONBOARDING_ENABLED==="1";
const ownerActions=["load","listClub","issue","revokeAll","setSlug"],joinActions=["redeem","memberships","registerInvited"];
function validate(b){
 if(!b||typeof b!=="object"||Array.isArray(b)||![...ownerActions,...joinActions,...statsActions].includes(b.action))throw Error("invalid_request");
 const keys=["action","recoveryToken",...(["statsMember","statsClub"].includes(b.action)?["clubId","enabled"]:b.action==="setSlug"?["slug"]:b.action==="listClub"?["listed"]:b.action==="redeem"?["invite"]:b.action==="registerInvited"?["invite","nickname","ageGroup","consent"]:[])];
 if(Object.keys(b).some(k=>!keys.includes(k))||keys.some(k=>!Object.hasOwn(b,k)))throw Error("invalid_request");
 const actorHash=accessHash(b.recoveryToken);
 if(["statsMember","statsClub"].includes(b.action)&&(!uuid(b.clubId)||typeof b.enabled!=="boolean"))throw Error("invalid_request");
 if(b.action==="setSlug"&&!slugValid(b.slug))throw Error("invalid_request");
 if(b.action==="listClub"&&typeof b.listed!=="boolean")throw Error("invalid_request");
 if(["redeem","registerInvited"].includes(b.action)&&(typeof b.invite!=="string"||!(/^[a-f0-9]{64}$/.test(b.invite))))throw Error("invalid_request");
 let name=null,ageGroup=null;
 if(b.action==="registerInvited"){if(b.consent!==true||!["18+","22+","60+"].includes(b.ageGroup))throw Error("invalid_request");name=normalizeProfile({name:b.nickname,city:"",age:null,ownsTfgun:false,consent:true}).name;if(name.length<3)throw Error("invalid_request");ageGroup=b.ageGroup;}
 return {actorHash,action:b.action,listed:b.listed??null,inviteHash:["redeem","registerInvited"].includes(b.action)?hash(b.invite):null,name,ageGroup,slug:b.slug??null,clubId:b.clubId??null,statsValue:b.enabled??null};
}
function handler(env=process.env,makeClient=()=>{const {Client}=require("pg");return new Client({connectionString:env.DATABASE_URL,connectionTimeoutMillis:5000,statement_timeout:5000,query_timeout:7000});}){
 return async(req,res)=>{
  res.setHeader("Cache-Control","private, no-store");res.setHeader("Referrer-Policy","no-referrer");res.setHeader("X-Content-Type-Options","nosniff");
  if(req.method!=="GET"&&req.method!=="POST")return res.status(405).json({error:"method"});
  if(!enabled(env))return req.method==="GET"?res.status(200).json({enabled:false,clubs:[]}):res.status(503).json({error:"closed"});
  let args,invite=null,actorToken=null;
  const query=new URL(req.url||"/api/club-access","https://local.invalid").searchParams,dir=req.query?.directory??query.get("directory"),slug=req.query?.slug??query.get("slug");
  if(req.method==="GET"&&dir==="1"&&(!directoryEnabled(env)||(slug!=null&&!slugValid(slug))))return res.status(directoryEnabled(env)?400:503).json({error:"unavailable"});
  if(req.method==="POST"){
   if(typeof req.headers.host!=="string"||req.headers.origin!=="https://"+req.headers.host)return res.status(403).json({error:"origin"});
   if(!/^application\/json(?:\s*;|$)/i.test(String(req.headers["content-type"]||"")))return res.status(415).json({error:"json"});
   let b;try{b=typeof req.body==="string"?JSON.parse(req.body):req.body;if(Number(req.headers["content-length"]||0)>1024||JSON.stringify(b).length>1024)throw Error("invalid_request");args=validate(b);}catch{return res.status(400).json({error:"invalid_request"});}
   if(["issue","redeem"].includes(args.action)&&!admissionsReady(env))return res.status(503).json({error:"closed"});
   if(args.action==="registerInvited"&&!onboarding(env))return res.status(503).json({error:"closed"});
   if(statsActions.includes(args.action)&&!statsEnabled(env))return res.status(503).json({error:"closed"});
   if(args.action==="setSlug"&&!directoryEnabled(env))return res.status(503).json({error:"closed"});
   actorToken=b.recoveryToken;
   if(ownerActions.includes(args.action)&&!pilotAuthorized(env,b.recoveryToken)&&!SS.selfService(env))return res.status(403).json({error:"forbidden"});
   if(args.action==="issue"){invite=randomBytes(32).toString("hex");args.inviteHash=hash(invite);}
  }
  let db;try{db=makeClient();await db.connect();
   if(req.method==="GET"){if(dir==="1"){const r=await db.query(statsEnabled(env)?"SELECT tf_community.club_directory_stats($1) AS clubs":"SELECT tf_community.club_directory_public($1) AS clubs",[slug??null]);const clubs=r.rows[0].clubs;if(env.TF_PUBLIC_PROFILES_ENABLED==="1"&&Array.isArray(clubs)){const ready=await db.query("SELECT to_regprocedure('tf_community.public_club_members(text,text,boolean,boolean)') IS NOT NULL AS ready");if(ready.rows[0]?.ready){const {qrAccess,youthPublic}=require("./qr-signup.cjs");const m=await db.query("SELECT tf_community.public_club_members($1,$2,$3,$4) AS members",[slug??null,env.TF_OWNER_PILOT_RECOVERY_HASH,qrAccess(env),youthPublic(env)]);const byClub=m.rows[0]?.members||{};for(const c of clubs)c.publicMembers=Array.isArray(byClub[c.slug])?byClub[c.slug]:[];}}return res.status(200).json({enabled:true,clubs});}const r=await db.query("SELECT tf_community.public_clubs() AS clubs");return res.status(200).json({enabled:true,admissions:admissionsReady(env),onboarding:onboarding(env),...(statsEnabled(env)?{stats:true}:{}),clubs:r.rows[0].clubs});}
   if(isSession(actorToken)&&args.action==="registerInvited")return res.status(403).json({error:"forbidden"});
   args.actorHash=await resolveHash(db,env,actorToken);
   if(statsActions.includes(args.action)){const r=await db.query("SELECT tf_community.club_stats_settings($1,$2,$3,$4) AS data",[args.actorHash,args.clubId,args.action==="statsMember"?args.statsValue:null,args.action==="statsClub"?args.statsValue:null]);return res.status(200).json(r.rows[0].data);}
   if(ownerActions.includes(args.action)&&!await SS.authorize(db,env,actorToken,args.actorHash))return res.status(403).json({error:"forbidden"});
   if(args.action==="setSlug"){const r=await db.query("SELECT tf_community.club_address($1,$2) AS data",[args.actorHash,args.slug]);const state=await db.query("SELECT tf_community.club_access($1,'load',NULL,NULL) AS data",[args.actorHash]);return res.status(200).json({...state.rows[0].data,...r.rows[0].data,admissions:admissionsReady(env),onboarding:onboarding(env)});}
   if(args.action==="registerInvited"){const r=await db.query("SELECT tf_community.register_invited($1,$2,$3,$4) AS data",[args.actorHash,args.inviteHash,args.name,args.ageGroup]);return res.status(200).json(r.rows[0].data);}
   const r=await db.query("SELECT tf_community.club_access($1,$2,$3,$4) AS data",[args.actorHash,args.action,args.listed,args.inviteHash]);const address=directoryEnabled(env)&&ownerActions.includes(args.action)?(await db.query("SELECT tf_community.club_address($1,NULL) AS data",[args.actorHash])).rows[0].data:{};return res.status(200).json({...r.rows[0].data,...address,admissions:admissionsReady(env),onboarding:onboarding(env),...(invite?{invite}: {})});
  }catch(e){const errors={"42501":[403,"forbidden"],"22023":[400,"invalid_request"],"23505":[409,"already_member"],"23514":[409,"capacity"],"P0002":[404,"invite_unavailable"]};const [code,error]=errors[e.code]||[503,"unavailable"];return res.status(code).json({error});}
  finally{if(db)await db.end().catch(()=>{});}
 };
}
module.exports={enabled,admissionsReady,onboarding,handler,validate};
