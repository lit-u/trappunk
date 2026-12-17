"use strict";
const {projectQrCharts}=require("./qr-charts-preview.cjs");
const FORMATS=Object.freeze({"x1+1":2,x2:2,x3:3,x5:5});
const adult=r=>["18+","22+","60+"].includes(r.age_group)&&(r.age==null||(Number.isInteger(r.age)&&r.age>=18));
const id=v=>typeof v==="string"&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(v);
const name=v=>typeof v==="string"&&v.trim().length>=2&&v.length<=40&&!/[\u0000-\u001f\u007f]/.test(v);
const accepted=m=>m.state==="accepted"&&m.charts_public===true;
const allowed=p=>p&&p.is_public===true&&p.charts_public===true&&adult(p)&&p.suspended===false&&/^[a-z0-9][a-z0-9_-]{2,23}$/.test(p.handle||"");
const goodClub=c=>c&&id(c.id)&&c.state==="active"&&c.charts_public===true&&name(c.name);
const goodTeam=t=>t&&id(t.id)&&t.state==="active"&&t.charts_public===true&&name(t.name)&&Object.hasOwn(FORMATS,t.format)&&FORMATS[t.format]===t.size;
function ranked(items){
 const sorted=items.sort((a,b)=>b.score-a.score||(a.name||a.handle).localeCompare(b.name||b.handle));
 let rank=0;return sorted.slice(0,100).map((r,i)=>{if(!i||r.score!==sorted[i-1].score)rank=i+1;return {...r,rank};});
}
function mapUnique(items,key){
 const result=new Map();for(const r of items){const k=key(r);if(result.has(k))throw Error("charts_roster_conflict");result.set(k,r);}return result;
}
// All input is from a single consistent DB snapshot, never browser-supplied scores or rosters.
// Only exact H/C standalone signed ledger rows; individual calculation is shared unchanged.
function projectCommunityCharts(data,input){
 const {h,c,ranking,scope,clubId,format}=input||{};
 if(![1,2,3].includes(h)||![1,2].includes(c)||!["current","records"].includes(ranking)||!["clubs","teams"].includes(scope)||scope==="clubs"&&!id(clubId)||scope==="teams"&&!Object.hasOwn(FORMATS,format))throw Error("charts_input");
 if(!data||!["players","rows","clubs","clubMembers","teams","members"].every(k=>Array.isArray(data[k])&&data[k].length<=100000))throw Error("charts_capacity");
 const people=mapUnique(data.players,p=>p.participant_id),clubs=mapUnique(data.clubs,x=>x.id);
 const teams=mapUnique(data.teams,t=>t.id),cm=mapUnique(data.clubMembers,m=>m.club_id+":"+m.participant_id);
 const teamMembers=mapUnique(data.members,m=>m.team_id+":"+m.participant_id);
 const history=new Map(),handles=new Set();
 for(const p of people.values())if(allowed(p)){if(handles.has(p.handle))throw Error("charts_roster_conflict");handles.add(p.handle);}
 for(const r of data.rows){
  const p=people.get(r.participant_id);
  if(!allowed(p)||r.h!==h||r.c!==c||r.school_id!==null)continue;
  const list=history.get(r.participant_id)||[];
  list.push({...r,handle:p.handle,country_public:p.country_public,country_code:p.country_code,is_public:true,charts_public:true,age_group:p.age_group,age:p.age});
  history.set(r.participant_id,list);
 }
 const score=new Map();
 for(const [key,rows] of history){const r=projectQrCharts(rows,ranking)[0];if(r){const {rank,...s}=r;score.set(key,s);}}
 if(scope==="clubs"){
  const club=clubs.get(clubId);if(!goodClub(club))return {source:"verified_qr",official:false,scope,h,c,ranking,club:null,results:[]};
  const items=[];
  for(const m of cm.values())if(m.club_id===clubId&&accepted(m)&&score.has(m.participant_id))items.push(score.get(m.participant_id));
  return {source:"verified_qr",official:false,scope,h,c,ranking,club:{id:club.id,name:club.name},results:ranked(items)};
 }
 const items=[];
 // Reject ambiguous accepted membership in same format even when one team's projection is incomplete.
 const formatMembership=new Map();
 for(const m of teamMembers.values()){
  const t=teams.get(m.team_id);if(!t||t.state!=="active"||t.format!==format||m.state!=="accepted")continue;
  const p=m.participant_id;formatMembership.set(p,(formatMembership.get(p)||0)+1);
 }
 const byTeam=new Map();for(const m of teamMembers.values()){const a=byTeam.get(m.team_id)||[];a.push(m);byTeam.set(m.team_id,a);}
 for(const t of teams.values()){
  if(!goodTeam(t)||t.format!==format)continue;
  const club=t.club_id==null?null:clubs.get(t.club_id);
  if(t.club_id!=null&&!goodClub(club))continue;
  const roster=(byTeam.get(t.id)||[]).filter(m=>m.state==="accepted");
  if(roster.length!==t.size||roster.some(m=>!accepted(m)||formatMembership.get(m.participant_id)!==1||!score.has(m.participant_id)||club&&!accepted(cm.get(club.id+":"+m.participant_id)||{})))continue;
  if(format==="x1+1"&&(new Set(roster.map(m=>m.category)).size!==2||roster.some(m=>!["male","female"].includes(m.category)||people.get(m.participant_id)?.gender!==m.category)))continue;
  const s=roster.map(m=>score.get(m.participant_id));
  const totals=s.reduce((a,r)=>({score:a.score+r.score,first:a.first+r.first,second:a.second+r.second,miss:a.miss+r.miss}),{score:0,first:0,second:0,miss:0});
  items.push({id:t.id,name:t.name,club:club?{id:club.id,name:club.name}:null,format,size:t.size,target:t.size*200,...totals});
 }
 return {source:"verified_qr",official:false,scope,h,c,ranking,format,results:ranked(items)};
}
module.exports={FORMATS,projectCommunityCharts};
