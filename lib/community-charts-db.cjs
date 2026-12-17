"use strict";
const {accessHash,accessWhere,connectEnabled}=require("./profile-connect.cjs");
const {projectCommunityCharts,FORMATS}=require("./community-charts-preview.cjs");
const uuid=v=>typeof v==="string"&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(v);
const adult=p=>["18+","22+","60+"].includes(p.age_group)&&(p.age==null||(Number.isInteger(p.age)&&p.age>=18));
const eligible=p=>adult(p)&&!p.suspended&&p.is_public===true&&p.charts_public===true&&!!p.handle;
async function actor(db,token,env,write=false){
 let hash;try{hash=accessHash(token);}catch{throw Error("profile_required");}
 const {rows}=await db.query(`SELECT m.id,m.age,m.age_group,p.is_public,p.handle,p.charts_public,
 EXISTS(SELECT 1 FROM tf_community.suspensions s WHERE s.participant_id=m.id) AS suspended
 FROM public.tf_participants m LEFT JOIN public.tf_profile_preferences p ON p.participant_id=m.id
 WHERE m.${accessWhere(hash,connectEnabled(env))}${write?" FOR UPDATE OF m":""}`,[hash]);
 if(!rows[0])throw Error("profile_required");
 return rows[0];
}
async function bounded(db,sql,args=[]){const {rows}=await db.query(sql+" LIMIT 100001",args);if(rows.length>100000)throw Error("charts_capacity");return rows;}
async function loadCommunityRanking(db,input){
 const {scope,clubId,format,h,c,ranking}=input||{};
 if(![1,2,3].includes(h)||![1,2].includes(c)||!["current","records"].includes(ranking)||!["clubs","teams"].includes(scope)||scope==="clubs"&&!uuid(clubId)||scope==="teams"&&!Object.hasOwn(FORMATS,format))throw Error("charts_input");
 // Caller holds one repeatable-read transaction for all six result sets.
 const clubs=await bounded(db,"SELECT id,name,state,charts_public FROM tf_community.clubs WHERE state='active' AND charts_public");
 const teams=scope==="teams"?await bounded(db,"SELECT id,name,size,format,club_id,state,charts_public FROM tf_community.teams WHERE state='active' AND format=$1",[format]):[];
 const clubMembers=await bounded(db,"SELECT club_id,participant_id,state,charts_public FROM tf_community.club_members WHERE state='accepted' AND club_id IN (SELECT id FROM tf_community.clubs WHERE state='active' AND charts_public)");
 const members=scope==="teams"?await bounded(db,"SELECT team_id,participant_id,state,charts_public,category FROM tf_community.members WHERE state='accepted' AND team_id IN (SELECT id FROM tf_community.teams WHERE state='active' AND format=$1)",[format]):[];
 const roster=[...new Set((scope==="teams"?members:clubMembers.filter(m=>m.club_id===clubId)).map(m=>m.participant_id))];
 if(!roster.length)return projectCommunityCharts({clubs,teams,clubMembers,members,players:[],rows:[]},input);
 const players=await bounded(db,`SELECT m.id AS participant_id,m.age,m.age_group,m.gender,m.country_public,m.country_code,p.handle,p.is_public,p.charts_public,
 EXISTS(SELECT 1 FROM tf_community.suspensions s WHERE s.participant_id=m.id) AS suspended FROM public.tf_participants m JOIN public.tf_profile_preferences p ON p.participant_id=m.id
 WHERE m.id=ANY($1::int[]) AND p.is_public AND p.charts_public`,[roster]);
 const ids=players.filter(eligible).map(p=>p.participant_id);
 const rows=ids.length?await bounded(db,"SELECT participant_id,h,c,school_id,score,first_hits,second_hits,ended_utc FROM public.tf_attempt_owners WHERE h=$1 AND c=$2 AND school_id IS NULL AND participant_id=ANY($3::int[])",[h,c,ids]):[];
 return projectCommunityCharts({clubs,teams,clubMembers,members,players,rows},input);
}
async function listScopes(db,p){
 const clubs=await bounded(db,"SELECT id,name FROM tf_community.clubs WHERE state='active' AND charts_public ORDER BY name,id");
 const myClubs=await bounded(db,`SELECT c.id,c.name,m.charts_public AS enabled,c.charts_public AS available FROM tf_community.club_members m JOIN tf_community.clubs c ON c.id=m.club_id
 WHERE m.participant_id=$1 AND m.state='accepted' AND c.state='active' ORDER BY c.name,c.id`,[p.id]);
 const myTeams=await bounded(db,`SELECT t.id,t.name,t.format,m.charts_public AS enabled,t.charts_public AND (t.club_id IS NULL OR EXISTS(
 SELECT 1 FROM tf_community.clubs c JOIN tf_community.club_members cm ON cm.club_id=c.id WHERE c.id=t.club_id AND c.state='active' AND c.charts_public AND cm.participant_id=m.participant_id AND cm.state='accepted' AND cm.charts_public)) AS available
 FROM tf_community.members m JOIN tf_community.teams t ON t.id=m.team_id WHERE m.participant_id=$1 AND m.state='accepted' AND t.state='active' ORDER BY t.name,t.id`,[p.id]);
 return {eligible:eligible(p),clubs,myClubs,myTeams};
}
async function setScopeConsent(db,p,b){
 if(!["clubs","teams"].includes(b.scope)||!uuid(b.id)||typeof b.enabled!=="boolean")throw Error("charts_input");
 if(b.enabled&&!eligible(p))throw Error("charts_ineligible");
 const club=b.scope==="clubs";
 const sql=club?`UPDATE tf_community.club_members m SET charts_public=$3 FROM tf_community.clubs c
 WHERE m.club_id=c.id AND m.club_id=$1 AND m.participant_id=$2 AND m.state='accepted'
 AND (NOT $3 OR (c.state='active' AND c.charts_public)) RETURNING m.charts_public`:`UPDATE tf_community.members m SET charts_public=$3 FROM tf_community.teams t
 WHERE m.team_id=t.id AND m.team_id=$1 AND m.participant_id=$2 AND m.state='accepted'
 AND (NOT $3 OR (t.state='active' AND t.charts_public AND (t.club_id IS NULL OR EXISTS(
 SELECT 1 FROM tf_community.clubs c JOIN tf_community.club_members cm ON cm.club_id=c.id WHERE c.id=t.club_id AND c.state='active' AND c.charts_public AND cm.participant_id=m.participant_id AND cm.state='accepted' AND cm.charts_public)))) RETURNING m.charts_public`;
 const {rows}=await db.query(sql,[b.id,p.id,b.enabled]);
 if(!rows.length)throw Error("charts_ineligible");
 return {enabled:rows[0].charts_public===true};
}
module.exports={actor,adult,eligible,loadCommunityRanking,listScopes,setScopeConsent};
