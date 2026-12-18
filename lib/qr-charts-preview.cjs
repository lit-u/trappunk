"use strict";
// Standalone signed QR ledger only. No raw history, device IDs, timestamps or recovery credentials leave this module.
function projectQrCharts(rows, ranking) {
  if (!["current","records"].includes(ranking) || !Array.isArray(rows) || rows.length>100000) throw Error("charts_input");
  const groups=new Map();
  for(const row of rows){
    if(!row || row.charts_public!==true || row.is_public!==true || !["18+","22+","60+"].includes(row.age_group) || (row.age!=null && (!Number.isInteger(row.age)||row.age<18)) || row.school_id!==null || !/^[a-z0-9][a-z0-9_-]{2,23}$/.test(row.handle||"")) continue;
    const g=groups.get(row.handle)||{handle:row.handle,country:row.country_public===true&&/^[A-Z]{2}$/.test(row.country_code||"")?row.country_code:null,history:[],bad:false};
    groups.set(row.handle,g);
    const end=typeof row.ended_utc==="string"&&/^\d+$/.test(row.ended_utc)?Number(row.ended_utc):row.ended_utc;
    if(![end,row.score,row.first_hits,row.second_hits].every(Number.isInteger)||end<1||end>4294967295||row.score<0||row.score>25||row.first_hits<0||row.second_hits<0||row.first_hits+row.second_hits!==row.score){g.bad=true;continue;}
    g.history.push({end,score:row.score,first:row.first_hits,second:row.second_hits});
  }
  const qualified=[];
  for(const g of groups.values()){
    const s=g.history.sort((a,b)=>a.end-b.end);
    if(g.bad||s.length<8||s.some((r,i)=>i>0&&r.end===s[i-1].end))continue;
    let best=null, sum=0;
    for(let i=0;i<s.length;i++){
      sum+=s[i].score;if(i>=8)sum-=s[i-8].score;
      if(i>=7&&(ranking==="current"||best===null||sum>best.score))best={score:sum,start:i-7};
    }
    const block=s.slice(best.start,best.start+8),first=block.reduce((n,r)=>n+r.first,0),second=block.reduce((n,r)=>n+r.second,0);
    qualified.push({handle:g.handle,country:g.country,score:best.score,first,second,miss:200-best.score,series:s.length});
  }
  qualified.sort((a,b)=>b.score-a.score||a.handle.localeCompare(b.handle));
  let rank=0;
  return qualified.slice(0,100).map((r,i)=>{if(i===0||qualified[i-1].score!==r.score)rank=i+1;return {...r,rank};});
}
async function readQrCharts(client, input, env=process.env) {
  // Library only: never expose this directly to a public route before isolated DB QA.
  if(env.VERCEL_ENV!=="preview"||env.TF_QR_CHARTS_ENABLED!=="1"||env.TF_QR_CHARTS_ISOLATED_DB!=="1")throw Error("charts_closed");
  const {h,c,ranking}=input||{};
  if(![1,2,3].includes(h)||![1,2].includes(c)||!["current","records"].includes(ranking))throw Error("charts_input");
  const {rows}=await client.query(`SELECT p.handle,p.is_public,p.charts_public,m.age_group,m.age,m.country_public,m.country_code,
    a.school_id,a.score,a.first_hits,a.second_hits,a.ended_utc
    FROM public.tf_attempt_owners a
    JOIN public.tf_profile_preferences p ON p.participant_id=a.participant_id
    JOIN public.tf_participants m ON m.id=a.participant_id
    WHERE a.h=$1 AND a.c=$2 AND a.school_id IS NULL AND p.is_public AND p.charts_public
      AND p.handle IS NOT NULL AND m.age_group IN ('18+','22+','60+') AND (m.age IS NULL OR m.age>=18)
    LIMIT 100001`,[h,c]);
  if(rows.length>100000)throw Error("charts_capacity");
  return {source:"verified_qr",official:false,h,c,ranking,results:projectQrCharts(rows,ranking)};
}

// Must run within a transaction; same participant-first lock order as updateProfile.
async function setChartsConsent(client,body,env=process.env){
  if(env.VERCEL_ENV!=="preview"||env.TF_QR_CHARTS_ENABLED!=="1"||env.TF_QR_CHARTS_ISOLATED_DB!=="1")throw Error("charts_closed");
  if(!body||typeof body.enabled!=="boolean")throw Error("charts_input");
  const {accessHash,accessWhere,connectEnabled}=require("./profile-connect.cjs");
  let hash;
  try{hash=accessHash(body.recoveryToken);}catch{throw Error("profile_required");}
  const {rows}=await client.query("SELECT id,age,age_group FROM public.tf_participants WHERE "+accessWhere(hash,connectEnabled(env))+" FOR UPDATE",[hash]);
  const m=rows[0];
  if(!m)throw Error("profile_required");
  if(body.enabled&&(!["18+","22+","60+"].includes(m.age_group)||(m.age!=null&&(!Number.isInteger(m.age)||m.age<18))))throw Error("charts_ineligible");
  const updated=await client.query(`UPDATE public.tf_profile_preferences SET charts_public=$2
    WHERE participant_id=$1 AND (NOT $2 OR (is_public AND handle IS NOT NULL))
    RETURNING charts_public`,[m.id,body.enabled]);
  if(body.enabled&&updated.rows[0]?.charts_public!==true)throw Error("charts_ineligible");
  return {enabled:updated.rows[0]?.charts_public===true};
}
module.exports={projectQrCharts,readQrCharts,setChartsConsent};
