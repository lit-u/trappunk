"use strict";
const test=require("node:test"), assert=require("node:assert/strict");
const {normalize,merge,publicSnapshot,authorized}=require("../lib/compete-sync.cjs");
const raw=()=>({version:1,event:"000000000000abcd",name:"TEST CUP",series:2,rows:[
 {no:1,id:"TF-000001",name:"ALPHA",scores:[25,null]},
 {no:2,id:"TF-000002",name:"BRAVO",scores:[24,null]}
]});
test("score sync, idempotent and append-only",()=>{
  const a=normalize(raw()),b=raw();b.rows[1].scores[1]=0;b.rows[0].scores[1]=24;
  assert.deepEqual(merge(a,a),a);const updated=merge(a,normalize(b));
  assert.equal(updated.rows[1].scores[1],0);
  assert.throws(()=>merge(updated,a),{status:409});
  b.rows[0].scores[0]=23;assert.throws(()=>merge(updated,normalize(b)),{status:409});
});
test("avatar consented sync, retry, explicit removal",()=>{
  const a=raw();a.rows[0].avatar={palette:1,mask:"00".repeat(1024)};
  const merged=merge(normalize(a),normalize(raw()));
  assert.equal(merged.rows[0].avatar.mask.length,2048);
  const b=raw();b.rows[0].avatar=null;
  assert.equal(merge(merged,normalize(b)).rows[0].avatar,null);
  a.rows[0].avatar.mask="ff".repeat(1024);assert.throws(()=>normalize(a));
});
test("bounds, identities, no permanent ID exposed",()=>{
  const a=raw();a.rows[0].scores[0]=26;assert.throws(()=>normalize(a));
  a.rows[0].scores[0]=25;a.rows[1].id=a.rows[0].id;assert.throws(()=>normalize(a));
  const r=publicSnapshot(normalize(raw()));assert.equal(r.rows[0].id,undefined);
  assert.equal(r.rows[0].scores[0],25);
});
test("auth fails closed",()=>{
  const secret="test".repeat(10);
  assert(authorized("Bearer "+secret,secret));assert(!authorized("Bearer nope",secret));assert(!authorized("Bearer ",undefined));
});
test("city: legacy compatibility, verified update/removal, independent of avatar and scores",()=>{
  const before=normalize(raw()),a=raw();a.rows[0].city="PALANGA";a.rows[0].age=99;a.rows[0].country="LT";
  const withCity=merge(before,normalize(a));
  assert.equal(withCity.rows[0].city,"PALANGA");
  assert.equal(publicSnapshot(withCity).rows[0].city,"PALANGA");
  assert.equal(publicSnapshot(withCity).rows[0].age,undefined);
  assert.equal(publicSnapshot(withCity).rows[0].country,undefined);
  assert.equal(merge(withCity,before).rows[0].city,"PALANGA");
  const b=raw();b.rows[0].city="  KLAIPEDA  ";assert.equal(merge(withCity,normalize(b)).rows[0].city,"KLAIPEDA");
  b.rows[0].city=null;const cleared=merge(withCity,normalize(b));assert.equal(publicSnapshot(cleared).rows[0].city,undefined);
  for(const value of ["", "   ", "A".repeat(21), "<script>", 42]){b.rows[0].city=value;assert.throws(()=>normalize(b),{status:400});}
  b.rows[0].city="ANY CITY";b.rows[0].scores[0]=24;assert.throws(()=>merge(withCity,normalize(b)),{status:409});
});

test("ownership: yes/no/unknown independent from assigned gun and serial",()=>{
  const a=raw();a.rows[0].ownGun=true;a.rows[0].gunSerial="TFG173";a.rows[1].ownGun=false;
  const before=normalize(a);const view=publicSnapshot(before);
  assert.equal(view.rows[0].ownGun,true);assert.equal(view.rows[1].ownGun,false);
  assert.equal(view.rows[0].gunSerial,undefined);assert.equal(before.rows[0].gunSerial,undefined);
  assert.deepEqual(merge(before,normalize(raw())),before);
  const b=raw();b.rows[0].ownGun=false;b.rows[1].ownGun=null;
  const next=merge(before,normalize(b));assert.equal(publicSnapshot(next).rows[0].ownGun,false);
  assert.equal(publicSnapshot(next).rows[1].ownGun,undefined);
  for(const value of ["YES","TFG173",1,0,{}]){b.rows[0].ownGun=value;assert.throws(()=>normalize(b),{status:400});}
  b.rows[0].ownGun=true;b.rows[0].scores[0]=24;assert.throws(()=>merge(before,normalize(b)),{status:409});
});

