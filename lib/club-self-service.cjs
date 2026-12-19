"use strict";
const {hashToken,restrictedPilot,pilotAuthorized}=require("./participant-registration.cjs");
// Independent opt-in. No new profile, youth, or anonymous access.
const selfService=e=>restrictedPilot(e)&&!!e.DATABASE_URL&&["TF_CLUB_SELF_SERVICE_ENABLED","TF_OWNER_CLUB_ENABLED","TF_OWNER_CLUBHOME_ENABLED","TF_CLUB_ACCESS_ENABLED","TF_CLUB_MEMBER_ADMIN_ENABLED","TF_CLUB_MULTI_HOME_ENABLED"].every(k=>e[k]==="1");
async function authorize(db,env,token){
 if(pilotAuthorized(env,token))return true;
 if(!selfService(env))return false;
 let hash;try{hash=hashToken(token);}catch{return false;}
 const r=await db.query("SELECT tf_community.invited_profile_allowed($1) AS allowed",[hash]);
 return r.rows[0]?.allowed===true;
}
module.exports={selfService,authorize};
