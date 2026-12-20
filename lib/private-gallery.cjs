"use strict";
const {accessHash,resolveHash,isSession}=require("./profile-connect.cjs");
const {hashToken,restrictedPilot,pilotAuthorized,pilotAuthorizedHash}=require("./participant-registration.cjs");
const {youthAccess,qrAccess,clubAccess}=require("./qr-signup.cjs");
const adultGallery=e=>(qrAccess(e)||clubAccess(e))&&e.TF_ADULT_PRIVATE_GALLERY_ENABLED==="1";
const youthGallery=e=>youthAccess(e)&&e.TF_YOUTH_PRIVATE_GALLERY_ENABLED==="1";
const enabled=e=>restrictedPilot(e)&&!!e.DATABASE_URL&&e.TF_PRIVATE_GALLERY_ENABLED==="1";
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
function sanitizeImage(s,{square=false}={}){
 if(typeof s!=="string"||s.length>53336||!(/^[A-Za-z0-9+/]+={0,2}$/.test(s)))throw Error("invalid_photo");
 const raw=Buffer.from(s,"base64");if(raw.length>40000||raw.length<4||raw.toString("base64")!==s||raw[0]!==255||raw[1]!==216||raw[raw.length-2]!==255||raw[raw.length-1]!==217)throw Error("invalid_photo");
 // Bound the decoder before parsing; rebuild JPEG from pixels to discard all EXIF and other metadata.
 const jpeg=require("jpeg-js");let decoded;
 try{decoded=jpeg.decode(raw,{useTArray:true,formatAsRGBA:true,tolerantDecoding:false,maxResolutionInMP:0.24,maxMemoryUsageInMB:16});}catch{throw Error("invalid_photo");}
 if(decoded.width<1||decoded.width>600||decoded.height<1||decoded.height>400||decoded.data.length!==decoded.width*decoded.height*4)throw Error("invalid_photo");
 if(square&&(decoded.width!==decoded.height||decoded.width>320))throw Error("invalid_photo");
 for(const quality of [82,72,60,48,36,25]){
  const out=Buffer.from(jpeg.encode({data:decoded.data,width:decoded.width,height:decoded.height},quality).data);
  if(out.length<=40000)return out;
 }
 throw Error("invalid_photo");
}
function validate(b){
 if(!b||typeof b!=="object"||Array.isArray(b)||!["list","add","edit","remove"].includes(b.action)||typeof b.recoveryToken!=="string"||!(/^(?:s1_)?[a-f0-9]{64}$/.test(b.recoveryToken)))throw Error("invalid_request");
 const keys=["action","recoveryToken",...(b.action==="list"?[]:["id"]),...(["add","edit"].includes(b.action)?["caption"]:[]),...(b.action==="add"?["image"]:[])];
 if(Object.keys(b).some(k=>!keys.includes(k))||keys.some(k=>!Object.hasOwn(b,k)))throw Error("invalid_request");
 if(b.action!=="list"&&(typeof b.id!=="string"||!UUID.test(b.id)))throw Error("invalid_request");
 if(["add","edit"].includes(b.action)&&(typeof b.caption!=="string"||b.caption.length>160||/[\u0000-\u001f\u007f]/.test(b.caption)))throw Error("invalid_request");
 return [accessHash(b.recoveryToken),b.action,b.id??null,b.caption?.trim()??null,b.action==="add"?sanitizeImage(b.image):null];
}
function handler(env=process.env,makeClient=()=>{const {Client}=require("pg");return new Client({connectionString:env.DATABASE_URL,connectionTimeoutMillis:5000,statement_timeout:5000,query_timeout:7000});}){
 return async(req,res)=>{
  res.setHeader("Cache-Control","private, no-store");res.setHeader("Referrer-Policy","no-referrer");res.setHeader("X-Content-Type-Options","nosniff");
  if(req.method==="GET")return res.status(200).json({enabled:enabled(env)});
  if(req.method!=="POST")return res.status(405).json({error:"method"});
  if(!enabled(env))return res.status(503).json({error:"closed"});
  if(typeof req.headers.host!=="string"||req.headers.origin!=="https://"+req.headers.host)return res.status(403).json({error:"origin"});
  if(!/^application\/json(?:\s*;|$)/i.test(String(req.headers["content-type"]||"")))return res.status(415).json({error:"json"});
  let b,args;try{if(Number(req.headers["content-length"]||0)>60000)return res.status(413).json({error:"size"});b=typeof req.body==="string"?JSON.parse(req.body):req.body;if(!b||JSON.stringify(b).length>60000)throw Error("invalid_request");}catch{return res.status(400).json({error:"invalid_request"});}
  // Authenticate before any CPU-intensive photo decoding.
  let owner=pilotAuthorized(env,b.recoveryToken);
  if(!owner&&((!isSession(b.recoveryToken)&&!youthGallery(env)&&!adultGallery(env))||typeof b.recoveryToken!=="string"||!(/^(?:s1_)?[a-f0-9]{64}$/.test(b.recoveryToken))))return res.status(403).json({error:"forbidden"});
  if(owner){try{args=validate(b);}catch(e){return res.status(400).json({error:e.message==="invalid_photo"?"invalid_photo":"invalid_request"});}}
  let db;try{db=makeClient();await db.connect();
   const hash=await resolveHash(db,env,b.recoveryToken);owner=pilotAuthorizedHash(env,hash);let adult=false;if(!owner){if(adultGallery(env)){const a=await db.query("SELECT tf_community.invited_profile_allowed($1) AS allowed",[hash]);adult=a.rows[0]?.allowed===true;}if(!adult){if(!youthGallery(env))return res.status(403).json({error:"forbidden"});const a=await db.query("SELECT tf_community.youth_qr_allowed($1) AS allowed",[hash]);if(a.rows[0]?.allowed!==true)return res.status(403).json({error:"forbidden"});}try{args=validate(b);}catch(e){return res.status(400).json({error:e.message==="invalid_photo"?"invalid_photo":"invalid_request"});}}
   if(!args){try{args=validate(b);}catch(e){return res.status(400).json({error:e.message==="invalid_photo"?"invalid_photo":"invalid_request"});}}args[0]=hash;
   const r=await db.query(owner?"SELECT tf_gallery.manage($1,$2,$3,$4,$5) AS gallery":adult?"SELECT tf_gallery.manage_adult($1,$2,$3,$4,$5) AS gallery":"SELECT tf_gallery.manage_youth($1,$2,$3,$4,$5) AS gallery",args);return res.status(200).json(r.rows[0].gallery);}
  catch(e){const errors={"42501":[403,"forbidden"],"22023":[400,"invalid_request"],"23505":[409,"photo_conflict"],"23514":[409,"photo_limit"],"P0002":[404,"photo_not_found"]};const [code,error]=errors[e.code]||[503,"unavailable"];return res.status(code).json({error});}
  finally{if(db)await db.end().catch(()=>{});}
 };
}
module.exports={enabled,youthGallery,adultGallery,handler,validate,sanitizeImage};
