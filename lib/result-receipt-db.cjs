"use strict";
const {userView}=require("./result-receipt.cjs");
const scoreView=r=>({h:r.h,c:r.c,program:r.program,score:r.score,first:r.first_hits,
  second:r.second_hits,end:Number(r.ended_utc),duration:Number(r.ended_utc)-Number(r.started_utc)});
// Call within a single PostgreSQL transaction (including registry lookup,
// enrollment, verified insert, duplicate check and profile refresh).
function adapter(client){
  const get=async(sql,args)=>(await client.query(sql,args)).rows[0]??null;
  const member=hash=>get("SELECT id,name FROM public.tf_participants WHERE recovery_hash=$1 FOR SHARE",[hash]);
  return {
    key:(device,id)=>get(`SELECT k.public_der,d.school_id FROM public.tf_result_keys k
      JOIN public.tf_result_devices d ON d.device=k.device
      WHERE k.device=$1 AND k.key_id=$2 AND k.enabled AND d.enabled FOR SHARE OF k,d`,[device,id]),
    member,
    async createMember(hash,name){
      await client.query(`INSERT INTO public.tf_participants(recovery_hash,name,city,age,owns_tfgun,gun_serial,consent_version)
        VALUES($1,$2,'',NULL,false,NULL,1) ON CONFLICT(recovery_hash) DO NOTHING`,[hash,name]);
      return member(hash);
    },
    enrollment:(id,school)=>get(`SELECT school_id,class_code FROM public.tf_school_enrollment
      WHERE participant_id=$1 AND school_id=$2 AND active FOR SHARE`,[id,school]),
    async insertAttempt(p,m,s){
      const r=await client.query(`INSERT INTO public.tf_attempt_owners
        (device,attempt,participant_id,school_id,class_code,proof_id,h,c,program,first_hits,second_hits,score,started_utc,ended_utc,outcomes)
        VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15) ON CONFLICT(device,attempt) DO NOTHING`,
        [p.device,p.attempt,m.id,s?.school_id??null,s?.class_code??null,p.proofId,p.h,p.c,p.program,p.first,p.second,p.score,p.start,p.end,p.outcomes]);
      return r.rowCount===1;
    },
    attempt:(device,attempt)=>get(`SELECT participant_id,school_id,proof_id FROM public.tf_attempt_owners
      WHERE device=$1 AND attempt=$2`,[device,attempt]),
    async profile(m){
      const history=await client.query(`SELECT h,c,program,first_hits,second_hits,score,started_utc,ended_utc
        FROM public.tf_attempt_owners WHERE participant_id=$1 ORDER BY claimed_at DESC,device,attempt LIMIT 20`,[m.id]);
      const best=await client.query(`SELECT h,c,program,MAX(score)::integer AS score,COUNT(*)::integer AS series
        FROM public.tf_attempt_owners WHERE participant_id=$1 GROUP BY h,c,program ORDER BY h,c,program`,[m.id]);
      return {...userView(m),history:history.rows.map(scoreView),best:best.rows};
    }
  };
}
async function withTransaction(client,fn){
  await client.query("BEGIN");
  try {const result=await fn(adapter(client));await client.query("COMMIT");return result;}
  catch(e){await client.query("ROLLBACK");throw e;}
}
module.exports={adapter,withTransaction};
