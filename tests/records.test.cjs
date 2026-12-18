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
const series=(nick,scores,hc="H1C1",scope="world",event=null,baseDay="2026-12-01")=>scores.map((score,i)=>({...world[0],id:nick+"-"+hc+"-"+scope+"-"+event+"-"+i,playerId:nick,nick,score,first:score,second:0,miss:25-score,hc,mode:R.modeFor(hc),program:i%2?1:3,scope,event,date:baseDay,playedAt:baseDay+"T08:"+String(i*2).padStart(2,"0")+":00Z"}));
test("best historical block remains when later form drops; improves on higher consecutive block",()=>{
  const past=series("A",[23,21,24,20,22,25,23,24]);
  const down=series("A",[23,21,24,20,22,25,23,24,10,10]);
  assert.equal(R.aggregate(past)[0].results[0].best,182);
  const a=R.aggregate(down.reverse())[0].results[0]; // upload order must not matter
  assert.equal(a.best,182);assert.deepEqual(a.record.series.map(x=>x.score),[23,21,24,20,22,25,23,24]);
  assert.equal(a.record.first+a.record.second+a.record.miss,200);
  const up=series("A",[23,21,24,20,22,25,23,24,25,25,25,25,25,25,25,25]);
  const improved=R.aggregate(up)[0].results[0];assert.equal(improved.best,200);
  assert.equal(improved.record.series.length,8);assert.ok(improved.record.series.every(x=>x.score===25));
});
test("never cherry-pick top 8; incomplete chronology and duplicate QR cannot qualify",()=>{
  const rows=series("A",[25,25,25,25,0,25,25,25,25]);
  assert.equal(R.aggregate(rows)[0].results[0].best,175); // not 200 by cherry-picking
  const seven=series("B",[25,25,25,25,25,25,25]);const partial=R.aggregate([...seven,seven[0]])[0].results[0];
  assert.equal(partial.best,null);assert.equal(partial.rank,null);assert.equal(partial.series,7);
  const unknown=series("U",Array(8).fill(25));unknown[3].playedAt=null;
  assert.equal(R.aggregate(unknown)[0].results[0].best,null);
  const tied=series("T",Array(8).fill(25));tied[3].playedAt=tied[4].playedAt;
  assert.equal(R.aggregate(tied)[0].results[0].rank,null);
  const eight=series("Z",Array(8).fill(0));
  assert.equal(R.aggregate(eight)[0].results[0].best,0);
});
test("exact divisions, ranks and ties; 25-target event demo stays independent",()=>{
  const a=series("A",Array(8).fill(20)),b=series("B",Array(8).fill(20)),c=series("C",Array(8).fill(19)),d=series("D",Array(7).fill(25));
  const groups=R.aggregate([...a,...b,...c,...d,...series("A",Array(7).fill(25),"H1C2"),...series("A",[23,25],"H1C1","events","some-event")]);
  assert.equal(groups.length,3);
  const g=groups.find(g=>g.hc==="H1C1"&&!g.event);assert.equal(g.targetCount,200);assert.deepEqual(g.results.map(r=>[r.nick,r.rank,r.best,r.series]),[["A",1,160,8],["B",1,160,8],["C",3,152,8],["D",null,null,7]]);
  assert.equal(g.ranked,3);assert.equal(g.pending,1);
  assert.equal(groups.find(g=>g.hc==="H1C2").results[0].best,null);
  const event=groups.find(g=>g.event==="some-event");assert.equal(event.targetCount,25);assert.equal(event.results[0].best,25);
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
  for(const g of R.aggregate(dated)){const ranked=g.results.filter(r=>r.rank!==null);assert.ok(ranked.every((r,i)=>i===0||ranked[i-1].best>=r.best));assert.ok(g.results.every(r=>r.rank===null||r.record.series.length===8));}
});
test("static routes and CSP, no exact age input in profile",()=>{
  const html=fs.readFileSync("records.html","utf8");assert.match(html,/DEMO/);assert.match(html,/records-page\.js/);assert.doesNotMatch(html,/id="(?:summary|program|hc|year|metric)"/);for(const key of ["program","hc","year","metric"])assert.ok(!Object.hasOwn(R.defaults(),key));
  const cfg=JSON.parse(fs.readFileSync("vercel.json","utf8"));
  for(const path of ["/records","/events/:slug"]){assert.equal(cfg.rewrites.find(r=>r.source===path).destination,"/records.html");assert.ok(cfg.headers.find(r=>r.source===path).headers.some(h=>h.key==="Content-Security-Policy"&&h.value.includes("connect-src 'none'")));}
  const profile=fs.readFileSync("result.html","utf8");assert.match(profile,/id="card-age-group"/);assert.doesNotMatch(profile,/id="card-age"/);
});
test("playful NOTFORMAL QR label is distinct from official live COMPETE world records in both languages",()=>{
  const page=fs.readFileSync("assets/records-page.js","utf8"),html=fs.readFileSync("records.html","utf8");
  assert.equal((page.match(/world:"NOTFORMAL \:\) WORLD RECORDS"/g)||[]).length,2);
  assert.equal((page.match(/competitions:"COMPETE · WORLD RECORDS"/g)||[]).length,2);
  assert.match(page,/Neoficialus QR reitingas/);assert.match(page,/Unofficial QR rankings/);
  assert.match(page,/gyvose TF COMPETE varžybose/);assert.match(page,/live TF COMPETE competition/);
  assert.match(html,/id="page-title">CHARTS/);
  assert.equal(R.route("/records",new URLSearchParams("scope=world")).scope,"world");
  assert.equal(R.route("/records",new URLSearchParams("scope=competitions")).scope,"competitions");
});

test("latest eight vs best historical eight, private snapshot only and school legacy alias",()=>{const rows=series("A",[25,25,25,25,25,25,25,25,10,10]);assert.equal(R.aggregate(rows,"current")[0].results[0].best,170);assert.equal(R.aggregate(rows,"best")[0].results[0].best,200);assert.equal(R.route("/records",new URLSearchParams("scope=schools")).scope,"clubs");const s={format:"trapfan-private-qr-snapshot-v1",nick:"Local",series:[{h:1,c:2,program:1,first:17,second:2,score:19,ended:1797499842}]};assert.equal(R.privateRows(s)[0].score,19);assert.throws(()=>R.privateRows({...s,series:[s.series[0],s.series[0]]}));assert.throws(()=>R.privateRows({...s,series:[{...s.series[0],score:25}]}));});

test("private profile handoff is one-time, no credentials or public demo transfer",()=>{const page=fs.readFileSync("assets/records-page.js","utf8"),profile=fs.readFileSync("result.js","utf8");assert.match(page,/sessionStorage\.removeItem\(key\)/);assert.match(page,/item\.expires>Date\.now\(\)/);assert.match(profile,/if\(publicView\|\|demo\|\|profileDemo\|\|!credential/);assert.match(profile,/private=1&from=profile/);assert.match(fs.readFileSync("result.html","utf8"),/id="my-charts" hidden/);});
