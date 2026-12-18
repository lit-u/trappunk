"use strict";
const {rights,cleanText}=require("./community.cjs");
const {actor,adult}=require("./community-charts-db.cjs");
const {isSession}=require("./profile-connect.cjs");
const QA=require("./clubhouse-qa-scope.cjs");
const LIFE=require("./etc-life.cjs");
const GROUPS=require("../assets/profile-age-groups.js");
const ACTIONS=["load","post","report","calendarAdd","calendarCancel","rsvp","prefs","honor","honorRevoke"];
const fail=code=>{throw Error(code);};
const uuid=v=>typeof v==="string"&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(v)?v:fail("invalid_request");
const bool=v=>typeof v==="boolean"?v:fail("invalid_request");
// Preserve original age-group capabilities as policy, not as permission to enroll children.
// This pilot deliberately only permits adult primary accounts until guardian flow is implemented.
function capabilities(p,pm=false){const declared=GROUPS.groups.find(g=>g.id===p.age_group);const actual=Number.isInteger(p.age)?GROUPS.groups.find(g=>g.id===GROUPS.fromAge(p.age)):null;const group=!declared||Number.isInteger(p.age)&&!actual?null:actual&&actual.min<declared.min?actual.id:declared.id;return rights(group,{pm,suspended:p.suspended});}
async function execute(db,b,env){
 if(!b||!ACTIONS.includes(b.action)||typeof b.recoveryToken!=="string")fail("invalid_request");
 if(isSession(b.recoveryToken))fail("primary_required");
 const q=(s,a=[])=>db.query(s,a),one=async(s,a=[])=> (await q(s,a)).rows[0]??null;
 await q("SELECT pg_advisory_xact_lock(827341,20261207)");
 const p=await actor(db,b.recoveryToken,env,true);
 if(!adult(p)||p.suspended||!QA.allowed(env,p.id))fail("forbidden");
 const id=p.id,cid=uuid(b.clubId),perms=capabilities(p,env.TF_COMMUNITY_PM_ENABLED==="1"),today=new Date().toISOString().slice(0,10);
 const club=await one("SELECT c.id,c.founder_id FROM tf_community.clubs c JOIN tf_community.club_members m ON m.club_id=c.id WHERE c.id=$1 AND c.state='active' AND m.participant_id=$2 AND m.state='accepted'",[cid,id]);
 if(!club)fail("forbidden");const owner=club.founder_id===id;
 const needOwner=()=>{if(!owner)fail("forbidden");};
 // Accepted active members only, block pairs and ineligible senders filtered on every read/report.
 const visible=`m.club_id=$1 AND EXISTS(SELECT 1 FROM tf_community.club_members cm WHERE cm.club_id=m.club_id AND cm.participant_id=m.sender AND cm.state='accepted')
 AND EXISTS(SELECT 1 FROM public.tf_participants p WHERE p.id=m.sender AND p.age_group IN ('18+','22+','60+') AND (p.age IS NULL OR p.age>=18))
 AND NOT EXISTS(SELECT 1 FROM tf_community.suspensions s WHERE s.participant_id=m.sender)
 AND NOT EXISTS(SELECT 1 FROM tf_community.blocks bl WHERE (bl.blocker=$2 AND bl.blocked=m.sender) OR (bl.blocker=m.sender AND bl.blocked=$2))`;
 if(b.action==="post"){
  if(!perms.teamChat||!["chat","announcement"].includes(b.kind))fail("forbidden");
  if(b.kind==="announcement")needOwner();
  const body=cleanText(b.text,1000,{peer:true});
  if(Number((await one("SELECT count(*) AS n FROM tf_community.clubhouse_posts WHERE sender=$1 AND created_at>now()-interval '1 minute'",[id])).n)>=12)fail("rate_limit");
  await q("INSERT INTO tf_community.clubhouse_posts(club_id,sender,kind,body) VALUES($1,$2,$3,$4)",[cid,id,b.kind,body]);
 }else if(b.action==="report"){
  if(!["abuse","spam","unsafe","other"].includes(b.reason))fail("invalid_request");
  const m=await one("SELECT m.id,m.sender FROM tf_community.clubhouse_posts m WHERE "+visible+" AND m.id=$3",[cid,id,uuid(b.postId)]);
  if(!m||m.sender===id)fail("forbidden");
  await q("INSERT INTO tf_community.clubhouse_reports(post_id,reporter,reason) VALUES($1,$2,$3) ON CONFLICT DO NOTHING",[m.id,id,b.reason]);
 }else if(b.action==="calendarAdd"){
  needOwner();if(!LIFE.kinds.includes(b.kind)||!LIFE.dateOK(b.date)||b.date<today||typeof b.annual!=="boolean"||(b.annual&&b.kind!=="celebration"))fail("invalid_request");
  if(Number((await one("SELECT count(*) AS n FROM tf_community.club_calendar WHERE club_id=$1 AND cancelled_at IS NULL AND (annual OR event_date>=CURRENT_DATE)",[cid])).n)>=100)fail("capacity");
  await q("INSERT INTO tf_community.club_calendar(club_id,title,kind,event_date,annual,created_by) VALUES($1,$2,$3,$4,$5,$6)",[cid,cleanText(b.title,100,{peer:true}),b.kind,b.date,b.annual,id]);
 }else if(b.action==="calendarCancel"){
  needOwner();await q("UPDATE tf_community.club_calendar SET cancelled_at=now() WHERE club_id=$1 AND id=$2 AND cancelled_at IS NULL",[cid,uuid(b.eventId)]);
 }else if(b.action==="rsvp"){
  if(!perms.eventInvites||!["yes","no","maybe"].includes(b.response))fail("invalid_request");
  const e=await one("SELECT to_char(event_date,'YYYY-MM-DD') AS date,annual FROM tf_community.club_calendar WHERE club_id=$1 AND id=$2 AND cancelled_at IS NULL",[cid,uuid(b.eventId)]);
  if(!e||!LIFE.occurrence(e.date,e.annual,today)||b.occurrence!==LIFE.occurrence(e.date,e.annual,today))fail("not_available");
  await q("INSERT INTO tf_community.club_calendar_rsvp(club_id,event_id,participant_id,occurrence,response) VALUES($1,$2,$3,$4,$5) ON CONFLICT(event_id,participant_id,occurrence) DO UPDATE SET response=EXCLUDED.response",[cid,b.eventId,id,b.occurrence,b.response]);
 }else if(b.action==="prefs"){
  const share=bool(b.share),birthday=b.birthday??"";if(birthday!==""&&!LIFE.birthdayOK(birthday))fail("invalid_request");
  await q(`INSERT INTO tf_community.club_life_preferences(club_id,participant_id,share_since,birthday_md) VALUES($1,$2,CASE WHEN $3::boolean THEN now() END,NULLIF($4,''))
  ON CONFLICT(club_id,participant_id) DO UPDATE SET share_since=CASE WHEN $3 THEN COALESCE(tf_community.club_life_preferences.share_since,now()) END,birthday_md=EXCLUDED.birthday_md`,[cid,id,share,share?birthday:""]);
 }else if(b.action==="honor"){
  needOwner();if(!LIFE.honors.includes(b.kind)||typeof b.handle!=="string"||!/^@?[a-z0-9][a-z0-9_-]{2,23}$/.test(b.handle))fail("invalid_request");
  const t=await one(`SELECT p.id FROM public.tf_participants p JOIN public.tf_profile_preferences f ON f.participant_id=p.id
  JOIN tf_community.club_members m ON m.participant_id=p.id AND m.club_id=$1 AND m.state='accepted'
  JOIN tf_community.club_life_preferences l ON l.club_id=m.club_id AND l.participant_id=p.id AND l.share_since IS NOT NULL
  WHERE f.handle=$2 AND f.is_public AND p.age_group IN ('18+','22+','60+') AND (p.age IS NULL OR p.age>=18)
  AND NOT EXISTS(SELECT 1 FROM tf_community.suspensions s WHERE s.participant_id=p.id)
  AND NOT EXISTS(SELECT 1 FROM tf_community.blocks bl WHERE (bl.blocker=$3 AND bl.blocked=p.id) OR (bl.blocker=p.id AND bl.blocked=$3))`,[cid,b.handle.replace(/^@/,""),id]);
  if(!t||!QA.allowed(env,t.id)||b.kind==="founder"&&t.id!==id)fail("not_available");
  await q("INSERT INTO tf_community.club_honors(club_id,participant_id,kind,note,granted_by) VALUES($1,$2,$3,$4,$5)",[cid,t.id,b.kind,b.note?cleanText(b.note,160,{peer:true}):"",id]);
 }else if(b.action==="honorRevoke"){
  needOwner();await q("UPDATE tf_community.club_honors SET revoked_at=now() WHERE club_id=$1 AND id=$2 AND revoked_at IS NULL",[cid,uuid(b.honorId)]);
 }
 const posts=(await q(`SELECT m.id,m.kind,m.body AS text,m.created_at AS "createdAt",m.sender=$2 AS self,
 CASE WHEN f.is_public THEN f.handle END AS handle,CASE WHEN f.is_public THEN f.avatar END AS avatar
 FROM tf_community.clubhouse_posts m LEFT JOIN public.tf_profile_preferences f ON f.participant_id=m.sender WHERE `+visible+" ORDER BY m.created_at DESC,m.id DESC LIMIT 50",[cid,id])).rows.reverse();
 const events=(await q("SELECT id,title,kind,to_char(event_date,'YYYY-MM-DD') AS date,annual FROM tf_community.club_calendar WHERE club_id=$1 AND cancelled_at IS NULL AND (annual OR event_date>=CURRENT_DATE) ORDER BY event_date LIMIT 100",[cid])).rows.map(e=>({...e,occurrence:LIFE.occurrence(e.date,e.annual,today)})).filter(e=>e.occurrence).sort((a,b)=>a.occurrence.localeCompare(b.occurrence));
 const rsvps=(await q("SELECT event_id,to_char(occurrence,'YYYY-MM-DD') AS occurrence,response FROM tf_community.club_calendar_rsvp WHERE club_id=$1 AND participant_id=$2 AND occurrence>=CURRENT_DATE LIMIT 100",[cid,id])).rows;
 for(const e of events)e.response=rsvps.find(r=>r.event_id===e.id&&r.occurrence===e.occurrence)?.response??null;
 const pref=await one("SELECT share_since IS NOT NULL AS share,COALESCE(birthday_md,'') AS birthday FROM tf_community.club_life_preferences WHERE club_id=$1 AND participant_id=$2",[cid,id]);
 const honors=(await q(`SELECT h.id,h.kind,h.note,f.handle FROM tf_community.club_honors h
 JOIN tf_community.club_life_preferences l ON l.club_id=h.club_id AND l.participant_id=h.participant_id AND l.share_since IS NOT NULL
 JOIN tf_community.club_members cm ON cm.club_id=h.club_id AND cm.participant_id=h.participant_id AND cm.state='accepted'
 JOIN public.tf_participants p ON p.id=h.participant_id JOIN public.tf_profile_preferences f ON f.participant_id=p.id
 WHERE h.club_id=$1 AND h.revoked_at IS NULL AND f.is_public AND p.age_group IN ('18+','22+','60+') AND (p.age IS NULL OR p.age>=18)
 AND NOT EXISTS(SELECT 1 FROM tf_community.suspensions s WHERE s.participant_id=p.id)
 AND NOT EXISTS(SELECT 1 FROM tf_community.blocks bl WHERE (bl.blocker=$2 AND bl.blocked=p.id) OR (bl.blocker=p.id AND bl.blocked=$2))
 ORDER BY h.granted_at DESC LIMIT 50`,[cid,id])).rows;
 const shared=`lp.club_id=$1 AND cm.state='accepted' AND lp.share_since IS NOT NULL AND f.is_public AND f.handle IS NOT NULL
 AND p.age_group IN ('18+','22+','60+') AND (p.age IS NULL OR p.age>=18)
 AND NOT EXISTS(SELECT 1 FROM tf_community.suspensions s WHERE s.participant_id=p.id)
 AND NOT EXISTS(SELECT 1 FROM tf_community.blocks bl WHERE (bl.blocker=$2 AND bl.blocked=p.id) OR (bl.blocker=p.id AND bl.blocked=$2))`;
 const join=` FROM tf_community.club_life_preferences lp JOIN tf_community.club_members cm USING(club_id,participant_id)
 JOIN public.tf_participants p ON p.id=cm.participant_id JOIN public.tf_profile_preferences f ON f.participant_id=p.id `;
 const birthdays=(await q("SELECT f.handle,lp.birthday_md AS birthday"+join+" WHERE "+shared+" AND lp.birthday_md IS NOT NULL ORDER BY f.handle LIMIT 50",[cid,id])).rows.map(x=>({handle:x.handle,date:LIFE.nextAnnual(x.birthday,today)})).filter(x=>x.date).sort((a,b)=>a.date.localeCompare(b.date));
 const perfect=(await q("SELECT f.handle,a.h,a.c,a.claimed_at AS at"+join+" JOIN public.tf_attempt_owners a ON a.participant_id=p.id WHERE "+shared+
 " AND a.school_id IS NULL AND a.score=25 AND a.claimed_at>=GREATEST(lp.share_since,COALESCE(cm.accepted_at,lp.share_since)) AND to_timestamp(a.ended_utc)>=lp.share_since ORDER BY a.claimed_at DESC LIMIT 20",[cid,id])).rows;
 return {owner,posts,events,honors,birthdays,perfect,prefs:pref||{share:false,birthday:""},rights:{chat:perms.teamChat,events:perms.eventInvites,pm:false}};
}
module.exports={execute,ACTIONS,capabilities};
