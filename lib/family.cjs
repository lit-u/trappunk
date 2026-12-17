"use strict";
const {randomBytes}=require("node:crypto");
const {actor,adult}=require("./community-charts-db.cjs");
const {isSession,connectEnabled}=require("./profile-connect.cjs");
const {claim,ReceiptError}=require("./result-receipt.cjs");
const {adapter}=require("./result-receipt-db.cjs");
const QA=require("./clubhouse-qa-scope.cjs");
const ages=require("../assets/profile-age-groups.js");
const AVATARS=["robot","alien","fox","owl","rocket","star","grandpa","punk"];
const ACTIONS=["load","create","edit","archive","claim"];
const fail=code=>{throw Error(code);};
const uuid=v=>typeof v==="string"&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(v)?v:fail("invalid_family");
function style(b){const name=typeof b.alias==="string"?b.alias.trim().replace(/ +/g," "):"";if(!name||name.length>20||!/^[\p{L}\p{N} -]+$/u.test(name)||!AVATARS.includes(b.avatar))fail("invalid_family");return [name,b.avatar];}
async function execute(db,b,env){
 if(!b||!ACTIONS.includes(b.action)||typeof b.recoveryToken!=="string")fail("invalid_family");
 if(isSession(b.recoveryToken))fail("family_forbidden");
 const q=(s,a=[])=>db.query(s,a),one=async(s,a=[])=> (await q(s,a)).rows[0]??null;
 // Same guardian lock order for every family operation. Only synthetic primary accounts.
 const p=await actor(db,b.recoveryToken,env,true);if(!adult(p)||p.suspended||!QA.allowed(env,p.id))fail("family_forbidden");
 const gid=p.id,scope=await one("SELECT suns_test FROM tf_family.pilot_guardians WHERE participant_id=$1 AND active",[gid]);
 if(!scope)fail("family_forbidden");
 const target=async v=>{const m=await one("SELECT id,participant_id,alias FROM tf_family.members WHERE guardian_id=$1 AND id=$2 AND archived_at IS NULL",[gid,uuid(v)]);if(!m)fail("family_not_found");return m;};
 let saved=null;
 if(b.action==="create"){
  if(b.guardianConsent!==true||!ages.valid(b.ageGroup))fail("invalid_family");
  const [name,avatar]=style(b);
  await q("SELECT tf_family.create_member($1,$2,$3,$4,$5)",[gid,randomBytes(32).toString("hex"),name,b.ageGroup,avatar]);
 }else if(b.action==="edit"){
  const m=await target(b.memberId),[name,avatar]=style(b);
  if(!(await one("SELECT tf_family.edit_member($1,$2,$3,$4) AS ok",[gid,m.id,name,avatar])).ok)fail("family_not_found");
 }else if(b.action==="archive"){
  const m=await target(b.memberId);
  if(!(await one("SELECT tf_family.archive_member($1,$2) AS ok",[gid,m.id])).ok)fail("family_not_found");
 }else if(b.action==="claim"){
  const m=await target(b.memberId),tx=adapter(db,{previewScoped:true,connect:connectEnabled(env)});
  // Authenticate the parent before adapting the recipient. Never expose a child's credential.
  // Reuse the original signature validation and global (device,attempt) uniqueness.
  const key=tx.key;
  tx.key=async(...args)=>{const k=await key(...args);if(k?.school_id)throw new ReceiptError("school_enrollment",403);return k;};
  tx.member=async()=>({id:m.participant_id});
  tx.createMember=async()=>fail("family_forbidden");
  tx.profile=async()=>null;
  const r=await claim(tx,{token:b.token,recoveryToken:b.recoveryToken});
  saved={created:r.created,result:r.result,memberId:m.id,alias:m.alias};
 }
 const members=(await q(`SELECT m.id,m.alias,m.age_group AS "ageGroup",m.avatar,m.participant_id,
 (SELECT count(*)::int FROM public.tf_attempt_owners a WHERE a.participant_id=m.participant_id AND a.school_id IS NULL) AS series
 FROM tf_family.members m WHERE m.guardian_id=$1 AND m.archived_at IS NULL ORDER BY m.created_at LIMIT 6`,[gid])).rows;
 for(const m of members){
  const child=m.participant_id;
  m.best=(await q(`SELECT h,c,MAX(score)::int AS score,COUNT(*)::int AS series FROM public.tf_attempt_owners
   WHERE participant_id=$1 AND school_id IS NULL GROUP BY h,c ORDER BY h,c`,[child])).rows;
  m.history=(await q(`SELECT h,c,program,score,first_hits AS first,second_hits AS second,ended_utc AS end FROM public.tf_attempt_owners
   WHERE participant_id=$1 AND school_id IS NULL ORDER BY ended_utc DESC,device,attempt LIMIT 25`,[child])).rows;
  for(const a of m.history)a.end=Number(a.end);
  // Only test ledgers explicitly enrolled by the operator. No real minor financial rewards.
  if(scope.suns_test&&env.TF_FAMILY_SUNS_QA_ENABLED==="1"){const w=await one("SELECT tf_suns.wallet($1) AS wallet",[child]);m.sunsTest={balance:w.wallet.balance,qrIntro:w.wallet.qrIntro};}
  delete m.participant_id;
 }
 return {members,capacity:6,saved};
}
module.exports={execute,ACTIONS,AVATARS,style};