test("event preset is optional, validated and immutable once recorded",()=>{
 const a=raw(),old=normalize(a);a.preset="H2C1";const next=merge(old,normalize(a));
 assert.equal(next.preset,"H2C1");assert.equal(publicSnapshot(next).preset,"H2C1");assert.deepEqual(merge(next,old),next);
 assert.equal(publicSnapshot(old).preset,undefined);
 for(const preset of ["H0C1","FAN","H1C3",null,2]){a.preset=preset;assert.throws(()=>normalize(a),{status:400});}
 for(const preset of ["H1C1","H1C2","H2C2","H3C1","H3C2"]){a.preset=preset;assert.equal(normalize(a).preset,preset);assert.throws(()=>merge(next,normalize(a)),{status:409});}
});

// Minimal DOM harness executes the actual page script; no DB/network required.

const fs=require("node:fs"),vm=require("node:vm"),path=require("node:path");
class E {
 constructor(){this.value="";this.children=[];this.options=[{},{}];this._text="";this.style={setProperty(){}};this.events={};this.open=false;}
 set textContent(t){this._text=String(t);this.children=[]}get textContent(){return this._text+this.children.map(x=>x.textContent).join("")}
 append(...x){this.children.push(...x)}prepend(...x){this.children.unshift(...x)}replaceChildren(...c){this.children=c}
 addEventListener(k,cb){this.events[k]=cb}click(){this.events.click?.()}setAttribute(k,v){this[k]=v}
 showModal(){this.open=true}close(){this.open=false;this.events.close?.()}
 getContext(){return {createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),putImageData(){}}}
 querySelector(sel){return sel==="th.rank"?this.children[0]?.children[0]:null}getBoundingClientRect(){return {width:48}}closest(){return this}
}
function run(search){
 const els={};const get=id=>els[id]??=new E();get("lang").value=search.includes("lang=lt")?"lt":"en";
 let timers=0;const ctx={document:{getElementById:get,createElement:()=>new E(),createDocumentFragment:()=>new E(),documentElement:new E()},location:{search,hash:""},setInterval:()=>{timers++},window:{addEventListener(){}},URLSearchParams};
 vm.createContext(ctx);vm.runInContext(fs.readFileSync(path.join(__dirname,"../results.js"),"utf8"),ctx);
 const read=()=>({header:get("head").children[0].children.map(x=>x.textContent),rows:get("rows").children[0].children.map(r=>r.children.map(x=>x.textContent))});
 return {ctx,get,read,timers}
}
test("results UI: demo, category mapping, event-local stars and normal ten-series layout",()=>{
for(const lang of ["en","lt"]){
 const {ctx,get,read,timers}=run("?demo=layout&lang="+lang);
 assert.equal(timers,0);assert.equal(get("form").hidden,true);
 assert.match(get("event").textContent,/FAN$/);
 assert.deepEqual(read().header.slice(-4),[lang==="lt"?"SUMA":"TOTAL","★","F1","F2"]);
 assert.deepEqual(read().rows[0].slice(-4),["192","4★","24","25"]);
 assert.deepEqual(read().rows[1].slice(-4),["190","4★","24","23"]);
 assert.deepEqual(read().rows[2].slice(-4),["184","3★","",""]);
}
for(const [skin,category] of [["master","MASTER"],["pro","PRO"],["fan","FAN"],["funny","FUNNY"],["kids","FUNNY"]]){
 const {ctx,get,read,timers}=run("?demo=layout&skin="+skin);
 assert.equal(timers,0);assert.equal(get("skinTools").hidden,false);
 assert.equal(ctx.document.documentElement["data-skin"],skin);
 assert.ok(get("event").textContent.endsWith(" — "+category));
 assert.equal(get("eventCover").hidden,false);assert.match(get("coverImage").src,/^assets\//);
 assert.match(get("eventVenue").textContent,/PALANGA/);assert.match(get("eventDate").textContent,/2026/);
 assert.deepEqual(read().rows[0].slice(-4),["192","4★","24","25"]);
}
const {ctx,read,get,timers}=run("");
assert.equal(timers,1);
const evalJS=x=>vm.runInContext(x,ctx);
for(const [preset,cat] of [["H1C1","MASTER"],["H1C2","PRO"],["H2C1","FAN"],["H2C2","FAN"],["H3C1","FUNNY"],["H3C2","FUNNY"],["",""],["FAN",""]])assert.equal(evalJS('categoryFor('+JSON.stringify(preset)+')'),cat);
for(const [scores,expect] of [[[15],0],[[16],1],[[21,21],2],[[21,null,21],1],[[23,22,23,22],3],[[24,24,24,24],4],[Array(6).fill(24),4],[Array(8).fill(24),4],[[25,25,25,24,24,24,24,24],5],[[25,25,25,24,null,24,24,24,24],4],[[24,24,24,24,0],4]])assert.equal(evalJS('eventStars('+JSON.stringify(scores)+')'),expect);
evalJS('snapshot={name:"LIVE",series:10,rows:[{no:1,name:"TEST",scores:Array(10).fill(24)}],updatedAt:"2026-11-29"};render()');
assert.deepEqual(read().header.slice(-4),["S9","S10","TOTAL","DONE"]);
assert.equal(get("event").textContent,"LIVE");assert.equal(get("eventCover").hidden,true);assert.equal(get("eventMeta").hidden,true);
evalJS('snapshot.preset="H1C2";render()');
assert.deepEqual(read().header.slice(-5),["S9","S10","TOTAL","★","DONE"]);assert.equal(get("event").textContent,"LIVE — PRO");assert.equal(ctx.document.documentElement["data-skin"],"pro");
assert.deepEqual(read().rows[0].slice(-3),["240","4★","10/10"]);
});



test("player card from name button, two portraits, no-photo fallback, history, awards and both languages",()=>{
 for(const lang of ["en","lt"]){
  const {ctx,get,read}=run("?demo=layout&lang="+lang);
  const body=get("rows").children[0].children;
  const nameButton=body[0].children[3].children[0];
  assert.equal(nameButton.className,"player-card-link");
  nameButton.click();
  assert.equal(get("playerCard").open,true);
  assert.equal(get("cardName").textContent,"TEST ALPHA");
  assert.equal(get("cardPhoto").children[0].width,64);
  assert.match(get("cardPhotoNote").textContent,/DEMO/);
  assert.match(get("cardMeta").textContent,/PALANGA/);
  assert.match(get("cardMetrics").textContent,/192 \/ 200/);
  assert.match(get("cardMetrics").textContent,/4★/);
  assert.equal(get("cardHistory").children.length,4);
  assert.deepEqual(get("cardAwards").children.map(x=>x.textContent),["MASTER★★★","PRO★★","FAN★★★★","FUNNY★★★★★"]);
  assert.match(get("cardHistory").children[0].href,/event=master-autumn/);
  assert.match(get("cardHistory").children[0].textContent,/90 \/ 100/);
  assert.match(get("cardHistory").children[0].textContent,/3★/);
  assert.match(get("cardHistory").children[2].textContent,/195 \/ 200/);
  get("cardClose").click();assert.equal(get("playerCard").open,false);
  body[1].children[3].children[0].click();
  assert.equal(get("cardPhoto").children[0].width,64);
  assert.equal(get("cardMeta").textContent.includes("OWN TFGUN"),false);
  get("cardClose").click();
  body[2].children[3].children[0].click();
  assert.equal(get("cardPhoto").children[0].className,"card-initials");
  assert.equal(get("cardPhoto").children[0].textContent,"TL");
  assert.equal(get("cardName").textContent,"TEST LONG PLAYER NAME");
  assert.equal(read().rows[0][3],"TEST ALPHA");
 }
});
test("live card uses only public event data, no fabricated history; refresh updates same event number",()=>{
 const {ctx,get}=run("");
 const evalJS=x=>vm.runInContext(x,ctx);
 evalJS('snapshot={name:"CUP",preset:"H2C2",series:3,updatedAt:"2026-11-29",rows:[{no:2,name:"PLAYER",city:"PALANGA",ownGun:true,scores:[24,0,null],avatar:demoPortrait(3,0),id:"TF-000222",age:55,gunSerial:"777",recoveryHash:"SECRET"}]};render()');
 get("rows").children[0].children[0].children[3].children[0].click();
 assert.equal(get("playerCard").open,true);
 assert.equal(get("cardName").textContent,"PLAYER");
 assert.equal(get("cardHistory").children.length,1);
 assert.equal(get("cardHistory").children[0].href,undefined);
 assert.deepEqual(get("cardAwards").children.map(x=>x.textContent),["MASTER—","PRO—","FAN—","FUNNY—"]);
 assert.match(get("cardMetrics").textContent,/24 \/ 75/);
 assert.equal(get("cardPhoto").children[0].width,64);
 const view=["cardName","cardMeta","cardNote","cardMetrics","cardHistory","cardAwards"].map(id=>get(id).textContent).join(" ");
 for(const privateField of ["TF-000222","55","777","SECRET"])assert.ok(!view.includes(privateField));
 evalJS('snapshot.rows[0].scores[2]=25;delete snapshot.rows[0].avatar;render()');
 assert.equal(get("cardPhoto").children[0].className,"card-initials");
 assert.match(get("cardMetrics").textContent,/49 \/ 75/);
 assert.match(get("cardMetrics").textContent,/49 \/ 75/);
 evalJS('snapshot.rows=[];render()');
 assert.equal(get("playerCard").open,false);
});


test("history links open distinct actual demo leaderboards and retain participant identity",()=>{
 const {get}=run("?demo=layout&lang=lt");
 get("rows").children[0].children[0].children[3].children[0].click();
 const links=get("cardHistory").children.map(e=>e.href);
 const expected=[["MASTER AUTUMN","MASTER",4,90,2],["PRO OPEN","PRO",2,42,2],["FUN DAY","FUNNY",8,195,1],["FAN CUP","FAN",4,90,2]];
 links.forEach((href,i)=>{
  const u=new URL(href,"https://example.test/");
  assert.equal(u.pathname,"/results.html");
  const {ctx,get:archiveGet,read,timers}=run(u.search);
  const [name,cat,count,total,rank]=expected[i];
  assert.equal(timers,0);
  assert.equal(archiveGet("event").textContent,name+" · DEMO — "+cat);
  assert.equal(archiveGet("skinTools").hidden,true);
  assert.equal(archiveGet("demoBack").hidden,false);
  const row=read().rows.find(r=>r[3]==="TEST ALPHA");
  assert.equal(row[0],String(rank));assert.equal(row.slice(-3)[0],String(total));assert.equal(row.at(-1),count+"/"+count);
  assert.equal(read().header.includes("F1"),false);
  const btn=archiveGet("rows").children[0].children.find(r=>r.children[3].textContent==="TEST ALPHA").children[3].children[0];btn.click();
  assert.equal(archiveGet("cardName").textContent,"TEST ALPHA");
  assert.deepEqual(archiveGet("cardAwards").children.map(x=>x.textContent),["MASTER★★★","PRO★★","FAN★★★★","FUNNY★★★★★"]);
  assert.equal(archiveGet("cardHistory").children.some(e=>e.href.includes("event="+u.searchParams.get("event"))),false);
  assert.equal(archiveGet("cardHistory").children.some(e=>e.href.includes("skin=fan")),true);
 });
});
test("award levels are maximum per category, not sum, ignore incomplete events",()=>{
 const {ctx}=run("?demo=layout");
 const actual=vm.runInContext('JSON.stringify(bestAwards([{category:"PRO",stars:2,complete:true},{category:"PRO",stars:3,complete:true},{category:"PRO",stars:5,complete:false},{category:"FAN",stars:4,complete:true}]))',ctx);
 assert.deepEqual(JSON.parse(actual),{MASTER:0,PRO:3,FAN:4,FUNNY:0});
});
test("community link uses owner-provided group URL and no embeds",()=>{
 const html=fs.readFileSync(path.join(__dirname,"../results.html"),"utf8");
 assert.match(html,/id="communityLink"[^>]*href="https:\/\/www\.facebook\.com\/groups\/2676032672838386"[^>]*rel="noopener noreferrer"/);
 assert.doesNotMatch(html,/<iframe|connect\.facebook\.net/);
 for(const [lang,expected] of [["en","Competition photos & community"],["lt","Varžybų nuotraukos ir bendruomenė"]]){
  const {get}=run("?demo=layout&lang="+lang);
  assert.equal(get("communityPhotos").textContent,expected);
 }
 assert.doesNotMatch(html,/id="cardSeries"|id="cardFinals"/);
});

test("permanent demo star portfolio does not change with visual skin preview",()=>{
 for(const skin of ["master","pro","fan","funny","kids"]){
  const {get}=run("?demo=layout&skin="+skin);
  get("rows").children[0].children[0].children[3].children[0].click();
  assert.deepEqual(get("cardAwards").children.map(x=>x.textContent),["MASTER★★★","PRO★★","FAN★★★★","FUNNY★★★★★"]);
 }
});
