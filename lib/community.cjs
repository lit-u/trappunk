"use strict";
const {accessHash,isSession,connectEnabled}=require("./profile-connect.cjs");
const GROUPS=require("../assets/profile-age-groups.js");
const UUID=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
const ACTIONS=new Set(["load","read","createClub","inviteClub","respondClub","leaveClub","createTeam","inviteTeam","respondTeam","leaveTeam","archiveTeam","send","pmOptIn","requestContact","respondContact","block","unblock","report","reviewReport","suspend","unsuspend"]);
class CommunityError extends Error{constructor(code,status=400){super(code);this.code=code;this.status=status;}}
const fail=(code,status)=>{throw new CommunityError(code,status);};
const enabled=e=>e.VERCEL_ENV==="preview"&&e.TF_COMMUNITY_ENABLED==="1"&&e.TF_RESULT_RECEIPTS_ENABLED==="1"&&e.TF_TRAINING_ENABLED==="1"&&!!e.DATABASE_URL;
function rights(group,{pm=false,suspended=false}={}){
 const min=GROUPS.groups.find(g=>g.id===group)?.min??0;
 return {support:true,teamChat:!suspended&&min>=10,eventInvites:min>=15,pm:!suspended&&pm&&min>=18};
}
function participantId(value){
 if(typeof value==="string"&&/^TF-\d{6}$/.test(value))value=Number(value.slice(3));
 if(!Number.isInteger(value)||value<1||value>999999)fail("invalid_request");
 return value;
}
const uuid=v=>{if(typeof v!=="string"||!UUID.test(v))fail("invalid_request");return v;};
function cleanText(value,max=1000,{peer=false}={}){
 if(typeof value!=="string")fail("invalid_request");
 const s=value.trim();
 if(!s||s.length>max||/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u202a-\u202e\u2066-\u2069]/u.test(s))fail("invalid_request");
 // No links, phone/email/handle exchange in member chat. This is a conservative
 // pilot filter, not an assurance that coded personal contacts cannot be shared.
 if(peer&&(/https?:|www\.|[\w.+-]+@[\w.-]+\.[a-z]{2,}|(?:\+?\d[\s().-]*){7,}|\b(?:discord|telegram|whatsapp|snapchat|instagram|tiktok)\b/i.test(s)))fail("contact_details");
 return s;
}
function validate(body){
 if(!body||typeof body!=="object"||Array.isArray(body)||JSON.stringify(body).length>6000||!ACTIONS.has(body.action))fail("invalid_request");
 try{accessHash(body.recoveryToken);}catch{fail("profile_required",403);}
 return body;
}
const fmt=id=>"TF-"+String(id).padStart(6,"0");
const FORMATS=Object.freeze({"x1+1":2,x2:2,x3:3,x5:5});
function teamFormat(b){
 const format=b.format??("x"+b.size);
 if(!Object.hasOwn(FORMATS,format)||(b.size!=null&&b.size!==FORMATS[format]))fail("invalid_request");
 return {format,size:FORMATS[format]};
}
function clubLabel(name){
 const label=name.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toUpperCase().trim().replace(/ +/g," ");
 if(!/^[A-Z0-9][A-Z0-9 -]{1,19}$/.test(label))fail("invalid_request");
 return label;
}
async function execute(db,b,env){
 validate(b);
 const q=(sql,args=[])=>db.query(sql,args),one=async(sql,args=[])=> (await q(sql,args)).rows[0]??null;
 // Small isolated pilot: serialize community mutations (including capacity,
 // duplicate membership, block/contact/leave/reply races). Never lock result rows.
 // Production requires contention/load review before enabling.
 await q("SELECT pg_advisory_xact_lock(827341,20261207)");
 const hash=accessHash(b.recoveryToken),linked=isSession(b.recoveryToken);
 if(linked&&!connectEnabled(env))fail("profile_required",403);
 const actor=await one(`SELECT p.id,p.age_group,p.gender,p.created_at,COALESCE(f.pm_opt_in,false) AS opted,
  EXISTS(SELECT 1 FROM tf_community.suspensions s WHERE s.participant_id=p.id) AS suspended
  FROM public.tf_participants p LEFT JOIN tf_community.preferences f ON f.participant_id=p.id
  WHERE ${linked?"p.id=tf_runtime_scope.tf_profile_access_id($1)":"p.recovery_hash=$1"} FOR SHARE OF p`,[hash]);
 if(!actor)fail("profile_required",403);
 const id=actor.id,admin=!linked&&/^\d{1,6}$/.test(env.TF_COMMUNITY_ADMIN_ID||"")&&Number(env.TF_COMMUNITY_ADMIN_ID)===id;
 const perms=rights(actor.age_group,{pm:env.TF_COMMUNITY_PM_ENABLED==="1",suspended:actor.suspended});
 const needAdmin=()=>{if(!admin)fail("forbidden",403);};
 const deny=()=>fail("forbidden",403);
 const target=async value=>{
  const n=participantId(value);if(n===id&&!admin)deny();
  const t=await one(`SELECT p.id,p.age_group,p.gender,COALESCE(f.pm_opt_in,false) AS opted,
   EXISTS(SELECT 1 FROM tf_community.suspensions s WHERE s.participant_id=p.id) AS suspended
   FROM public.tf_participants p LEFT JOIN tf_community.preferences f ON f.participant_id=p.id WHERE p.id=$1 FOR SHARE OF p`,[n]);
  if(!t)fail("not_available",404);return t;
 };
 const blockPair=async n=>!!await one("SELECT 1 FROM tf_community.blocks WHERE (blocker=$1 AND blocked=$2) OR (blocker=$2 AND blocked=$1)",[id,n]);
 const team=async key=>{
  const t=await one(`SELECT id,name,size,format,club_id AS "clubId",state FROM tf_community.teams WHERE id=$1`,[uuid(key)]);
  if(!t)fail("not_available",404);return t;
 };
 const club=async key=>{
  const c=await one("SELECT id,code,name,label,city,country,state FROM tf_community.clubs WHERE id=$1",[uuid(key)]);
  if(!c||c.state!=="active")fail("not_available",404);return c;
 };
 const clubMember=async (key,n=id)=>one("SELECT state FROM tf_community.club_members WHERE club_id=$1 AND participant_id=$2",[key,n]);
 const member=async (key,n=id)=>one("SELECT state FROM tf_community.members WHERE team_id=$1 AND participant_id=$2",[key,n]);
 const peer=async value=>{
  if(!perms.pm||!actor.opted)deny();
  const t=await target(value);
  if(!rights(t.age_group,{pm:true,suspended:t.suspended}).pm||!t.opted||await blockPair(t.id))fail("not_available",404);
  return t.id;
 };
 const contact=async n=>one("SELECT state,requested_by FROM tf_community.contacts WHERE low_id=LEAST($1::int,$2::int) AND high_id=GREATEST($1::int,$2::int)",[id,n]);
 const archive=async t=>{
  await q("UPDATE tf_community.teams SET state='archived',archived_at=now() WHERE id=$1 AND state<>'archived'",[t.id]);
  await q("UPDATE tf_community.members SET state='former' WHERE team_id=$1 AND state IN ('invited','accepted')",[t.id]);
 };
 // Every message read/mark/report must pass the same viewer filter.
 // Admin can moderate team channels and open reports, but cannot browse private PMs.
 const filters=`(
  (m.kind='broadcast' AND m.created_at >= $5::timestamptz) OR
  (m.kind='support' AND ($2::boolean OR m.recipient=$1)) OR
  (m.kind='event' AND ($2::boolean OR (m.recipient=$1 AND $4::boolean))) OR
  (m.kind='team' AND ($2::boolean OR ($3::boolean AND EXISTS(
    SELECT 1 FROM tf_community.members mm JOIN tf_community.teams tt ON tt.id=mm.team_id
    WHERE mm.team_id=m.team_id AND mm.participant_id=$1 AND mm.state='accepted' AND tt.state='active')))) OR
  (m.kind='pm' AND $6::boolean AND (m.sender=$1 OR m.recipient=$1)
    AND EXISTS(SELECT 1 FROM tf_community.contacts c WHERE c.low_id=LEAST(m.sender,m.recipient) AND c.high_id=GREATEST(m.sender,m.recipient) AND c.state='accepted')
    AND EXISTS(SELECT 1 FROM public.tf_participants p JOIN tf_community.preferences f ON f.participant_id=p.id AND f.pm_opt_in WHERE p.id=CASE WHEN m.sender=$1 THEN m.recipient ELSE m.sender END AND p.age_group IN ('18+','22+','60+')
      AND NOT EXISTS(SELECT 1 FROM tf_community.suspensions s WHERE s.participant_id=p.id)))
 ) AND (($2::boolean AND m.kind='team') OR m.kind NOT IN ('team','pm') OR NOT EXISTS(
  SELECT 1 FROM tf_community.blocks bl WHERE (bl.blocker=$1 AND bl.blocked=CASE WHEN m.sender=$1 THEN m.recipient ELSE m.sender END)
  OR (bl.blocked=$1 AND bl.blocker=CASE WHEN m.sender=$1 THEN m.recipient ELSE m.sender END)))`;
 const args=[id,admin,perms.teamChat,perms.eventInvites,actor.created_at,perms.pm&&actor.opted];
 const visible=async key=>one("SELECT m.id,m.sender,m.kind FROM tf_community.messages m WHERE "+filters+" AND m.id=$7",[...args,uuid(key)]);
 const message=async(kind,recipient,teamId,body)=>{
  const n=await one("SELECT count(*)::int AS n FROM tf_community.messages WHERE sender=$1 AND created_at>now()-interval '1 minute'",[id]);
  if(n.n>=12)fail("rate_limit",429);
  await q("INSERT INTO tf_community.messages(kind,sender,recipient,team_id,body) VALUES($1,$2,$3,$4,$5)",[kind,id,recipient,teamId,body]);
 };
 if(b.action==="createClub"){
  needAdmin();const name=cleanText(b.name,40),label=clubLabel(b.label||name);
  const city=b.city?cleanText(b.city,40):"",country=b.country??"";
  if(typeof country!=="string"||(country&&!/^[A-Z]{2}$/.test(country)))fail("invalid_request");
  await q("INSERT INTO tf_community.clubs(name,label,city,country) VALUES($1,$2,$3,$4)",[name,label,city,country]);
 }else if(b.action==="inviteClub"){
  needAdmin();const c=await club(b.clubId),p=await target(b.participantId);
  const old=await clubMember(c.id,p.id);if(old&&["accepted","invited"].includes(old.state))fail("already_invited",409);
  await q("INSERT INTO tf_community.club_members(club_id,participant_id,state) VALUES($1,$2,'invited') ON CONFLICT(club_id,participant_id) DO UPDATE SET state='invited'",[c.id,p.id]);
 }else if(b.action==="respondClub"){
  const c=await club(b.clubId);
  if((await clubMember(c.id))?.state!=="invited"||typeof b.accept!=="boolean")deny();
  await q("UPDATE tf_community.club_members SET state=$3 WHERE club_id=$1 AND participant_id=$2",[c.id,id,b.accept?"accepted":"declined"]);
 }else if(b.action==="leaveClub"){
  const c=await club(b.clubId);if((await clubMember(c.id))?.state!=="accepted")deny();
  // Existing team lineups remain historical; do not silently rewrite them.
  await q("UPDATE tf_community.club_members SET state='former' WHERE club_id=$1 AND participant_id=$2",[c.id,id]);
 }else if(b.action==="createTeam"){
  needAdmin();const {format,size}=teamFormat(b);
  const name=cleanText(b.name,40).replace(/\s+/g," ");if(name.length<2)fail("invalid_request");
  const clubId=b.clubId?(await club(b.clubId)).id:null;
  if(await one("SELECT 1 FROM tf_community.teams WHERE lower(name)=lower($1) AND format=$2 AND club_id IS NOT DISTINCT FROM $3::uuid AND state<>'archived'",[name,format,clubId]))fail("team_exists",409);
  await q("INSERT INTO tf_community.teams(name,size,format,club_id) VALUES($1,$2,$3,$4)",[name,size,format,clubId]);
 }else if(b.action==="inviteTeam"){
  needAdmin();const t=await team(b.teamId),p=await target(b.participantId);
  if(t.state!=="draft")deny();
  if(t.clubId&&(await clubMember(t.clubId,p.id))?.state!=="accepted")fail("club_membership_required",409);
  if(t.format==="x1+1"&&!["male","female"].includes(p.gender))fail("mixed_category_required",409);
  const n=await one("SELECT count(*)::int AS n FROM tf_community.members WHERE team_id=$1 AND state IN ('invited','accepted')",[t.id]);
  if(n.n>=t.size)fail("team_full",409);
  if(await one("SELECT 1 FROM tf_community.members WHERE participant_id=$1 AND format=$2 AND state='accepted'",[p.id,t.format]))fail("already_member",409);
  const old=await member(t.id,p.id);if(old&&old.state!=="declined")fail("already_invited",409);
  await q("INSERT INTO tf_community.members(team_id,size,format,participant_id,state) VALUES($1,$2,$3,$4,'invited') ON CONFLICT(team_id,participant_id) DO UPDATE SET state='invited',category=NULL",[t.id,t.size,t.format,p.id]);
 }else if(b.action==="respondTeam"){
  const t=await team(b.teamId);if(t.state!=="draft"||(await member(t.id))?.state!=="invited"||typeof b.accept!=="boolean")deny();
  if(b.accept&&await one("SELECT 1 FROM tf_community.members WHERE participant_id=$1 AND format=$2 AND state='accepted'",[id,t.format]))fail("already_member",409);
  let category=null;
  if(b.accept){
   if(t.clubId&&(await clubMember(t.clubId))?.state!=="accepted")fail("club_membership_required",409);
   if(t.format==="x1+1"){
    category=actor.gender;if(!["male","female"].includes(category))fail("mixed_category_required",409);
    if(await one("SELECT 1 FROM tf_community.members WHERE team_id=$1 AND state='accepted' AND category=$2",[t.id,category]))fail("mixed_category_conflict",409);
   }
  }
  await q("UPDATE tf_community.members SET state=$3,category=$4 WHERE team_id=$1 AND participant_id=$2",[t.id,id,b.accept?"accepted":"declined",category]);
  const n=await one("SELECT count(*)::int AS n FROM tf_community.members WHERE team_id=$1 AND state='accepted'",[t.id]);
  if(n.n===t.size)await q("UPDATE tf_community.teams SET state='active' WHERE id=$1",[t.id]);
 }else if(b.action==="leaveTeam"||b.action==="archiveTeam"){
  const t=await team(b.teamId);
  if(b.action==="archiveTeam")needAdmin();else if((await member(t.id))?.state!=="accepted")deny();
  await archive(t);
 }else if(b.action==="send"){
  if(!["support","broadcast","event","team","pm"].includes(b.kind))fail("invalid_request");
  const k=b.kind,body=cleanText(b.text,1000,{peer:k==="pm"||k==="team"});
  if(k==="broadcast"){needAdmin();await message(k,null,null,body);}
  else if(k==="support"){
   const recipient=admin?(await target(b.participantId)).id:id;await message(k,recipient,null,body);
  }else if(k==="event"){
   needAdmin();const p=await target(b.participantId);if(!rights(p.age_group).eventInvites)deny();await message(k,p.id,null,body);
  }else if(k==="team"){
   const t=await team(b.teamId);
   if(t.state!=="active"||(!admin&&(!perms.teamChat||(await member(t.id))?.state!=="accepted")))deny();
   await message(k,null,t.id,body);
  }else {
   const n=await peer(b.participantId);
   if((await contact(n))?.state!=="accepted")deny();await message(k,n,null,body);
  }
 }else if(b.action==="pmOptIn"){
  if(typeof b.enabled!=="boolean"||(b.enabled&&!perms.pm))deny();
  await q("INSERT INTO tf_community.preferences(participant_id,pm_opt_in) VALUES($1,$2) ON CONFLICT(participant_id) DO UPDATE SET pm_opt_in=EXCLUDED.pm_opt_in",[id,b.enabled]);
  if(!b.enabled)await q("UPDATE tf_community.contacts SET state='declined' WHERE (low_id=$1 OR high_id=$1) AND state<>'declined'",[id]);
 }else if(b.action==="requestContact"||b.action==="respondContact"){
  const n=await peer(b.participantId),old=await contact(n);
  if(b.action==="requestContact"){
   if(old)fail("not_available",409); // declined contact cannot be repeatedly spammed
   const c=await one("SELECT count(*)::int AS n FROM tf_community.contacts WHERE requested_by=$1 AND created_at>now()-interval '1 day'",[id]);if(c.n>=10)fail("rate_limit",429);
   await q("INSERT INTO tf_community.contacts(low_id,high_id,requested_by,state) VALUES(LEAST($1::int,$2::int),GREATEST($1::int,$2::int),$1,'pending')",[id,n]);
  }else{
   if(old?.state!=="pending"||old.requested_by===id||typeof b.accept!=="boolean")deny();
   await q("UPDATE tf_community.contacts SET state=$3 WHERE low_id=LEAST($1::int,$2::int) AND high_id=GREATEST($1::int,$2::int)",[id,n,b.accept?"accepted":"declined"]);
  }
 }else if(b.action==="block"||b.action==="unblock"){
  const n=(await target(b.participantId)).id;if(n===id)deny();
  if(b.action==="block"){
   await q("INSERT INTO tf_community.blocks(blocker,blocked) VALUES($1,$2) ON CONFLICT DO NOTHING",[id,n]);
   await q("UPDATE tf_community.contacts SET state='declined' WHERE low_id=LEAST($1::int,$2::int) AND high_id=GREATEST($1::int,$2::int)",[id,n]);
  }else await q("DELETE FROM tf_community.blocks WHERE blocker=$1 AND blocked=$2",[id,n]);
 }else if(b.action==="read"){
  if(!Array.isArray(b.messageIds)||b.messageIds.length>100)fail("invalid_request");
  // Validate ALL IDs before mutation; no way to mark another user's message read.
  for(const key of new Set(b.messageIds)){if(!await visible(key))deny();await q("INSERT INTO tf_community.reads(message_id,participant_id) VALUES($1,$2) ON CONFLICT DO NOTHING",[key,id]);}
 }else if(b.action==="report"){
  const m=await visible(b.messageId);
  if(!m||m.sender===id||!["abuse","spam","unsafe","other"].includes(b.reason))deny();
  await q("INSERT INTO tf_community.reports(message_id,reporter,reason) VALUES($1,$2,$3) ON CONFLICT DO NOTHING",[m.id,id,b.reason]);
 }else if(b.action==="reviewReport"){
  needAdmin();await q("UPDATE tf_community.reports SET state='reviewed' WHERE id=$1",[uuid(b.reportId)]);
 }else if(b.action==="suspend"||b.action==="unsuspend"){
  needAdmin();const n=(await target(b.participantId)).id;if(n===id)deny();
  if(b.action==="suspend")await q("INSERT INTO tf_community.suspensions(participant_id) VALUES($1) ON CONFLICT DO NOTHING",[n]);
  else await q("DELETE FROM tf_community.suspensions WHERE participant_id=$1",[n]);
 }
 const messages=(await q(`SELECT m.id,m.kind,m.sender,m.recipient,m.team_id AS "teamId",m.body AS text,m.created_at AS "createdAt",
   CASE WHEN m.sender=$1 THEN 'self' WHEN m.kind IN ('broadcast','event') OR (m.kind='support' AND m.sender<>m.recipient) THEN 'admin' ELSE p.name END AS "senderName",
   (r.message_id IS NOT NULL OR m.sender=$1) AS read
  FROM tf_community.messages m JOIN public.tf_participants p ON p.id=m.sender
  LEFT JOIN tf_community.reads r ON r.message_id=m.id AND r.participant_id=$1
  WHERE ${filters} ORDER BY m.created_at DESC,m.id DESC LIMIT 100`,args)).rows;
 const unseen=await one(`SELECT count(*)::int AS n FROM tf_community.messages m WHERE ${filters} AND m.sender<>$1 AND NOT EXISTS(SELECT 1 FROM tf_community.reads r WHERE r.message_id=m.id AND r.participant_id=$1)`,args);
 const teams=(await q(`SELECT t.id,t.name,t.size,t.format,t.club_id AS "clubId",t.state,me.state AS "myState",
   (SELECT count(*)::int FROM tf_community.members a WHERE a.team_id=t.id AND a.state='accepted') AS accepted,
   (SELECT count(*)::int FROM tf_community.members a WHERE a.team_id=t.id AND a.state='invited') AS invited
   FROM tf_community.teams t LEFT JOIN tf_community.members me ON me.team_id=t.id AND me.participant_id=$1
   WHERE $2::boolean OR me.state IN ('invited','accepted','former') ORDER BY t.created_at DESC LIMIT 100`,[id,admin])).rows;
 for(const t of teams){
  t.members=admin||(t.myState==="accepted"&&t.state==="active")?(await q(`SELECT m.participant_id AS id,p.name,m.state FROM tf_community.members m JOIN public.tf_participants p ON p.id=m.participant_id WHERE m.team_id=$1 AND ($2::boolean OR m.state='accepted') ORDER BY m.participant_id`,[t.id,admin])).rows:[];
 }
 const clubs=(await q(`SELECT c.id,c.code,c.name,c.label,c.city,c.country,c.state,me.state AS "myState",
   (SELECT count(*)::int FROM tf_community.club_members cm WHERE cm.club_id=c.id AND cm.state='accepted') AS accepted
   FROM tf_community.clubs c LEFT JOIN tf_community.club_members me ON me.club_id=c.id AND me.participant_id=$1
   WHERE $2::boolean OR me.state IN ('invited','accepted','former') ORDER BY c.created_at DESC LIMIT 100`,[id,admin])).rows;
 for(const c of clubs)c.members=admin||c.myState==="accepted"?(await q(`SELECT cm.participant_id AS id,p.name,cm.state
   FROM tf_community.club_members cm JOIN public.tf_participants p ON p.id=cm.participant_id
   WHERE cm.club_id=$1 AND ($2::boolean OR cm.state='accepted') ORDER BY cm.participant_id LIMIT 120`,[c.id,admin])).rows:[];
 const current=await one("SELECT COALESCE((SELECT pm_opt_in FROM tf_community.preferences WHERE participant_id=$1),false) AS opted",[id]);
 const contacts=perms.pm&&current.opted?(await q(`SELECT CASE WHEN c.low_id=$1 THEN c.high_id ELSE c.low_id END AS id,c.state,c.requested_by AS "requestedBy",p.name
  FROM tf_community.contacts c JOIN public.tf_participants p ON p.id=CASE WHEN c.low_id=$1 THEN c.high_id ELSE c.low_id END
  JOIN tf_community.preferences f ON f.participant_id=p.id AND f.pm_opt_in
  WHERE (c.low_id=$1 OR c.high_id=$1) AND c.state IN ('pending','accepted') AND p.age_group IN ('18+','22+','60+')
  AND NOT EXISTS(SELECT 1 FROM tf_community.suspensions s WHERE s.participant_id=p.id)
  AND NOT EXISTS(SELECT 1 FROM tf_community.blocks bl WHERE (bl.blocker=$1 AND bl.blocked=p.id) OR (bl.blocked=$1 AND bl.blocker=p.id)) LIMIT 100`,[id])).rows:[];
 const blocks=(await q("SELECT blocked AS id FROM tf_community.blocks WHERE blocker=$1 ORDER BY blocked LIMIT 100",[id])).rows;
 const reports=admin?(await q(`SELECT r.id,r.reason,r.state,r.reporter,m.sender,m.kind,m.body AS text,m.created_at AS "createdAt" FROM tf_community.reports r JOIN tf_community.messages m ON m.id=r.message_id WHERE r.state='open' ORDER BY r.created_at DESC LIMIT 100`)).rows:[];
 return {id:fmt(id),admin,rights:perms,pmOptIn:current.opted,unread:unseen.n,messages,teams,clubs,contacts,blocks,reports};
}
module.exports={enabled,rights,participantId,cleanText,validate,execute,teamFormat,clubLabel,CommunityError};
