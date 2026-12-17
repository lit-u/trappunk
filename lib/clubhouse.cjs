"use strict";
const {actor,adult}=require("./community-charts-db.cjs");
const {isSession}=require("./profile-connect.cjs");
const QA=require("./clubhouse-qa-scope.cjs");
const {FORMATS}=require("./community-charts-preview.cjs");
const EMBLEMS=["clay","fox","owl","rocket","wave","bolt","crown","star"],THEMES=["violet","ocean","forest","sunset"];
const ACTIONS=["load","createClub","editClub","inviteClub","respondClub","createTeam","inviteTeam","respondTeam","setClubCharts","setTeamCharts","leaveTeam","archiveTeam"];
const fail=code=>{throw Error(code);};
const uuid=v=>typeof v==="string"&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(v)?v:fail("invalid_request");
function text(v,min,max){if(typeof v!=="string")fail("invalid_request");v=v.trim().replace(/ +/g," ");if(v.length<min||v.length>max||!/^[\p{L}\p{N} &.'-]+$/u.test(v)&&v!=="")fail("invalid_request");return v;}
function style(b){if(!EMBLEMS.includes(b.emblem)||!THEMES.includes(b.theme))fail("invalid_request");return [b.emblem,b.theme];}
function clubInput(b){const name=text(b.name,2,40),label=name.normalize("NFD").replace(/\p{M}/gu,"").toUpperCase().replace(/[^A-Z0-9 -]/g,"").trim().slice(0,20).trim();if(!/^[A-Z0-9][A-Z0-9 -]{0,19}$/.test(label))fail("invalid_request");const city=text(b.city??"",0,40),country=b.country??"";if(typeof country!=="string"||country!==""&&!/^[A-Z]{2}$/.test(country))fail("invalid_request");return [name,label,city,country,...style(b)];}
function handle(v){if(typeof v!=="string"||!/^@?[a-z0-9][a-z0-9_-]{2,23}$/.test(v))fail("invalid_request");return v.replace(/^@/,"");}
function bool(v){if(typeof v!=="boolean")fail("invalid_request");return v;}
async function execute(db,b,env){
 if(!b||!ACTIONS.includes(b.action)||typeof b.recoveryToken!=="string")fail("invalid_request");
 if(isSession(b.recoveryToken))fail("primary_required");
 const q=(s,a=[])=>db.query(s,a),one=async(s,a=[])=> (await q(s,a)).rows[0]??null;
 // Serialize clubhouse changes, consistent with earlier community service. No result rows locked.
 await q("SELECT pg_advisory_xact_lock(827341,20261207)");
 const p=await actor(db,b.recoveryToken,env,true);if(!adult(p)||p.suspended||!QA.allowed(env,p.id))fail("forbidden");
 const id=p.id,verified=(await one("SELECT tf_community.has_verified_device($1) AS ok",[id])).ok===true;
 const club=async k=>{const c=await one("SELECT id,name,founder_id,state FROM tf_community.clubs WHERE id=$1",[uuid(k)]);if(!c||c.state!=="active")fail("not_available");return c;};
 const cm=async(c,n=id)=>one("SELECT state FROM tf_community.club_members WHERE club_id=$1 AND participant_id=$2",[c,n]);
 const owner=async c=>{if(c.founder_id!==id||(await cm(c.id))?.state!=="accepted")fail("forbidden");};
 const team=async k=>{const t=await one("SELECT id,club_id,format,size,state FROM tf_community.teams WHERE id=$1",[uuid(k)]);if(!t||!t.club_id||t.state==="archived")fail("not_available");return t;};
 const tm=async(t,n=id)=>one("SELECT state FROM tf_community.members WHERE team_id=$1 AND participant_id=$2",[t,n]);
 const blocked=async n=>!!await one("SELECT 1 FROM tf_community.blocks WHERE (blocker=$1 AND blocked=$2) OR (blocker=$2 AND blocked=$1)",[id,n]);
 const target=async v=>{
  const t=await one(`SELECT m.id,m.age,m.age_group,m.gender,EXISTS(SELECT 1 FROM tf_community.suspensions s WHERE s.participant_id=m.id) AS suspended
   FROM public.tf_participants m JOIN public.tf_profile_preferences f ON f.participant_id=m.id WHERE f.handle=$1 AND f.is_public`,[handle(v)]);
  if(!t||!adult(t)||t.suspended||!QA.allowed(env,t.id)||await blocked(t.id))fail("not_available");return t;
 };
 const archive=async t=>{await q("UPDATE tf_community.teams SET state='archived',archived_at=now() WHERE id=$1",[t.id]);await q("UPDATE tf_community.members SET state='former',category=NULL WHERE team_id=$1 AND state IN ('accepted','invited')",[t.id]);};
 const limit=async(s,a,n)=>{if(Number((await one(s,a)).n)>=n)fail("capacity");};
 if(b.action==="createClub"){
  if(!verified)fail("verified_device_required");await limit("SELECT count(*) AS n FROM tf_community.clubs WHERE founder_id=$1 AND state='active'",[id],3);
  const c=await one("INSERT INTO tf_community.clubs(name,label,city,country,emblem,theme,founder_id) VALUES($1,$2,$3,$4,$5,$6,$7) RETURNING id",[...clubInput(b),id]);
  await q("INSERT INTO tf_community.club_members(club_id,participant_id,state) VALUES($1,$2,'accepted')",[c.id,id]);
 }else if(b.action==="editClub"){
  const c=await club(b.clubId);await owner(c);
  await q("UPDATE tf_community.clubs SET name=$2,label=$3,city=$4,country=$5,emblem=$6,theme=$7 WHERE id=$1",[c.id,...clubInput(b)]);
 }else if(b.action==="inviteClub"){
  const c=await club(b.clubId);await owner(c);const t=await target(b.handle);if(t.id===id)fail("invalid_request");
  await limit("SELECT count(*) AS n FROM tf_community.club_members WHERE club_id=$1 AND state IN ('accepted','invited')",[c.id],50);
  // No repeated invitations to someone who declined. They can contact the founder outside this pilot.
  if(await cm(c.id,t.id))fail("already_member");
  await q("INSERT INTO tf_community.club_members(club_id,participant_id,state) VALUES($1,$2,'invited')",[c.id,t.id]);
 }else if(b.action==="respondClub"){
  const c=await club(b.clubId);if((await cm(c.id))?.state!=="invited")fail("not_available");const accept=bool(b.accept);
  if(accept&&c.founder_id!=null&&await blocked(c.founder_id))fail("not_available");
  await q("UPDATE tf_community.club_members SET state=$3 WHERE club_id=$1 AND participant_id=$2",[c.id,id,accept?"accepted":"declined"]);
 }else if(b.action==="createTeam"){
  const c=await club(b.clubId);await owner(c);if(!Object.hasOwn(FORMATS,b.format))fail("invalid_request");
  await limit("SELECT count(*) AS n FROM tf_community.teams WHERE club_id=$1 AND state<>'archived'",[c.id],20);
  await q("INSERT INTO tf_community.teams(club_id,name,size,format,emblem,theme) VALUES($1,$2,$3,$4,$5,$6)",[c.id,text(b.name,2,40),FORMATS[b.format],b.format,...style(b)]);
 }else if(b.action==="inviteTeam"){
  const t=await team(b.teamId);await owner(await club(t.club_id));if(t.state!=="draft")fail("not_available");
  const targetMember=b.self===true?await one("SELECT id,gender FROM public.tf_participants WHERE id=$1",[id]):await target(b.handle);
  if((await cm(t.club_id,targetMember.id))?.state!=="accepted")fail("club_membership_required");
  if(t.format==="x1+1"&&!["male","female"].includes(targetMember.gender))fail("mixed_category_required");
  if(await tm(t.id,targetMember.id))fail("already_member");
  if(await one("SELECT 1 FROM tf_community.members WHERE participant_id=$1 AND format=$2 AND state='accepted'",[targetMember.id,t.format]))fail("already_member");
  await limit("SELECT count(*) AS n FROM tf_community.members WHERE team_id=$1 AND state IN ('accepted','invited')",[t.id],t.size);
  await q("INSERT INTO tf_community.members(team_id,size,format,participant_id,state) VALUES($1,$2,$3,$4,'invited')",[t.id,t.size,t.format,targetMember.id]);
 }else if(b.action==="respondTeam"){
  const t=await team(b.teamId);if(t.state!=="draft"||(await tm(t.id))?.state!=="invited")fail("not_available");
  const yes=bool(b.accept);let category=null;
  if(yes){
   if((await cm(t.club_id))?.state!=="accepted")fail("club_membership_required");
   const c=await club(t.club_id);if(c.founder_id!==id&&c.founder_id!=null&&await blocked(c.founder_id))fail("not_available");
   if(await one("SELECT 1 FROM tf_community.members WHERE participant_id=$1 AND format=$2 AND state='accepted'",[id,t.format]))fail("already_member");
   await limit("SELECT count(*) AS n FROM tf_community.members WHERE team_id=$1 AND state='accepted'",[t.id],t.size);
   if(t.format==="x1+1"){category=(await one("SELECT gender FROM public.tf_participants WHERE id=$1",[id])).gender;if(!["male","female"].includes(category))fail("mixed_category_required");if(await one("SELECT 1 FROM tf_community.members WHERE team_id=$1 AND state='accepted' AND category=$2",[t.id,category]))fail("mixed_category_conflict");}
  }
  await q("UPDATE tf_community.members SET state=$3,category=$4 WHERE team_id=$1 AND participant_id=$2",[t.id,id,yes?"accepted":"declined",category]);
  if(Number((await one("SELECT count(*) AS n FROM tf_community.members WHERE team_id=$1 AND state='accepted'",[t.id])).n)===t.size)await q("UPDATE tf_community.teams SET state='active' WHERE id=$1",[t.id]);
 }else if(b.action==="setClubCharts"){
  const c=await club(b.clubId);await owner(c);await q("UPDATE tf_community.clubs SET charts_public=$2 WHERE id=$1",[c.id,bool(b.enabled)]);
 }else if(b.action==="setTeamCharts"){
  const t=await team(b.teamId);await owner(await club(t.club_id));if(t.state!=="active")fail("not_available");await q("UPDATE tf_community.teams SET charts_public=$2 WHERE id=$1",[t.id,bool(b.enabled)]);
 }else if(b.action==="leaveTeam"||b.action==="archiveTeam"){
  const t=await team(b.teamId);if(b.action==="archiveTeam")await owner(await club(t.club_id));else if((await tm(t.id))?.state!=="accepted")fail("forbidden");await archive(t);
 }
 // Only own memberships and their club cards. Do not expose participant IDs,
 // private handles, recovery tokens, ages or device data.
 const clubs=(await q(`SELECT c.id,c.name,c.city,c.country,c.emblem,c.theme,c.charts_public AS charts,
 c.founder_id=$1 AS owner,m.state AS membership FROM tf_community.club_members m JOIN tf_community.clubs c ON c.id=m.club_id
 WHERE m.participant_id=$1 AND m.state IN ('accepted','invited') AND c.state='active' ORDER BY c.name LIMIT 100`,[id])).rows;
 for(const c of clubs){
  c.members=[];c.teams=[];if(c.membership!=="accepted")continue;
  c.members=(await q(`SELECT m.participant_id=$2 AS self,m.state,CASE WHEN f.is_public AND NOT EXISTS(SELECT 1 FROM tf_community.blocks b WHERE (b.blocker=$2 AND b.blocked=m.participant_id) OR (b.blocked=$2 AND b.blocker=m.participant_id)) THEN f.handle END AS handle,CASE WHEN f.is_public AND NOT EXISTS(SELECT 1 FROM tf_community.blocks b WHERE (b.blocker=$2 AND b.blocked=m.participant_id) OR (b.blocked=$2 AND b.blocker=m.participant_id)) THEN f.avatar END AS avatar
    FROM tf_community.club_members m JOIN public.tf_participants p ON p.id=m.participant_id LEFT JOIN public.tf_profile_preferences f ON f.participant_id=p.id
    WHERE m.club_id=$1 AND (m.state='accepted' OR ($3 AND m.state='invited')) AND p.age_group IN ('18+','22+','60+') AND (p.age IS NULL OR p.age>=18) AND NOT EXISTS(SELECT 1 FROM tf_community.suspensions s WHERE s.participant_id=p.id) ORDER BY m.created_at LIMIT 50`,[c.id,id,c.owner])).rows;
  c.teams=(await q(`SELECT t.id,t.name,t.format,t.size,t.emblem,t.theme,t.state,t.charts_public AS charts,
    (SELECT count(*)::int FROM tf_community.members m WHERE m.team_id=t.id AND m.state='accepted') AS ready,
    (SELECT state FROM tf_community.members m WHERE m.team_id=t.id AND m.participant_id=$2) AS membership
    FROM tf_community.teams t WHERE t.club_id=$1 AND t.state<>'archived' ORDER BY t.created_at LIMIT 20`,[c.id,id])).rows;
 }
 return {canCreate:verified,clubs};
}
module.exports={execute,ACTIONS,EMBLEMS,THEMES,clubInput,handle};
