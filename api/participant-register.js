"use strict";
const { Client } = require("pg");
const { authorized } = require("../lib/compete-sync.cjs");
const { normalizeProfile, hashToken, publicProfile, parseIds } = require("../lib/participant-registration.cjs");

module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "private, no-store");
  res.setHeader("Referrer-Policy", "no-referrer");
  res.setHeader("X-Content-Type-Options", "nosniff");
  // Explicit preview-only gate. Do not open to public users until the privacy,
  // rate limiting, legacy IDs and device-flow checks in the docs are complete.
  const enabled = process.env.VERCEL_ENV === "preview" &&
    process.env.TF_PARTICIPANT_REGISTRATION_ENABLED === "1" && !!process.env.DATABASE_URL;
  if (req.method === "GET") return res.status(200).json({enabled});
  if (req.method !== "POST") {
    res.setHeader("Allow", "GET, POST"); return res.status(405).json({error:"Method not allowed"});
  }
  if (!enabled) return res.status(503).json({error:"Pilot not open"});
  if (!String(req.headers["content-type"] || "").toLowerCase().startsWith("application/json"))
    return res.status(415).json({error:"JSON required"});
  let body, hash, profile, ids;
  try {
    if (Number(req.headers["content-length"] || 0) > 4096) return res.status(413).json({error:"Payload too large"});
    body = typeof req.body === "string" ? JSON.parse(req.body) : req.body;
    if (!body || typeof body !== "object" || JSON.stringify(body).length > 4096) throw Error("Invalid request");
    if (body.action === "lookup") {
      if (!authorized(req.headers.authorization, process.env.TF_COMPETE_SYNC_TOKEN))
        return res.status(401).json({error:"Unauthorized"});
      ids = parseIds(body.ids);
    } else {
      hash = hashToken(body.token);
      if (body.action === "update") {
        if (typeof req.headers.host !== "string" || req.headers.origin !== "https://"+req.headers.host)
          return res.status(403).json({error:"Invalid origin"});
        if (Object.hasOwn(body,"id") || Object.hasOwn(body.profile || {},"id")) throw Error("ID cannot be changed");
        profile = normalizeProfile(body.profile);
      } else if (body.action === "register") profile = normalizeProfile(body.profile);
      else if (body.action !== "recover") throw Error("Invalid action");
    }
  } catch (e) { return res.status(400).json({error:e.message}); }
  const db = new Client({connectionString:process.env.DATABASE_URL,connectionTimeoutMillis:5000,statement_timeout:5000,query_timeout:7000});
  const fields = "id, name, city, age, owns_tfgun, gun_serial";
  try {
    await db.connect();
    if (ids) {
      const r = await db.query("SELECT "+fields+" FROM public.tf_participants WHERE id = ANY($1::integer[])", [ids]);
      return res.status(200).json({participants:r.rows.map(publicProfile)});
    }
    if (body.action === "update") {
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
    const r = await db.query("SELECT "+fields+" FROM public.tf_participants WHERE recovery_hash=$1", [hash]);
    if (!r.rowCount) return res.status(404).json({error:"Card not found"});
    return res.status(200).json({participant:publicProfile(r.rows[0])});
  } catch (e) {
    console.error("TF participant registry unavailable", e.code || e.name);
    return res.status(503).json({error:"Registration unavailable"});
  } finally { await db.end().catch(()=>{}); }
};
