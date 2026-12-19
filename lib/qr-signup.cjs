"use strict";
const {restrictedPilot}=require("./participant-registration.cjs");
const qrAccess=e=>restrictedPilot(e)&&!!e.DATABASE_URL&&e.TF_QR_PROFILE_ACCESS_ENABLED==="1";
const qrSignup=e=>qrAccess(e)&&e.TF_QR_SIGNUP_ENABLED==="1";
const clubAccess=e=>restrictedPilot(e)&&e.TF_CLUB_ACCESS_ENABLED==="1"&&e.TF_CLUB_ONBOARDING_ENABLED==="1";
const youthAccess=e=>qrAccess(e)&&e.TF_YOUTH_QR_ACCESS_ENABLED==="1";
const youthSignup=e=>youthAccess(e)&&qrSignup(e)&&e.TF_YOUTH_QR_SIGNUP_ENABLED==="1";
const youthPublic=e=>youthAccess(e)&&e.TF_PUBLIC_PROFILES_ENABLED==="1"&&e.TF_YOUTH_PUBLIC_ENABLED==="1";
module.exports={qrAccess,qrSignup,clubAccess,youthAccess,youthSignup,youthPublic};
