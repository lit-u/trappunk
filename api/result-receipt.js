"use strict";
const {publicSeriesLabel,decode,view,inspect,claim,loadProfile,updateProfile,loadPublicProfile,loadPublicResults,ReceiptError,PILOT}=require("../lib/result-receipt.cjs");
const {connectEnabled,isSession,accessHash,resolveHash}=require("../lib/profile-connect.cjs");
const {withTransaction}=require("../lib/result-receipt-db.cjs");
const {restrictedPilot,pilotEnabled,pilotAuthorized,pilotAuthorizedHash,hashToken}=require("../lib/participant-registration.cjs");
const {qrAccess,qrSignup,clubAccess,youthAccess,youthSignup,youthPublic}=require("../lib/qr-signup.cjs");
function enabled(){return pilotEnabled(process.env,"TF_RESULT_RECEIPTS_ENABLED");}
function sameOrigin(req){
  const origin=req.headers.origin,host=req.headers.host;
  return typeof origin==="string"&&typeof host==="string"&&origin==="https://"+host;
}
module.exports=async function handler(req,res){
  res.setHeader("Cache-Control","private, no-store");
  res.setHeader("Referrer-Policy","no-referrer");
  res.setHeader("X-Content-Type-Options","nosniff");
  const restricted=restrictedPilot(process.env);
  const publicEnabled=restricted&&process.env.TF_PUBLIC_PROFILES_ENABLED==="1";
  const youth=youthAccess(process.env),youthOpen=youthSignup(process.env),youthVisible=youthPublic(process.env);
  // Homepage discovery is restricted to adult profiles with renewed public
  // profile consent. Only consented display labels; no exact times, internal IDs or proofs.
  if(req.method==="GET"&&req.query?.recent==="1"){
    if(!enabled()||!publicEnabled||!process.env.TF_OWNER_PILOT_RECOVERY_HASH)return res.status(200).json({series:[]});
    let recentDb;
    try{
      const {Client}=require("pg");
      recentDb=new Client({connectionString:process.env.DATABASE_URL,connectionTimeoutMillis:5000,statement_timeout:5000,query_timeout:7000});
      await recentDb.connect();
      const labelReady=(await recentDb.query("SELECT count(*)=2 AS ready FROM information_schema.columns WHERE table_schema='public' AND ((table_name='tf_profile_preferences' AND column_name='share_series_label') OR (table_name='tf_attempt_owners' AND column_name='series_label'))")).rows[0]?.ready===true;
      const {rows}=await recentDb.query(`SELECT p.handle,a.h,a.c,a.program,a.score,a.outcomes${labelReady?",CASE WHEN p.share_series_label THEN a.series_label ELSE NULL END AS series_label":""}
        FROM public.tf_attempt_owners a
        JOIN public.tf_profile_preferences p ON p.participant_id=a.participant_id
        JOIN public.tf_participants m ON m.id=p.participant_id
        WHERE a.school_id IS NULL AND p.is_public AND p.share_history AND p.share_gallery
          AND p.handle IS NOT NULL AND m.age_group IN ('18+','22+','60+')
          AND (m.age IS NULL OR m.age>=18)
          AND (m.recovery_hash=$1 OR ($2::boolean AND tf_community.qr_profile_allowed(m.recovery_hash)))
        ORDER BY a.ended_utc DESC,a.device,a.attempt LIMIT 25`,
        [process.env.TF_OWNER_PILOT_RECOVERY_HASH,qrAccess(process.env)]);
      return res.status(200).json({series:rows.map(r=>({handle:r.handle,h:r.h,c:r.c,program:r.program,score:r.score,outcomes:r.outcomes,...publicSeriesLabel(r.series_label)}))});
    }catch{return res.status(503).json({error:"unavailable"});}
    finally{if(recentDb)await recentDb.end().catch(()=>{});}
  }
  const publicGet=req.method==="GET"&&req.query?.handle!==undefined;
  if(req.method==="GET"&&!publicGet)return res.status(200).json({enabled:enabled(),restricted,...(qrSignup(process.env)?{qrSignup:true}:{})});
  if(req.method!=="POST"&&!publicGet){res.setHeader("Allow","GET, POST");return res.status(405).json({error:"method"});}
  if(!publicGet&&!sameOrigin(req))return res.status(403).json({error:"origin"});
  if(!publicGet&&!String(req.headers["content-type"]||"").toLowerCase().startsWith("application/json"))
    return res.status(415).json({error:"json"});
  let body;
  try{
    if(Number(req.headers["content-length"]||0)>2048)return res.status(413).json({error:"size"});
    body=publicGet?{action:"publicProfile",handle:req.query.handle}:typeof req.body==="string"?JSON.parse(req.body):req.body;
    if(!body||typeof body!=="object"||Array.isArray(body)||JSON.stringify(body).length>2048)
      throw Error("body");
    if(!["inspect","claim","profile","updateProfile","publicProfile","publicResults","withdrawYouth"].includes(body.action))throw Error("action");
  }catch{return res.status(400).json({error:"invalid_request"});}
  const linked=isSession(body.recoveryToken);
  let db,invited=false,anonymous=false,publicAccount=false,youthAccount=false;const signup=qrSignup(process.env),qr=qrAccess(process.env),club=clubAccess(process.env);
  try{
    // Current physical pilot keys cannot be authenticated by the site. Show
    // decoded TEST data only; never let a reserved test proof reach any DB.
    if(["inspect","claim"].includes(body.action)){
      const raw=decode(body.token);
      if(raw.keyId===PILOT){
        if(body.action!=="inspect")return res.status(403).json({error:"test_only"});
        return res.status(200).json({kind:"test",verified:false,result:view(raw),profile:null});
      }
    }
    if(!enabled())return res.status(503).json({error:"pilot_closed"});
    if(body.action==="publicResults")return res.status(404).json({error:"public_not_found"});
    if(restricted){
      if(body.action==="publicProfile"&&!publicEnabled)return res.status(404).json({error:"public_not_found"});
      if(body.action!=="publicProfile"&&!pilotAuthorized(process.env,body.recoveryToken)){
        if(signup&&body.action==="inspect"&&body.recoveryToken==null)anonymous=true;
        else{
          if(!club&&!qr&&!youth)return res.status(403).json({error:"pilot_invite"});
          try{if(linked&&!connectEnabled(process.env))throw Error();accessHash(body.recoveryToken);invited=true;}catch{return res.status(403).json({error:"pilot_invite"});}
        }
      }
      if(body.action==="updateProfile"&&((body.isPublic!==false&&!(publicEnabled&&body.isPublic===true)) ||
          (body.card?.ageGroup!=null&&!require("../assets/profile-age-groups.js").adult(body.card.ageGroup)&&!(youth&&invited&&body.card.ageGroup==="15+")) ||
          (body.card?.age!=null && body.card.age!=="" && Number(body.card.age)<18)))
        return res.status(403).json({error:"pilot_private"});
    }
    // Both the registration API and the QR claim path honor closed enrollment.
    // Existing authenticated profiles may still claim signed receipts.
    if(body.action==="claim"&&!restricted&&!pilotEnabled(process.env,"TF_PARTICIPANT_REGISTRATION_ENABLED")){
      delete body.nickname;delete body.consent;
    }
    const {Client}=require("pg");
    db=new Client({connectionString:process.env.DATABASE_URL,connectionTimeoutMillis:5000,statement_timeout:5000,query_timeout:7000});
    await db.connect();
    const response=await withTransaction(db,async tx=>{
      let allowed=false,qrAllowed=false,rootHash=null;
      if(restricted&&linked&&body.action!=="publicProfile"){try{rootHash=await resolveHash(db,process.env,body.recoveryToken);}catch{throw new ReceiptError("pilot_invite",403);}if(pilotAuthorizedHash(process.env,rootHash))invited=false;}
      if(restricted&&body.action==="publicProfile")return loadPublicProfile(tx,body.handle);
      publicAccount=publicEnabled&&!invited&&!anonymous;
      if(invited){const hash=rootHash||hashToken(body.recoveryToken);qrAllowed=qr&&await tx.qrAllowed(hash);youthAccount=!qrAllowed&&youth&&await tx.youthAllowed(hash);allowed=qrAllowed||youthAccount||(club&&await tx.invitedAllowed(hash));publicAccount=youthAccount?youthVisible:publicEnabled&&qrAllowed;
        if(!allowed&&(linked||!(signup&&["inspect","claim"].includes(body.action))))throw new ReceiptError("pilot_invite",403);}
      if((anonymous||invited&&!allowed)&&body.action==="inspect"){
        if(invited&&await tx.member(hashToken(body.recoveryToken)))throw new ReceiptError("pilot_invite",403);
        const response=await inspect(tx,body.token,null);
        const raw=decode(body.token),claimed=!!await tx.attempt(raw.device,raw.attempt);
        return {...response,signupPilot:true,signupAvailable:signup&&!response.school&&!claimed,alreadyClaimed:claimed,...(youthOpen?{youthSignup:true}:{})};
      }
      if(invited&&!allowed&&body.action==="claim"){
        if(!signup||typeof body.nickname!=="string")throw new ReceiptError("pilot_invite",403);
        youthAccount=body.ageGroup==="15+"&&youthOpen;publicAccount=youthAccount?youthVisible:publicEnabled&&qr;return claim(tx,body,{qrSignup:true,denyExisting:true,youthSignup:youthOpen});
      }
      if(restricted&&body.action==="updateProfile"&&!youthAccount&&body.card&&Object.hasOwn(body.card,"ageGroup")&&(invited||body.card.ageGroup!=null)&&!require("../assets/profile-age-groups.js").adult(body.card.ageGroup))throw new ReceiptError("pilot_private",403);
      if(body.action==="withdrawYouth"){if(!youthAccount||Object.keys(body).some(k=>!["action","recoveryToken"].includes(k)))throw new ReceiptError("pilot_invite",403);return {withdrawn:await tx.withdrawYouth(rootHash||hashToken(body.recoveryToken))};}
      if(body.action==="inspect")return inspect(tx,body.token,body.recoveryToken);
      if(body.action==="profile")return loadProfile(tx,body.recoveryToken);
      if(body.action==="updateProfile")return updateProfile(tx,body,restricted?{restricted:true,publicAllowed:publicAccount,youth:youthAccount}:{});
      if(body.action==="publicProfile")return loadPublicProfile(tx,body.handle);
      if(restricted){delete body.nickname;delete body.consent;delete body.ageGroup;}
      return claim(tx,body);
    },{restricted,publicOwnerHash:publicEnabled?process.env.TF_OWNER_PILOT_RECOVERY_HASH:null,publicQr:publicEnabled&&qr,publicYouth:youthVisible,connect:connectEnabled(process.env),previewScoped:process.env.VERCEL_ENV==="preview"&&process.env.TF_TRAINING_ENABLED==="1"});
    if(restricted&&body.action==="inspect"&&!response.profile&&!response.signupPilot)return res.status(404).json({error:"profile_required"});
    if(restricted&&response.profile&&body.action!=="publicProfile"){response.profile.restrictedPilot=true;response.profile.publicProfileEnabled=publicAccount;if(invited)response.profile.clubMemberPilot=true;if(invited&&!youthAccount)response.profile.privateGalleryEnabled=require("../lib/private-gallery.cjs").enabled(process.env)&&require("../lib/private-gallery.cjs").adultGallery(process.env);if(youthAccount){response.profile.youthPilot=true;response.profile.youthClubsEnabled=process.env.TF_YOUTH_CLUBS_ENABLED==="1";response.profile.privateGalleryEnabled=require('../lib/private-gallery.cjs').enabled(process.env)&&require('../lib/private-gallery.cjs').youthGallery(process.env);}}
    return res.status(200).json(response);
  }catch(e){
    if(e instanceof ReceiptError)return res.status(e.status).json({error:e.code});
    // Never log a token, profile credential, driver message, or query.
    return res.status(503).json({error:"unavailable"});
  }finally{if(db)await db.end().catch(()=>{});}
};


