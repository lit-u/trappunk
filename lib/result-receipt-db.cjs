"use strict";
const {accessWhere}=require("./profile-connect.cjs");
const {userView,DEFAULT_SETTINGS}=require("./result-receipt.cjs");
const {bestEight}=require("../assets/records-model.js");
const scoreView=r=>({...(r.series_label?{seriesLabel:r.series_label}:{}),h:r.h,c:r.c,program:r.program,score:r.score,first:r.first_hits,
  second:r.second_hits,outcomes:r.outcomes,end:Number(r.ended_utc),duration:Number(r.ended_utc)-Number(r.started_utc)});
// Call within a single PostgreSQL transaction (including registry lookup,
// enrollment, verified insert, duplicate check and profile refresh).
function adapter(client,{restricted=false,previewScoped=false,connect=false,publicOwnerHash=null,publicQr=false,publicYouth=false}={}){
  const get=async(sql,args)=>(await client.query(sql,args)).rows[0]??null;
  // Nullable column is additive; older preview databases retain v1 behavior.
  let labelsAvailable;
  async function labelsReady(){
    if(labelsAvailable===undefined)labelsAvailable=(await get(
      "SELECT EXISTS(SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='tf_attempt_owners' AND column_name='series_label') AS ready"
    ))?.ready===true;
    return labelsAvailable;
  }
  let seriesSharingAvailable;
  async function seriesSharingReady(){
    if(seriesSharingAvailable===undefined)seriesSharingAvailable=(await get("SELECT EXISTS(SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='tf_profile_preferences' AND column_name='share_series_label') AS ready"))?.ready===true;
    return seriesSharingAvailable;
  }
  let sharingAvailable;
  async function sharingReady(){
    if(sharingAvailable===undefined)sharingAvailable=(await get("SELECT count(*)=2 AS ready FROM information_schema.columns WHERE table_schema='public' AND table_name='tf_profile_preferences' AND column_name IN ('share_history','share_charts')"))?.ready===true;
    return sharingAvailable;
  }
  let galleryAvailable;
  async function galleryReady(){
    if(galleryAvailable===undefined)galleryAvailable=(await get("SELECT EXISTS(SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='tf_profile_preferences' AND column_name='share_gallery') AND to_regprocedure('tf_gallery.public_photos(text)') IS NOT NULL AS ready"))?.ready===true;
    return galleryAvailable;
  }
  async function sharedGallery(p){
    if(p.share_gallery!==true)return {};
    const row=await get("SELECT tf_gallery.public_photos($1) AS photos",[p.handle]);
    return {shareGallery:true,photos:Array.isArray(row?.photos)?row.photos:[]};
  }
  async function sharedSports(p){
    if(!p.share_history&&!p.share_charts)return {};
    const shareSeriesLabel=p.share_history===true&&p.share_series_label===true&&await labelsReady();
    const rows=(await client.query("SELECT h,c,program,score,first_hits,second_hits,outcomes,ended_utc"+(shareSeriesLabel?",series_label":"")+" FROM public.tf_attempt_owners WHERE participant_id=$1 AND school_id IS NULL ORDER BY ended_utc DESC,device,attempt LIMIT 5000",[p.participant_id])).rows;
    const result={shareHistory:p.share_history===true,shareCharts:p.share_charts===true,shareSeriesLabel};
    if(result.shareHistory)result.history=rows;
    if(result.shareCharts)result.charts=[[1,1],[1,2],[2,1],[2,2],[3,1],[3,2]].map(([h,c])=>{
      const series=rows.filter(s=>s.h===h&&s.c===c&&Number.isInteger(s.score)&&s.score>=0&&s.score<=25&&Number(s.ended_utc)>0).map((s,i)=>({id:String(i),playedAt:new Date(Number(s.ended_utc)*1000).toISOString(),score:s.score,first:s.first_hits,second:s.second_hits,miss:25-s.score}));
      return {h,c,latest:bestEight(series,true)?.score??null,best:bestEight(series,false)?.score??null,series:series.length};
    });
    return result;
  }
  const fields="id,name,city,age,owns_tfgun,gun_serial,gender,country_code,country_public,age_group";
  const member=(hash,write=false)=>get("SELECT "+fields+" FROM public.tf_participants WHERE "+accessWhere(hash,connect)+" FOR "+(write?"UPDATE":"SHARE"),[hash]);
  const bests=async id=>(await client.query(`SELECT h,c,program,MAX(score)::integer AS score,COUNT(*)::integer AS series
    FROM public.tf_attempt_owners WHERE participant_id=$1 GROUP BY h,c,program ORDER BY h,c,program`,[id])).rows;
  return {
    key:(device,id)=>previewScoped?get("SELECT public_der,school_id FROM tf_runtime_scope.lock_active_preview_key($1,$2)",[device,id]):restricted?get("SELECT public_der,school_id FROM tf_runtime_scope.lock_active_standalone_key($1,$2)",[device,id]):get(`SELECT k.public_der,d.school_id FROM public.tf_result_keys k
      JOIN public.tf_result_devices d ON d.device=k.device
      WHERE k.device=$1 AND k.key_id=$2 AND k.enabled AND d.enabled FOR SHARE OF k,d`,[device,id]),
    async seriesSerial(device){
      if(!await labelsReady())return null;
      return get("SELECT tf_runtime_scope.lock_active_series_serial($1) AS serial",[device]);
    },
    member,
    async qrAllowed(hash){return (await get("SELECT tf_community.qr_profile_allowed($1) AS allowed",[hash]))?.allowed===true;},
    async createQrMember(hash,name,ageGroup,proof){const r=await get("SELECT tf_community.register_qr_profile($1,$2,$3,$4,$5,$6) AS id",[hash,name,ageGroup,proof.device,proof.keyId,proof.attempt]);const m=await member(hash);if(!m||Number(m.id)!==Number(r?.id))throw Error("profile_create_failed");return m;},
    async youthAllowed(hash){return (await get("SELECT tf_community.youth_qr_allowed($1) AS allowed",[hash]))?.allowed===true;},
    async createYouthMember(hash,name,proof){const r=await get("SELECT tf_community.register_youth_qr($1,$2,$3,$4,$5) AS id",[hash,name,proof.device,proof.keyId,proof.attempt]);const m=await member(hash);if(!m||Number(m.id)!==Number(r?.id))throw Error("profile_create_failed");return m;},
    async withdrawYouth(hash){return (await get("SELECT tf_community.withdraw_youth_qr($1) AS withdrawn",[hash]))?.withdrawn===true;},
    async invitedAllowed(hash){return (await get("SELECT tf_community.invited_profile_allowed($1) AS allowed",[hash]))?.allowed===true;},
    async createMember(hash,name){
      await client.query(`INSERT INTO public.tf_participants(recovery_hash,name,city,age,owns_tfgun,gun_serial,consent_version)
        VALUES($1,$2,'',NULL,false,NULL,1) ON CONFLICT(recovery_hash) DO NOTHING`,[hash,name]);
      return member(hash);
    },
    enrollment:(id,school)=>restricted?Promise.resolve(null):previewScoped?get("SELECT school_id,class_code FROM tf_runtime_scope.lock_preview_enrollment($1,$2)",[id,school]):get(`SELECT school_id,class_code FROM public.tf_school_enrollment
      WHERE participant_id=$1 AND school_id=$2 AND active FOR SHARE`,[id,school]),
    async insertAttempt(p,m,s){
      const labeled=!!p.seriesLabel;
      const args=[p.device,p.attempt,m.id,s?.school_id??null,s?.class_code??null,p.proofId,p.h,p.c,p.program,p.first,p.second,p.score,p.start,p.end,p.outcomes];
      if(labeled)args.push(p.seriesLabel);
      const r=await client.query(`INSERT INTO public.tf_attempt_owners
        (device,attempt,participant_id,school_id,class_code,proof_id,h,c,program,first_hits,second_hits,score,started_utc,ended_utc,outcomes${labeled?",series_label":""})
        VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15${labeled?",$16":""}) ON CONFLICT(device,attempt) DO NOTHING`,args);
      return r.rowCount===1;
    },
    attempt:(device,attempt)=>get(`SELECT participant_id,school_id,proof_id FROM public.tf_attempt_owners
      WHERE device=$1 AND attempt=$2`,[device,attempt]),
    async updateCard(m,p){
      return get("UPDATE public.tf_participants SET name=$2,city=$3,age=$4,owns_tfgun=$5,gun_serial=$6,gender=$7,country_code=$8,country_public=$9,age_group=$10 WHERE id=$1 RETURNING "+fields,
        [m.id,p.name,p.city,p.age,p.ownsTfgun,p.gunSerial,p.gender,p.country,p.countryPublic,p.ageGroup]);
    },
    async nickBaseline(m,previous){
      // A participant who has never saved a profile still starts with the
      // name chosen at registration; the first genuine rename counts.
      await client.query("INSERT INTO public.tf_profile_handle_quota(participant_id,last_handle) VALUES($1,$2) ON CONFLICT(participant_id) DO NOTHING",[m.id,previous]);
    },
    async savedHandle(m){
      return (await get("SELECT handle FROM public.tf_profile_preferences WHERE participant_id=$1",[m.id]))?.handle??null;
    },
    async updateSettings(m,s){
      if(await galleryReady()){
        const labelConsent=await seriesSharingReady();
        if(s.shareSeriesLabel===true&&!labelConsent)throw Error("series_sharing_schema_unavailable");
        await client.query(`INSERT INTO public.tf_profile_preferences(participant_id,handle,is_public,skin,avatar,share_history,share_charts,share_gallery${labelConsent?",share_series_label":""})
          VALUES($1,$2,$3,$4,$5,COALESCE($6,false) AND $3,COALESCE($7,false) AND $3,COALESCE($8,false) AND $3${labelConsent?",COALESCE($9,false) AND $3":""}) ON CONFLICT(participant_id) DO UPDATE SET
          handle=EXCLUDED.handle,is_public=EXCLUDED.is_public,skin=EXCLUDED.skin,avatar=EXCLUDED.avatar,
          share_history=COALESCE($6,tf_profile_preferences.share_history) AND $3,share_charts=COALESCE($7,tf_profile_preferences.share_charts) AND $3,
          share_gallery=COALESCE($8,tf_profile_preferences.share_gallery) AND $3${labelConsent?",share_series_label=COALESCE($9,false) AND $3":""},updated_at=now()`,
          [m.id,s.handle,s.isPublic,s.skin,s.avatar,s.shareHistory??null,s.shareCharts??null,s.shareGallery??null,...(labelConsent?[s.shareSeriesLabel??false]:[])]);
        return;
      }
      if(s.shareGallery||s.shareSeriesLabel)throw Error("sharing_schema_unavailable");
      if(await sharingReady()){
        await client.query(`INSERT INTO public.tf_profile_preferences(participant_id,handle,is_public,skin,avatar,share_history,share_charts)
          VALUES($1,$2,$3,$4,$5,COALESCE($6,false) AND $3,COALESCE($7,false) AND $3) ON CONFLICT(participant_id) DO UPDATE SET
          handle=EXCLUDED.handle,is_public=EXCLUDED.is_public,skin=EXCLUDED.skin,avatar=EXCLUDED.avatar,
          share_history=COALESCE($6,tf_profile_preferences.share_history) AND $3,share_charts=COALESCE($7,tf_profile_preferences.share_charts) AND $3,updated_at=now()`,
          [m.id,s.handle,s.isPublic,s.skin,s.avatar,s.shareHistory??null,s.shareCharts??null]);
        return;
      }
      if(s.shareHistory||s.shareCharts)throw Error("sharing_schema_unavailable");
      await client.query(`INSERT INTO public.tf_profile_preferences(participant_id,handle,is_public,skin,avatar)
        VALUES($1,$2,$3,$4,$5) ON CONFLICT(participant_id) DO UPDATE SET
        handle=EXCLUDED.handle,is_public=EXCLUDED.is_public,skin=EXCLUDED.skin,avatar=EXCLUDED.avatar,updated_at=now()`,
        [m.id,s.handle,s.isPublic,s.skin,s.avatar]);
    },
    async publicProfile(handle){
      if(restricted){
        if(!publicOwnerHash)return null;
        const shareFields=(await sharingReady()?"p.share_history,p.share_charts":"false AS share_history,false AS share_charts")+(await galleryReady()?",p.share_gallery":",false AS share_gallery")+(await seriesSharingReady()?",p.share_series_label":",false AS share_series_label");
        let p=await get("SELECT p.participant_id,p.handle,p.skin,p.avatar,"+shareFields+",CASE WHEN m.country_public THEN m.country_code ELSE NULL END AS country FROM public.tf_profile_preferences p JOIN public.tf_participants m ON m.id=p.participant_id WHERE p.handle=$1 AND p.is_public AND m.age_group IN ('18+','22+','60+') AND (m.age IS NULL OR m.age>=18) AND (m.recovery_hash=$2 OR ($3::boolean AND tf_community.qr_profile_allowed(m.recovery_hash))) FOR SHARE OF p,m",[handle,publicOwnerHash,publicQr]);
        if(!p&&publicYouth)p=await get("SELECT p.participant_id,p.handle,p.skin,p.avatar,"+shareFields+",NULL::text AS country FROM public.tf_profile_preferences p JOIN public.tf_participants m ON m.id=p.participant_id WHERE p.handle=$1 AND p.is_public AND m.age_group='15+' AND tf_community.youth_qr_allowed(m.recovery_hash) FOR SHARE OF p,m",[handle]);
        if(!p)return null;
        const best=(await client.query("SELECT h,c,program,MAX(score)::integer AS score,COUNT(*)::integer AS series FROM public.tf_attempt_owners WHERE participant_id=$1 AND school_id IS NULL GROUP BY h,c,program ORDER BY h,c,program",[p.participant_id])).rows;
        return {handle:p.handle,skin:p.skin,avatar:p.avatar,country:p.country,best,...await sharedSports(p),...await sharedGallery(p)};
      }
      const p=await get(`SELECT p.participant_id,p.handle,p.skin,p.avatar,CASE WHEN m.country_public THEN m.country_code ELSE NULL END AS country FROM public.tf_profile_handle_registry r
        JOIN public.tf_profile_preferences p ON p.participant_id=r.participant_id
        JOIN public.tf_participants m ON m.id=p.participant_id
        WHERE r.handle=$1 AND p.is_public AND p.handle IS NOT NULL FOR SHARE OF p`,[handle]);
      if(!p)return null;
      return {handle:p.handle,skin:p.skin,avatar:p.avatar,country:p.country,best:await bests(p.participant_id)};
    },
    async publicResults(country){
      return (await client.query(`SELECT p.handle,a.h,a.c,a.program,MAX(a.score)::integer AS score,COUNT(*)::integer AS series
        FROM public.tf_attempt_owners a
        JOIN public.tf_profile_preferences p ON p.participant_id=a.participant_id
        JOIN public.tf_participants m ON m.id=p.participant_id
        WHERE p.is_public AND p.handle IS NOT NULL AND m.country_public AND m.country_code=$1 AND a.school_id IS NULL
        GROUP BY p.handle,a.h,a.c,a.program ORDER BY p.handle,a.h,a.c,a.program LIMIT 100`,[country])).rows;
    },
    async profile(m){
      const history=await client.query(`SELECT h,c,program,first_hits,second_hits,score,started_utc,ended_utc,outcomes${await labelsReady()?",series_label":""}
        FROM public.tf_attempt_owners WHERE participant_id=$1 ORDER BY ended_utc DESC,device,attempt LIMIT 5000`,[m.id]);
      const settings=await get(`SELECT handle,is_public AS "isPublic",skin,avatar,${await sharingReady()?'p.share_history AS "shareHistory",p.share_charts AS "shareCharts"':'false AS "shareHistory",false AS "shareCharts"'} ,${await galleryReady()?'p.share_gallery AS "shareGallery"':'false AS "shareGallery"'} ,${await seriesSharingReady()?'p.share_series_label AS "shareSeriesLabel"':'false AS "shareSeriesLabel"'} FROM public.tf_profile_preferences p WHERE participant_id=$1`,[m.id]);
      const quota=await get("SELECT public.tf_handle_changes_remaining($1) AS remaining",[m.id]);
      return {...userView(m),handleChangesRemaining:quota.remaining,card:{city:m.city,ageGroup:m.age_group??null,gunSerial:m.gun_serial,gender:m.gender??null,country:m.country_code??null,countryPublic:m.country_public===true},history:history.rows.map(scoreView),best:await bests(m.id),settings:settings??DEFAULT_SETTINGS};
    }
  };
}
async function withTransaction(client,fn,options={}){
  await client.query("BEGIN");
  try {const result=await fn(adapter(client,options));await client.query("COMMIT");return result;}
  catch(e){await client.query("ROLLBACK");throw e;}
}
module.exports={adapter,withTransaction};


