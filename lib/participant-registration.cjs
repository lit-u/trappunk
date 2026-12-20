"use strict";
const { createHash, timingSafeEqual } = require("node:crypto");
const text = (v, required) => {
  if (typeof v !== "string") throw Error("Invalid name or city");
  const s = v.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase().trim().replace(/ +/g, " ");
  if ((!s && required) || (s && !/^[A-Z0-9][A-Z0-9 -]{0,19}$/.test(s))) throw Error("Use 1–20 letters, numbers, spaces or hyphens");
  return s;
};
function normalizeProfile(p) {
  if (!p || typeof p !== "object" || p.consent !== true || typeof p.ownsTfgun !== "boolean") throw Error("Consent and TFGUN choice required");
  const age = p.age === "" || p.age == null ? null : p.age;
  if (age !== null && (!Number.isInteger(age) || age < 0 || age > 120)) throw Error("Invalid age");
  let gunSerial = p.gunSerial || null;
  if (gunSerial !== null) {
    if (!p.ownsTfgun || typeof gunSerial !== "string" || !/^\d{1,3}$/.test(gunSerial)) throw Error("Invalid TFGUN serial");
    gunSerial = gunSerial.padStart(3,"0");
  }
  return {name:text(p.name,true),city:text(p.city,false),age,ownsTfgun:p.ownsTfgun,gunSerial};
}
function hashToken(token) {
  if (typeof token !== "string" || !/^[0-9a-f]{64}$/.test(token)) throw Error("Invalid recovery token");
  return createHash("sha256").update(token).digest("hex");
}
function publicProfile(row) {
  return {id:"TF-"+String(row.id).padStart(6,"0"),name:row.name,city:row.city,age:row.age,ownsTfgun:row.owns_tfgun,gunSerial:row.gun_serial};
}
function parseIds(ids) {
  if (!Array.isArray(ids) || ids.length < 1 || ids.length > 120 || ids.some(x => typeof x !== "string" || !/^TF-\d{6}$/.test(x))) throw Error("Invalid ID list");
  return [...new Set(ids.map(x => Number(x.slice(3))))];
}
// Fail closed: production pilot is a single owner-authorized recovery credential.
function restrictedPilot(env) {
  return env.VERCEL_ENV === "production" && env.TF_OWNER_PILOT_ENABLED === "1" &&
    /^[0-9a-f]{64}$/.test(env.TF_OWNER_PILOT_RECOVERY_HASH || "");
}
function pilotEnabled(env, flag) {
  return !!env.DATABASE_URL && (env.VERCEL_ENV === "preview" && env[flag] === "1" || restrictedPilot(env));
}
function pilotAuthorizedHash(env, hash) {
  if (!restrictedPilot(env)||typeof hash!=="string"||! /^[0-9a-f]{64}$/.test(hash)) return false;
  return timingSafeEqual(Buffer.from(hash,"hex"),Buffer.from(env.TF_OWNER_PILOT_RECOVERY_HASH,"hex"));
}
function pilotAuthorized(env, token) {
  try {return pilotAuthorizedHash(env,hashToken(token));}catch{return false;}
}
module.exports = {normalizeProfile,hashToken,publicProfile,parseIds,restrictedPilot,pilotEnabled,pilotAuthorized,pilotAuthorizedHash};

