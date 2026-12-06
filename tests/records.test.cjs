"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs");
const R=require("../assets/records-model.js"),A=require("../assets/profile-age-groups.js");
const world=R.contextRows(R.route("/records",new URLSearchParams()));
test("age groups are optional, exact non-overlapping boundaries, adult pilot group gate",()=>{
  assert.deepEqual(A.groups.map(x=>x.id),["2+","5+","10+","15+","18+","22+","60+"]);
  for(const [age,group] of [[1,null],[2,"2+"],[4,"2+"],[5,"5+"],[9,"5+"],[10,"10+"],[14,"10+"],[15,"15+"],[17,"15+"],[18,"18+"],[21,"18+"],[22,"22+"],[59,"22+"],[60,"60+"],[120,"60+"],[121,null],[null,null]])assert.equal(A.fromAge(age),group);
  assert.equal(A.valid("33"),false);assert.equal(A.adult("15+"),false);assert.equal(A.adult("18+"),true);assert.equal(A.adult("60+"),true);
});
test("world contains only separate verified synthetic QR context, privacy projection",()=>{
  assert.ok(world.length>0);assert.ok(world.every(r=>r.scope==="world"&&r.event===null&&r.source==="qr"&&r.id!=="demo-unverified"&&r.nick!=="DEMO PRIVATE"&&!Object.hasOwn(r,"age")));
  const mira=world.find(r=>r.nick==="DEMO MIRA");assert.equal(mira.country,"LV");assert.equal(mira.city,null);assert.equal(mira.gender,null);assert.equal(mira.ageGroup,null);
  assert.equal(R.project({verified:true,synthetic:false,player:{publicProfile:true}}),null);
  for(const event of R.EVENTS){
    const c=R.route("/events/"+event.slug,new URLSearchParams()),rows=R.contextRows(c);
    assert.ok(rows.length>0);assert.ok(rows.every(r=>r.event===event.slug&&r.scope===event.scope));assert.ok(rows.every(r=>!world.some(w=>w.id===r.id)));
  }
  assert.deepEqual(R.contextRows(R.route("/events/missing",new URLSearchParams())),[]);
});
test("category, location and demographic filters combine; unset demographics excluded",()=>{
  const candidate=world.find(r=>r.country==="LT"&&r.city==="Palanga"&&r.gender==="female"&&r.ageGroup==="22+"&&r.date.startsWith("2026"));
  assert.ok(candidate);
  const f={...R.defaults(),mode:candidate.mode,country:candidate.country,city:R.cityValue(candidate),gender:candidate.gender,ageGroup:candidate.ageGroup};
  const selected=R.filterRows(world,f);
  assert.ok(selected.some(r=>r.id===candidate.id));assert.ok(selected.every(r=>r.mode===f.mode&&r.country===f.country&&R.cityValue(r)===f.city&&r.gender===f.gender&&r.ageGroup===f.ageGroup));
  assert.ok(R.options(world,f).cities.every(x=>x.startsWith("LT|")));
  assert.ok(R.filterRows(world,{...R.defaults(),gender:"female"}).every(r=>r.gender==="female"));
});
test("distinction by H/C and event, same participant across programs, exact ties and average, total outcomes",()=>{
  const base={...world[0],playerId:"a",nick:"A",score:20,first:18,second:2,miss:5,hc:"H1C1",mode:"MASTER",program:1};
  const rows=[base,{...base,score:10,first:10,second:0,miss:15},{...base,playerId:"b",nick:"B"},{...base,playerId:"c",nick:"C",score:19,first:19,second:0,miss:6},{...base,program:2},{...base,hc:"H1C2",mode:"PRO"},{...base,event:"some-event",scope:"events"}];
  const groups=R.aggregate(rows);assert.equal(groups.length,3);
  const g=groups.find(g=>g.hc==="H1C1"&&!g.event);assert.deepEqual(g.results.map(r=>[r.nick,r.rank,r.best,r.series,r.avg]),[["A",1,20,3,50/3],["B",1,20,1,20],["C",3,19,1,19]]);
  assert.deepEqual(g.results.map(r=>r.nick),["A","B","C"]); // A has lower AVG but shares BEST rank with B
  const n=R.totals(world);assert.equal(n.first+n.second+n.miss,n.targets);assert.equal(n.targets,25*n.series);
});
test("clay controls only FAN and FUNNY; correct mapping and separate ranks",()=>{
  assert.deepEqual(R.MODES,{MASTER:["H1C1"],PRO:["H1C2"],FAN:["H2C1","H2C2"],FUNNY:["H3C1","H3C2"]});
  for(const mode of ["all","MASTER","PRO"]){
    const f={...R.defaults(),mode,clay:"C1"};
    assert.deepEqual(R.options(world,f).clays,[]);
    const rows=R.filterRows(world,f);
    assert.deepEqual(rows,R.filterRows(world,{...f,clay:"all"}));
  }
  for(const mode of ["FAN","FUNNY"]){
    const f={...R.defaults(),mode};
    assert.deepEqual(R.options(world,f).clays,["C1","C2"]);
    const both=R.filterRows(world,f);
    const small=R.filterRows(world,{...f,clay:"C1"}),large=R.filterRows(world,{...f,clay:"C2"});
    assert.ok(small.length&&large.length);assert.equal(small.length+large.length,both.length);
    assert.ok(small.every(r=>r.mode===mode&&r.hc.endsWith("C1")));
    assert.ok(large.every(r=>r.mode===mode&&r.hc.endsWith("C2")));
    assert.equal(R.aggregate(both).length,2);
  }
  const dated=R.filterRows(world,{...R.defaults(),year:"2026",metric:"avg"});
  assert.ok(dated.some(r=>r.date.startsWith("2025"))&&dated.some(r=>r.date.startsWith("2026")));
  for(const g of R.aggregate(dated))assert.ok(g.results.every((r,i)=>i===0||g.results[i-1].best>=r.best));
});
test("static routes and CSP, no exact age input in profile",()=>{
  const html=fs.readFileSync("records.html","utf8");assert.match(html,/DEMO/);assert.match(html,/records-page\.js/);assert.doesNotMatch(html,/id="(?:summary|program|hc|year|metric)"/);for(const key of ["program","hc","year","metric"])assert.ok(!Object.hasOwn(R.defaults(),key));
  const cfg=JSON.parse(fs.readFileSync("vercel.json","utf8"));
  for(const path of ["/records","/events/:slug"]){assert.equal(cfg.rewrites.find(r=>r.source===path).destination,"/records.html");assert.ok(cfg.headers.find(r=>r.source===path).headers.some(h=>h.key==="Content-Security-Policy"&&h.value.includes("connect-src 'none'")));}
  const profile=fs.readFileSync("result.html","utf8");assert.match(profile,/id="card-age-group"/);assert.doesNotMatch(profile,/id="card-age"/);
});
