"use strict";
const {decode,authenticate,bindSeriesLabel,view,ReceiptError}=require("./result-receipt.cjs");
const {adapter}=require("./result-receipt-db.cjs");
const {resolveHash}=require("./profile-connect.cjs");
const {restrictedPilot,pilotEnabled,pilotAuthorizedHash}=require("./participant-registration.cjs");
const SS=require("./club-self-service.cjs");
const enabled=e=>restrictedPilot(e)&&pilotEnabled(e,"TF_RESULT_RECEIPTS_ENABLED")&&e.TF_CLUB_ACCESS_ENABLED==="1"&&e.TF_CLUB_QR_DELEGATION_ENABLED==="1";
const juniorEnabled=e=>enabled(e)&&e.TF_CLUB_JUNIOR_ENABLED==="1";
const uuid=s=>typeof s==="string"&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(s);
function validate(b){
 if(!b||typeof b!=="object"||Array.isArray(b)||!["load","consent","referee","claim","junior_list","junior_create","junior_grant","junior_revoke"].includes(b.action)||!uuid(b.clubId)||typeof b.recoveryToken!=="string"||! /^(?:s1_)?[a-f0-9]{64}$/.test(b.recoveryToken))throw Error("invalid_request");
 if(b.action.startsWith("junior_")){const base=["action","clubId","recoveryToken"];const extra=b.action==="junior_create"?["alias","ageGroup","guardianConsent"]:b.action==="junior_grant"?["memberId","guardianConsent"]:b.action==="junior_revoke"?["memberId"]:[];const keys=[...base,...extra];if(Object.keys(b).length!==keys.length||keys.some(k=>!Object.hasOwn(b,k))||b.action==="junior_create"&&(typeof b.alias!=="string"||! /^[A-Za-z0-9][A-Za-z0-9 -]{0,19}$/.test(b.alias.trim())||!["2+","5+","10+"].includes(b.ageGroup))||["junior_grant","junior_revoke"].includes(b.action)&&!uuid(b.memberId)||["junior_create","junior_grant"].includes(b.action)&&b.guardianConsent!==true)throw Error("invalid_request");return b;}
 const keys=["action","clubId","recoveryToken",...(["referee","claim"].includes(b.action)?["target"]:[]),...(["referee","consent"].includes(b.action)?["value"]:[]),...(b.action==="claim"?["token"]:[])];
 if(Object.keys(b).some(k=>!keys.includes(k))||keys.some(k=>!Object.hasOwn(b,k))||["referee","claim"].includes(b.action)&&(!Number.isInteger(b.target)||b.target<=0||b.target>2147483647)||["referee","consent"].includes(b.action)&&typeof b.value!=="boolean"||b.action==="claim"&&(typeof b.token!=="string"||! /^(?:[A-Za-z0-9_-]{131}|[A-Za-z0-9_-]{142})$/.test(b.token)))throw Error("invalid_request");return b;
}
const permissionSQL="SELECT tf_community.club_qr_permissions_action($1,$2,$3,$4,$5) AS data";
async function delegatedClaim(db,tx,b,hash,afterRecord=null){
 // Same transaction: permission + real device signature + global attempt ledger + audit.
 const auth=(await db.query(permissionSQL,[hash,b.clubId,"authorize",b.target,null])).rows[0]?.data;
 if(Number(auth?.recipient)!==b.target||auth.managed===true&&!afterRecord)throw new ReceiptError("forbidden",403);
 const raw=decode(b.token),key=await tx.key(raw.device,raw.keyId);
 if(!key||key.school_id)throw new ReceiptError("untrusted",403);
 const proof=await bindSeriesLabel(tx,authenticate(raw,key.public_der));
 const created=await tx.insertAttempt(proof,{id:b.target},null);
 const saved=await tx.attempt(proof.device,proof.attempt);
 if(!saved||Number(saved.participant_id)!==b.target||saved.proof_id!==proof.proofId||saved.school_id!==null)throw new ReceiptError("already_claimed",409);
 const recorded=(await db.query("SELECT tf_community.club_qr_record($1,$2,$3,$4,$5,$6,$7) AS ok",[hash,b.clubId,b.target,proof.device,proof.attempt,proof.proofId,created])).rows[0]?.ok;
 if(recorded!==true)throw new ReceiptError("forbidden",403);
 const competition=afterRecord?await afterRecord(proof,created):null;
 return {kind:"saved",verified:true,created,result:view(proof),recipient:b.target,...(afterRecord?{competition}:{})};
}
function handler(env=process.env,makeClient=()=>{const {Client}=require("pg");return new Client({connectionString:env.DATABASE_URL,connectionTimeoutMillis:5000,statement_timeout:5000,query_timeout:7000});}){
 return async(req,res)=>{
 res.setHeader("Cache-Control","private, no-store");res.setHeader("Referrer-Policy","no-referrer");res.setHeader("X-Content-Type-Options","nosniff");
 if(req.method==="GET")return res.status(200).json({enabled:enabled(env),adultOnly:!juniorEnabled(env),junior:juniorEnabled(env)});
 if(req.method!=="POST")return res.status(405).json({error:"method"});
 if(!enabled(env))return res.status(503).json({error:"closed"});
 if(typeof req.headers.host!=="string"||req.headers.origin!=="https://"+req.headers.host)return res.status(403).json({error:"origin"});
 if(!/^application\/json(?:\s*;|$)/i.test(String(req.headers["content-type"]||"")))return res.status(415).json({error:"json"});
 let b;try{if(Number(req.headers["content-length"]||0)>2048)throw Error();b=typeof req.body==="string"?JSON.parse(req.body):req.body;if(!b||JSON.stringify(b).length>2048)throw Error();validate(b);}catch{return res.status(400).json({error:"invalid_request"});}
 let db;try{db=makeClient();await db.connect();await db.query("BEGIN");await db.query("SELECT set_config('tf.club_junior_enabled',$1,true)",[juniorEnabled(env)?"1":"0"]);await db.query("SELECT pg_advisory_xact_lock(827341,20261207)");const hash=await resolveHash(db,env,b.recoveryToken);
 if(!pilotAuthorizedHash(env,hash)&&!await SS.authorize(db,env,b.recoveryToken,hash))throw new ReceiptError("forbidden",403);
 if(b.action.startsWith("junior_")&&!juniorEnabled(env))throw new ReceiptError("closed",503);
 const result=b.action.startsWith("junior_")?(await db.query("SELECT tf_community.club_junior_action($1,$2,$3,$4::jsonb) AS data",[hash,b.clubId,b.action.slice(7),JSON.stringify({alias:b.alias,ageGroup:b.ageGroup,guardianConsent:b.guardianConsent,memberId:b.memberId})])).rows[0].data:b.action==="claim"?await delegatedClaim(db,adapter(db,{restricted:true}),b,hash):(await db.query(permissionSQL,[hash,b.clubId,b.action,b.target??null,b.value??null])).rows[0].data;
 await db.query("COMMIT");return res.status(200).json(result);
 }catch(e){if(db)await db.query("ROLLBACK").catch(()=>{});if(e instanceof ReceiptError)return res.status(e.status).json({error:e.code});const [code,error]=({"42501":[403,"forbidden"],"22023":[400,"invalid_request"],"23505":[409,"already_claimed"]})[e.code]||[503,"unavailable"];return res.status(code).json({error});}
 finally{if(db)await db.end().catch(()=>{});}
 };
}
module.exports={enabled,juniorEnabled,validate,delegatedClaim,handler};
