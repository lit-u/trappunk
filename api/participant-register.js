"use strict";
const {isSession,accessHash,accessWhere,connectEnabled,resolveHash}=require("../lib/profile-connect.cjs");
const { Client } = require("pg");
const {qrAccess,clubAccess,youthAccess}=require("../lib/qr-signup.cjs");
const cards=require("../lib/compete-profile-lookup.cjs");
const { authorized } = require("../lib/compete-sync.cjs");
const { normalizeProfile, hashToken, publicProfile, parseIds, restrictedPilot, pilotEnabled, pilotAuthorized, pilotAuthorizedHash } = require("../lib/participant-registration.cjs");

module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "private, no-store");
  res.setHeader("Referrer-Policy", "no-referrer");
  res.setHeader("X-Content-Type-Options", "nosniff");
  // Ordinary production registration remains closed. The single-owner pilot is opt-in.
  const restricted = restrictedPilot(process.env);
  const enabled = pilotEnabled(process.env,"TF_PARTICIPANT_REGISTRATION_ENABLED");
  if (req.method === "GET") return res.status(200).json({enabled,restricted});
  if (req.method !== "POST") {
    res.setHeader("Allow", "GET, POST"); return res.status(405).json({error:"Method not allowed"});
  }
  if (!enabled) return res.status(503).json({error:"Pilot not open"});
  if (!String(req.headers["content-type"] || "").toLowerCase().startsWith("application/json"))
    return res.status(415).json({error:"JSON required"});
  let body, hash, profile, ids, invitedRecovery=false;
  try {
    if (Number(req.headers["content-length"] || 0) > 4096) return res.status(413).json({error:"Payload too large"});
    body = typeof req.body === "string" ? JSON.parse(req.body) : req.body;
    if (!body || typeof body !== "object" || JSON.stringify(body).length > 4096) throw Error("Invalid request");
    if(body.action==="lookup-card"){
      if(!cards.enabled(process.env))return res.status(503).json({error:"Lookup not enabled"});
      if(!cards.allowed(req.headers.authorization,process.env))return res.status(401).json({error:"Unauthorized"});
      const id=cards.parseId(body.id);
      if(Object.keys(body).some(k=>k!=="action"&&k!=="id"))throw Error("Invalid lookup");
      const db=new Client({connectionString:process.env.DATABASE_URL,connectionTimeoutMillis:5000,statement_timeout:5000,query_timeout:7000});
      try{
        await db.connect();
        const r=await db.query("SELECT m.id,m.name,m.city,m.age,m.age_group,m.owns_tfgun,m.gun_serial,m.gender,m.country_code,p.avatar FROM public.tf_participants m LEFT JOIN public.tf_profile_preferences p ON p.participant_id=m.id WHERE m.id=$1",[id]);
        if(r.rowCount!==1)return res.status(404).json({error:"Card not found"});
        const body=cards.payload(r.rows[0]);
        res.setHeader("Content-Type","text/plain; charset=us-ascii");
        res.setHeader("Content-Length",Buffer.byteLength(body));
        return res.status(200).send(body);
      }catch(e){console.error("TF card lookup unavailable",e.code||e.name);return res.status(503).json({error:"Lookup unavailable"});}
      finally{await db.end().catch(()=>{});}
    }
    if (restricted) {
      if (typeof req.headers.host !== "string" || req.headers.origin !== "https://"+req.headers.host ||
          !["register","recover","update"].includes(body.action))
        return res.status(403).json({error:"Pilot invitation required"});
      if(!pilotAuthorized(process.env,body.token)){
        if(body.action!=="recover"||(!clubAccess(process.env)&&!qrAccess(process.env)&&!youthAccess(process.env))||Object.keys(body).some(k=>!["action","token"].includes(k)))return res.status(403).json({error:"Pilot invitation required"});
        if(isSession(body.token)&&!connectEnabled(process.env))throw Error("Profile required");accessHash(body.token);invitedRecovery=true;
      }
    }
    if (body.action === "lookup") {
      if (!authorized(req.headers.authorization, process.env.TF_COMPETE_SYNC_TOKEN))
        return res.status(401).json({error:"Unauthorized"});
      ids = parseIds(body.ids);
    } else {
      if(isSession(body.token)){
        if(body.action!=="recover"||!connectEnabled(process.env))return res.status(403).json({error:"Profile required"});
        hash=accessHash(body.token);
      }else hash = hashToken(body.token);
      if (body.action === "update") {
        if (typeof req.headers.host !== "string" || req.headers.origin !== "https://"+req.headers.host)
          return res.status(403).json({error:"Invalid origin"});
        if (Object.hasOwn(body,"id") || Object.hasOwn(body.profile || {},"id")) throw Error("ID cannot be changed");
        profile = normalizeProfile(body.profile);
      } else if (body.action === "register") profile = normalizeProfile(body.profile);
      else if (body.action !== "recover") throw Error("Invalid action");
    }
    if (restricted && profile && profile.age !== null && profile.age < 18)
      return res.status(400).json({error:"Adult pilot only"});
  } catch (e) { return res.status(400).json({error:e.message}); }
  const db = new Client({connectionString:process.env.DATABASE_URL,connectionTimeoutMillis:5000,statement_timeout:5000,query_timeout:7000});
  const fields = "id, name, city, age, owns_tfgun, gun_serial";
  try {
    await db.connect();
    if(invitedRecovery){
      await db.query("BEGIN");
      if(isSession(body.token)){try{hash=await resolveHash(db,process.env,body.token);}catch{await db.query("ROLLBACK");return res.status(403).json({error:"Profile required"});}}
      let allowed=pilotAuthorizedHash(process.env,hash);
      if(!allowed&&clubAccess(process.env))allowed=(await db.query("SELECT tf_community.invited_profile_allowed($1) AS allowed",[hash])).rows[0]?.allowed===true;
      if(!allowed&&qrAccess(process.env))allowed=(await db.query("SELECT tf_community.qr_profile_allowed($1) AS allowed",[hash])).rows[0]?.allowed===true;
      if(!allowed&&youthAccess(process.env))allowed=(await db.query("SELECT tf_community.youth_qr_allowed($1) AS allowed",[hash])).rows[0]?.allowed===true;
      if(!allowed){await db.query("ROLLBACK");return res.status(403).json({error:"Pilot invitation required"});}
      const r=await db.query("SELECT "+fields+" FROM public.tf_participants WHERE recovery_hash=$1",[hash]);
      await db.query("COMMIT");
      if(r.rowCount!==1)return res.status(404).json({error:"Card not found"});
      return res.status(200).json({participant:publicProfile(r.rows[0])});
    }
    if (ids) {
      const r = await db.query("SELECT "+fields+" FROM public.tf_participants WHERE id = ANY($1::integer[])", [ids]);
      return res.status(200).json({participants:r.rows.map(publicProfile)});
    }
    if (body.action === "update") {
      // The unified editor owns nickname + address updates and quota. Older
      // card clients cannot bypass the quota while profiles are enabled.
      if (pilotEnabled(process.env,"TF_RESULT_RECEIPTS_ENABLED"))
        return res.status(409).json({error:"Use the profile editor"});
      // Only the private recovery credential authorizes a change. Never insert,
      // modify the permanent identity, event snapshots, receipts or device registry.
      const r = await db.query("UPDATE public.tf_participants SET name=$2,city=$3,age=$4,owns_tfgun=$5,gun_serial=$6 WHERE recovery_hash=$1 RETURNING "+fields,
        [hash,profile.name,profile.city,profile.age,profile.ownsTfgun,profile.gunSerial]);
      if (!r.rowCount) return res.status(404).json({error:"Card not found"});
      return res.status(200).json({participant:publicProfile(r.rows[0])});
    }
    if (profile) {
      // Retries with the same private token return the same permanent ID.
      const r = await db.query("INSERT INTO public.tf_participants(recovery_hash,name,city,age,owns_tfgun,gun_serial,consent_version) VALUES($1,$2,$3,$4,$5,$6,1) ON CONFLICT(recovery_hash) DO NOTHING RETURNING "+fields,
        [hash,profile.name,profile.city,profile.age,profile.ownsTfgun,profile.gunSerial]);
      if (r.rowCount) return res.status(201).json({participant:publicProfile(r.rows[0])});
    }
    const r = await db.query("SELECT "+fields+" FROM public.tf_participants WHERE "+accessWhere(hash,connectEnabled(process.env)), [hash]);
    if (!r.rowCount) return res.status(404).json({error:"Card not found"});
    return res.status(200).json({participant:publicProfile(r.rows[0])});
  } catch (e) {
    console.error("TF participant registry unavailable", e.code || e.name);
    return res.status(503).json({error:"Registration unavailable"});
  } finally { await db.end().catch(()=>{}); }
};

