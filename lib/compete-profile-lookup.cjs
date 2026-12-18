"use strict";
const qr=require("../assets/participant-qr.js");
const groups=require("../assets/profile-age-groups.js");
const {authorized}=require("./compete-sync.cjs");
const avatars=new Set(["silhouette","punk","goth","emo","ghost","neon","diva","witch","rockabilly","grandpa","professor","alien","robot","vampire"]);
function enabled(env){
  return env.VERCEL_ENV==="preview"&&!!env.DATABASE_URL&&
    env.TF_PARTICIPANT_REGISTRATION_ENABLED==="1"&&env.TF_COMPETE_PROFILE_LOOKUP_ENABLED==="1"&&
    typeof env.TF_COMPETE_SYNC_TOKEN==="string"&&env.TF_COMPETE_SYNC_TOKEN.length>=32;
}
function allowed(header,env){return enabled(env)&&authorized(header,env.TF_COMPETE_SYNC_TOKEN);}
function parseId(id){
  if(typeof id!=="string"||!/^TF-\d{6}$/.test(id)||id==="TF-000000")throw Error("Invalid ID");
  return Number(id.slice(3));
}
// Exactly the offline card format; never send exact age, recovery hash,
// handle, profile visibility, token, history or other private fields.
function payload(row){
  const id="TF-"+String(row.id).padStart(6,"0");parseId(id);
  const ageGroup=groups.valid(row.age_group)?row.age_group:groups.fromAge(row.age);
  return qr.profilePayload({id,name:row.name,city:row.city??"",
    ageGroup:ageGroup??"",gunSerial:row.owns_tfgun?row.gun_serial??"":"",
    avatar:avatars.has(row.avatar)?row.avatar:"",gender:row.gender??"",
    country:row.country_code??""});
}
module.exports={enabled,allowed,parseId,payload};
