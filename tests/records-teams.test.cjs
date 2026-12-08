"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs");
const R=require("../assets/records-model.js"),T=require("../assets/records-teams.js");
const worldContext=R.route("/records",new URLSearchParams("scope=teams")),cfg=T.config(worldContext),world=R.contextRows(worldContext);
const filter=(teamSize=2,props={})=>({...R.defaults(),teamSize,...props});
const pool=R.route("/events/palanga-pool-demo",new URLSearchParams("entry=teams")),poolConfig=T.config(pool),poolRows=R.contextRows(pool);
const fixture=(id,members,props={})=>({id,name:"DEMO TEAM "+id,country:"LT",city:"Palanga",scope:"world",event:null,size:members.length,members,publicRoster:true,...props});
const scores=(playerId,scores,hc="H1C1",scope="world",event=null)=>scores.map((score,i)=>({id:`${scope}-${event}-${hc}-${playerId}-${i}`,playerId,nick:"DEMO "+playerId,scope,event,source:"qr",hc,score,first:score,second:0,miss:25-score,date:"2026-12-01",playedAt:`2026-12-01T08:${String(i*2).padStart(2,"0")}:00Z`}));
test("TEAMS route reuses world source; event teams only on administrator-configured event page",()=>{
  assert.deepEqual(R.SCOPES,["world","teams","events","schools","competitions"]);
  assert.ok(world.every(r=>r.scope==="world"&&r.event===null&&r.source==="qr"));
  assert.deepEqual(cfg,{scope:"world",event:null,series:8,world:true});
  assert.deepEqual(poolConfig,{scope:"events",event:"palanga-pool-demo",series:1,world:false});
  assert.equal(T.config(R.route("/events/compete-demo",new URLSearchParams("entry=teams"))),null);
  assert.equal(T.config(R.route("/events/missing",new URLSearchParams("entry=teams"))),null);
  assert.equal(T.config(R.route("/records",new URLSearchParams("scope=events&entry=teams"))),null);
  assert.ok(T.config(R.route("/events/school-cup-demo",new URLSearchParams())));
});
test("locked rosters: exact size, no duplicated IDs or members in same context/size, no private roster",()=>{
  assert.ok(T.validateRegistry(T.TEAMS));assert.ok(T.TEAMS.every(t=>Object.isFrozen(t)&&Object.isFrozen(t.members)));
  assert.throws(()=>T.validateRegistry([fixture("A",["a","a"])]),/Invalid/);
  assert.throws(()=>T.validateRegistry([fixture("A",["a","b"]),fixture("B",["a","c"])]),/two teams/);
  assert.throws(()=>T.validateRegistry([fixture("A",["a","b"],{publicRoster:false})]),/Invalid/);
  assert.throws(()=>T.validateRegistry([fixture("A",["a","b"],{size:5})]),/Invalid/);
  assert.throws(()=>T.validateRegistry([fixture("A",["a","b"]),fixture("A",["c","d"])]),/Invalid/);
  assert.throws(()=>T.validateRegistry([fixture("A",["a","b"],{scope:"competitions",event:"compete-demo"})]),/context/);
  assert.ok(T.validateRegistry([fixture("A",["a","b"]),fixture("B",["a","b","c"]),fixture("C",["a","b"],{scope:"events",event:"palanga-pool-demo"})]));
});
test("Team x2/Team x3/Team x5 sum exactly the member world records and show each member; no partial rank",()=>{
  const individual=R.aggregate(world);
  for(const size of T.SIZES){const groups=T.aggregate(world,cfg,filter(size));assert.equal(groups.length,6);assert.ok(groups[0].results.some(t=>t.rank!==null));
    for(const g of groups){assert.equal(g.targetCount,size*200);assert.equal(g.memberTargetCount,200);const reference=individual.find(p=>p.hc===g.hc);
      for(const team of g.results){assert.equal(team.members.length,size);assert.equal(team.ready,team.members.filter(m=>m.record!==null).length);
        for(const m of team.members){if(m.record){assert.equal(m.record.series.length,8);assert.equal(m.best,reference.results.find(r=>r.nick===m.nick).best);}}
        if(team.ready<size){assert.equal(team.rank,null);assert.equal(team.best,null);assert.equal(team.record,null);}else{assert.equal(team.best,team.members.reduce((n,m)=>n+m.best,0));assert.equal(team.record.first+team.record.second+team.record.miss,g.targetCount);assert.equal(team.record.first+team.record.second,team.best);}}
    }
  }
});
test("historical record persists after weaker later series and improves only after higher blocks; ties and duplicate QR",()=>{
  const teams=[fixture("A",["a","b"]),fixture("B",["c","d"])],base=[...scores("a",Array(8).fill(20)),...scores("b",Array(8).fill(21)),...scores("c",Array(8).fill(21)),...scores("d",Array(8).fill(20))],f=filter(2,{mode:"MASTER"});
  let g=T.aggregate(base,cfg,f,teams)[0];assert.deepEqual(g.results.map(r=>[r.rank,r.best]),[[1,328],[1,328]]);
  const lower=[...base,...scores("a",[...Array(8).fill(20),5,7]).slice(8)];g=T.aggregate([...lower,lower[0]],cfg,f,teams)[0];assert.deepEqual(g.results.map(r=>r.best),[328,328]);
  const higher=[...base,...scores("a",[...Array(8).fill(20),25,25]).slice(8)];g=T.aggregate(higher,cfg,f,teams)[0];assert.equal(g.results[0].best,338);assert.deepEqual(g.results.map(r=>r.rank),[1,2]);
});
test("filters apply to entire teams; exact H/C, city and country never trim members or infer demographic attributes",()=>{
  const f=filter(2,{mode:"MASTER",country:"IT",city:"IT|Roma",gender:"male",ageGroup:"2+"});const groups=T.aggregate(world,cfg,f);
  assert.equal(groups.length,1);assert.equal(groups[0].results.length,1);const team=groups[0].results[0];assert.equal(team.name,"DEMO EUROPE");assert.equal(team.best,304);assert.equal(team.members.length,2);
  assert.ok(team.members.every(m=>!Object.hasOwn(m,"gender")&&!Object.hasOwn(m,"ageGroup")&&!Object.hasOwn(m,"city")));assert.deepEqual(T.options(cfg,f).cities,["IT|Roma"]);
  const fan=T.aggregate(world,cfg,filter(2,{mode:"FAN",clay:"C2"}));assert.deepEqual(fan.map(g=>g.hc),["H2C2"]);
  const missing=T.aggregate([...scores("a",Array(8).fill(25)),...scores("b",Array(8).fill(25),"H1C2")],cfg,filter(2,{mode:"MASTER"}),[fixture("A",["a","b"])])[0].results[0];assert.equal(missing.best,null);assert.equal(missing.rank,null);
});
test("event rule is fixed one first chronological series per member, world or another event does not qualify",()=>{
  for(const size of T.SIZES){const groups=T.aggregate([...world,...poolRows],poolConfig,filter(size));assert.ok(groups.every(g=>g.targetCount===size*25&&g.event===pool.event.slug));assert.ok(groups.some(g=>g.results.some(t=>t.rank!==null)));
    for(const g of groups)for(const t of g.results)for(const m of t.members)if(m.record)assert.equal(m.record.series.length,1);}
  const event=pool.event.slug,teams=[fixture("A",["a","b"],{scope:"events",event})];const a=scores("a",[5,25],"H1C1","events",event),b=scores("b",[10,25],"H1C1","events",event);
  const g=T.aggregate([...world,...a,...b].reverse(),poolConfig,filter(2,{mode:"MASTER"}),teams)[0];assert.equal(g.results[0].best,15);assert.equal(g.results[0].record.miss,35);
  const miss=T.aggregate([...a,...scores("b",[25],"H1C1","schools","school-cup-demo"),...scores("b",Array(8).fill(25))],poolConfig,filter(2,{mode:"MASTER"}),teams)[0];assert.equal(miss.results[0].rank,null);
});
test("private/absent member name stays hidden, no score or rank from invalid or unqualified series",()=>{
  const roster=[fixture("A",["demo-2","demo-11"])];const result=T.aggregate(world,cfg,filter(2,{mode:"MASTER"}),roster)[0].results[0];assert.equal(result.best,null);assert.equal(result.members[1].nick,null);assert.equal(result.members[1].best,null);
  const records=[...scores("a",Array(8).fill(25)),...scores("b",Array(7).fill(25)),{...scores("b",Array(8).fill(25))[7],miss:5}];assert.equal(T.aggregate(records,cfg,filter(2,{mode:"MASTER"}),[fixture("A",["a","b"])])[0].results[0].rank,null);
});
test("team UI is static demo with shared filters and no create/manage or database actions",()=>{
  const html=fs.readFileSync("records.html","utf8");assert.match(html,/records-teams\.js/);assert.match(html,/id="entry-switch"/);assert.match(html,/id="team-size-buttons"/);assert.match(html,/connect-src 'none'/);assert.doesNotMatch(html,/id="(?:create-team|edit-team|join-team)"/);
});
