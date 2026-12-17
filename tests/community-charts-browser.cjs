"use strict";
const http=require("node:http"),fs=require("node:fs"),path=require("node:path"),assert=require("node:assert/strict");
const {chromium}=require("playwright");
const root=path.resolve(__dirname,".."),token="ab".repeat(32),C="00000000-0000-4000-8000-000000000001",T="00000000-0000-4000-8000-000000000002";
const types={".html":"text/html",".js":"application/javascript",".css":"text/css",".webp":"image/webp"};
const server=http.createServer((req,res)=>{const p=new URL(req.url,"http://localhost").pathname,file=path.resolve(root,"."+p);if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404);return res.end();}res.setHeader("Content-Type",types[path.extname(file)]||"application/octet-stream");res.end(fs.readFileSync(file));});
(async()=>{
 await new Promise(r=>server.listen(0,"127.0.0.1",r));const origin="http://127.0.0.1:"+server.address().port,browser=await chromium.launch({headless:true,args:["--no-sandbox"]});
 try{for(const width of [320,390,1440])for(const lang of ["lt","en"]){
  const page=await browser.newPage({viewport:{width,height:900}});let club=false,team=false,enabled=true,requests=[],errors=[];page.on("pageerror",e=>errors.push(e.message));await page.addInitScript(t=>localStorage.setItem("trapfan-participant-recovery-v1",t),token);
  await page.route("**/api/community-charts",async r=>{const req=r.request();if(req.method()==="GET")return r.fulfill({json:{enabled}});const b=req.postDataJSON();requests.push(b.action);assert.equal(b.recoveryToken,token);
   if(b.action==="list")return r.fulfill({json:{eligible:true,clubs:[{id:C,name:"QA CLUB"}],myClubs:[{id:C,name:"QA CLUB",enabled:club,available:true}],myTeams:[{id:T,name:"QA TEAM",format:"x2",enabled:team,available:club}]}});
   if(b.action==="consent"){if(b.scope==="clubs"){assert.equal(b.id,C);club=b.enabled;if(!club)team=false;}else{assert.equal(b.id,T);assert.ok(club);team=b.enabled;}return r.fulfill({json:{enabled:b.enabled}});}
   if(b.action==="ranking"){assert.equal(b.h,1);assert.equal(b.c,2);const best=b.ranking==="records";return r.fulfill({json:{source:"verified_qr",official:false,scope:b.scope,results:b.scope==="clubs"?(club?[{rank:1,handle:"qa-one",country:null,score:best?156:148,first:best?140:132,second:16,miss:best?44:52,series:9}]:[]):b.format==="x2"&&team?[{rank:1,name:"QA TEAM",score:best?316:308,target:400,first:best?284:276,second:32,miss:best?84:92,club:{id:C,name:"QA CLUB"}}]:[]}});}
   throw Error("unexpected request");
  });
  await page.goto(origin+"/community-charts-preview.html?scope=clubs&lang="+lang);await page.locator("#consent-panel").waitFor({state:"visible"});
  const controls=page.locator("#consents button");
  assert.equal(await controls.nth(1).isDisabled(),true);
  await controls.nth(0).click();await page.waitForFunction(()=>document.querySelector("#results").textContent.includes("148/200"));
  await page.locator("#teams-tab").click();await page.locator("#consent-panel").waitFor({state:"visible"});await controls.nth(1).click();await page.waitForFunction(()=>document.querySelector("#results").textContent.includes("308/400"));
  await page.getByRole("button",{name:"RECORDS",exact:true}).click();await page.waitForFunction(()=>document.querySelector("#results").textContent.includes("316/400"));
  await page.getByRole("button",{name:"x1+1",exact:true}).click();await page.waitForFunction(()=>document.querySelector("#status").textContent.includes("No qualified")||document.querySelector("#status").textContent.includes("Dar nėra"));
  await page.getByRole("button",{name:"x2",exact:true}).click();await page.waitForFunction(()=>document.querySelector("#results").textContent.includes("316/400"));
  await controls.nth(0).click();await page.waitForFunction(()=>document.querySelector("#results").children.length===0&&(document.querySelector("#status").textContent.includes("No qualified")||document.querySelector("#status").textContent.includes("Dar nėra")));
  assert.equal(club,false);assert.equal(team,false);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),"page horizontal overflow");
  const count=requests.length;enabled=false;await page.reload();await page.waitForFunction(()=>document.querySelector("#status").textContent.includes("neįjungtas")||document.querySelector("#status").textContent.includes("not enabled"));
  assert.equal(requests.length,count);assert.equal(await page.locator("#consent-panel").isVisible(),false);assert.deepEqual(errors,[]);await page.close();console.log("PASS",width,lang);
 }}finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);server.close();process.exitCode=1;});
