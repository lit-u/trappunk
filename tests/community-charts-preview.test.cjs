"use strict";
const {test}=require("node:test"),assert=require("node:assert/strict");
const {projectCommunityCharts:project,FORMATS}=require("../lib/community-charts-preview.cjs");
const uid=i=>"00000000-0000-4000-8000-"+String(i).padStart(12,"0");
const C=uid(1),T=uid(2);
const req=(scope="teams",format="x2",ranking="current")=>({scope,format,clubId:C,h:1,c:2,ranking});
function fixture(format="x2"){
 const size=FORMATS[format],players=Array.from({length:size},(_,i)=>({participant_id:i+1,handle:"qa-"+(i+1),is_public:true,charts_public:true,age_group:"22+",age:30,gender:i%2?"female":"male",suspended:false,country_public:false,country_code:"LT"}));
 return {players,clubs:[{id:C,name:"QA CLUB",state:"active",charts_public:true}],teams:[{id:T,club_id:C,name:"QA TEAM",format,size,state:"active",charts_public:true}],clubMembers:players.map(p=>({club_id:C,participant_id:p.participant_id,state:"accepted",charts_public:true})),members:players.map(p=>({team_id:T,participant_id:p.participant_id,state:"accepted",charts_public:true,category:format==="x1+1"?p.gender:null})),rows:players.flatMap(p=>Array.from({length:9},(_,i)=>({participant_id:p.participant_id,h:1,c:2,school_id:null,ended_utc:String(1000+i),score:23-i,first_hits:21-i,second_hits:2})))};
}
test("every supported format uses exactly eight series for every accepted member",()=>{
 for(const [format,size] of Object.entries(FORMATS)){
  const d=fixture(format),curr=project(d,req("teams",format)).results[0],best=project(d,req("teams",format,"records")).results[0];
  assert.equal(curr.score,148*size);assert.equal(best.score,156*size);assert.equal(curr.target,200*size);assert.equal(curr.first+curr.second+curr.miss,curr.target);
  assert.equal(curr.format,format);assert.equal(curr.rank,1);
  assert.equal(Object.hasOwn(curr,"members"),false);
  assert.equal(JSON.stringify(curr).includes("participant_id"),false);
 }
});
test("club standings are individual, not a sum rewarding bigger clubs",()=>{
 const d=fixture();let r=project(d,req("clubs"));assert.equal(r.official,false);assert.equal(r.results.length,2);assert.equal(r.results[0].score,148);assert.equal(r.results[0].rank,1);assert.equal(r.results[1].rank,1);assert.equal(r.results[0].country,null);
 d.clubMembers[0].charts_public=false;r=project(d,req("clubs"));assert.deepEqual(r.results.map(x=>x.handle),["qa-2"]);
 d.clubs[0].charts_public=false;r=project(d,req("clubs"));assert.equal(r.club,null);assert.deepEqual(r.results,[]);
});
test("full roster and separate consent fail closed with no partial scores or membership disclosure",()=>{
 const cases=[
 d=>d.members[0].charts_public=false,d=>d.members[0].state="invited",d=>d.clubMembers[0].state="former",d=>d.clubMembers[0].charts_public=false,
 d=>d.players[0].is_public=false,d=>d.players[0].charts_public=false,d=>d.players[0].age_group="15+",d=>d.players[0].age=17,d=>d.players[0].suspended=true,
 d=>d.clubs[0].state="archived",d=>d.clubs[0].charts_public=false,d=>d.teams[0].state="draft",d=>d.teams[0].charts_public=false,
 d=>d.rows=d.rows.filter(r=>r.participant_id!==1||Number(r.ended_utc)<1007),
 d=>d.rows.filter(r=>r.participant_id===1).forEach(r=>r.school_id="school"),
 d=>d.rows.filter(r=>r.participant_id===1).forEach(r=>r.c=1),
 d=>d.rows[0].score=99,d=>d.rows[1].ended_utc=d.rows[0].ended_utc
 ];
 for(const change of cases){const d=fixture();change(d);assert.deepEqual(project(d,req()).results,[]);}
});
test("mixed format distinct from x2 and verifies declared categories",()=>{
 const d=fixture("x1+1");assert.equal(project(d,req()).results.length,0);assert.equal(project(d,req("teams","x1+1")).results.length,1);
 d.players[1].gender="male";assert.deepEqual(project(d,req("teams","x1+1")).results,[]);
 d.players[1].gender="female";d.members[1].category="male";assert.deepEqual(project(d,req("teams","x1+1")).results,[]);
});
test("same-format roster ambiguity and duplicate row keys cannot inflate scores",()=>{
 const d=fixture();d.teams.push({...d.teams[0],id:uid(3)});d.members.push({...d.members[0],team_id:uid(3)});assert.deepEqual(project(d,req()).results,[]);
 d.members.push({...d.members[0]});assert.throws(()=>project(d,req()),/charts_roster_conflict/);
});
test("not capped to individual top 100 before qualifying roster members",()=>{
 const d=fixture();
 for(let i=3;i<104;i++){d.players.push({...d.players[0],participant_id:i,handle:"extra-"+i});d.rows.push(...Array.from({length:8},(_,j)=>({...d.rows[0],participant_id:i,ended_utc:String(2000+j),score:25,first_hits:25,second_hits:0})));}
 assert.equal(project(d,req()).results[0].score,296);
});
test("independent team allowed, other club and unsupported input fail closed",()=>{
 const d=fixture();d.teams[0].club_id=null;d.clubMembers=[];assert.equal(project(d,req()).results[0].club,null);
 assert.deepEqual(project(d,{...req("clubs"),clubId:uid(5)}).results,[]);assert.throws(()=>project(d,req("teams","x4")),/charts_input/);
});
