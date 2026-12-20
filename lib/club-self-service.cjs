"use strict";
const {hashToken,restrictedPilot,pilotAuthorized,pilotAuthorizedHash}=require("./participant-registration.cjs");
const {resolveHash}=require("./profile-connect.cjs");
// Independent opt-in. No new profile, youth, or anonymous access.
const selfService=e=>restrictedPilot(e)&&!!e.DATABASE_URL&&["TF_CLUB_SELF_SERVICE_ENABLED","TF_OWNER_CLUB_ENABLED","TF_OWNER_CLUBHOME_ENABLED","TF_CLUB_ACCESS_ENABLED","TF_CLUB_MEMBER_ADMIN_ENABLED","TF_CLUB_MULTI_HOME_ENABLED"].every(k=>e[k]==="1");
async function authorize(db,env,token,resolved=null){
 if(pilotAuthorized(env,token))return true;
 if(!selfService(env))return false;
 let hash;try{hash=resolved||await resolveHash(db,env,token);}catch{return false;}
 if(pilotAuthorizedHash(env,hash))return true;
 const r=await db.query("SELECT tf_community.invited_profile_allowed($1) AS allowed",[hash]);
 if(r.rows[0]?.allowed===true)return true;
 if(env.TF_YOUTH_CLUBS_ENABLED!=="1"||env.TF_YOUTH_QR_ACCESS_ENABLED!=="1")return false;
 const y=await db.query("SELECT tf_community.youth_club_allowed($1) AS allowed",[hash]);return y.rows[0]?.allowed===true;
}
module.exports={selfService,authorize};
