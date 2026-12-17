"use strict";
const http=require("node:http"),fs=require("node:fs"),path=require("node:path"),assert=require("node:assert/strict");
const {chromium}=require("playwright");
const root=path.resolve(__dirname,".."),token="ab".repeat(32);
const types={".html":"text/html",".js":"application/javascript",".css":"text/css",".webp":"image/webp"};
const fixture='<html><body><div id="charts-consent-panel" hidden><label><input id="charts-consent" type="checkbox" disabled><span id="charts-consent-title"></span></label><p id="charts-consent-note"></p><p id="charts-consent-status"></p><a id="charts-open"></a></div><script src="/assets/qr-charts-profile.js"></script></body></html>';
const server=http.createServer((req,res)=>{const p=new URL(req.url,"http://localhost").pathname;if(p==="/fixture"){res.setHeader("Content-Type","text/html");return res.end(fixture);}const file=path.resolve(root,"."+p);if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404);return res.end();}res.setHeader("Content-Type",types[path.extname(file)]||"application/octet-stream");res.end(fs.readFileSync(file));});
(async()=>{
 await new Promise(r=>server.listen(0,"127.0.0.1",r));const origin="http://127.0.0.1:"+server.address().port,browser=await chromium.launch({headless:true,args:["--no-sandbox"]});
 try{for(const width of [320,390,1440])for(const lang of ["lt","en"]){
  const page=await browser.newPage({viewport:{width,height:900}});let consent=false,enabled=true,requests=[],errors=[];page.on("pageerror",e=>errors.push(e.message));
  await page.route("**/api/qr-charts",async r=>{const req=r.request();if(req.method()==="GET")return r.fulfill({json:{enabled}});const b=req.postDataJSON();requests.push(b.action);assert.equal(b.recoveryToken,token);
   if(b.action==="status")return r.fulfill({json:{enabled:consent,eligible:true}});
   if(b.action==="consent"){consent=b.enabled;return r.fulfill({json:{enabled:consent}});}
   if(b.action==="ranking"){assert.equal(b.h,1);assert.equal(b.c,2);return r.fulfill({json:{source:"verified_qr",official:false,results:consent?[{rank:1,handle:"qa-one",country:null,score:b.ranking==="current"?152:160,first:b.ranking==="current"?136:144,second:16,miss:b.ranking==="current"?48:40,series:9}]:[]}});}
   throw Error("unexpected request");
  });
  await page.goto(origin+"/fixture");await page.evaluate(({token,lang})=>{localStorage.setItem("trapfan-participant-recovery-v1",token);window.TrapQrChartsProfile.sync({profile:{settings:{isPublic:true}},credential:token,publicView:false,demo:false,lang});},{token,lang});
  await page.locator("#charts-consent-panel").waitFor({state:"visible"});await page.locator("#charts-consent").check();await page.waitForFunction(()=>document.querySelector("#charts-consent-status").textContent.length>0);
  assert.equal(consent,true);assert.equal(await page.locator("#charts-consent").isChecked(),true);
  await page.locator("#charts-open").click();await page.waitForFunction(()=>document.querySelector("#results").textContent.includes("152/200"));
  await page.getByRole("button",{name:"RECORDS",exact:true}).click();await page.waitForFunction(()=>document.querySelector("#results").textContent.includes("160/200"));
  assert.equal(await page.locator("#results a").getAttribute("href"),"/@qa-one?lang="+lang);
  await page.goto(origin+"/fixture");await page.evaluate(({token,lang})=>window.TrapQrChartsProfile.sync({profile:{},credential:token,publicView:false,demo:false,lang}),{token,lang});await page.locator("#charts-consent-panel").waitFor({state:"visible"});assert.equal(await page.locator("#charts-consent").isChecked(),true);await page.locator("#charts-consent").uncheck();await page.waitForFunction(()=>!document.querySelector("#charts-consent").disabled);assert.equal(consent,false);
  const before=requests.length;await page.evaluate(({token,lang})=>window.TrapQrChartsProfile.sync({profile:{},credential:token,publicView:true,demo:false,lang}),{token,lang});assert.equal(await page.locator("#charts-consent-panel").isVisible(),false);assert.equal(requests.length,before);
  enabled=false;await page.goto(origin+"/charts-preview.html?lang="+lang);await page.waitForFunction(()=>document.querySelector("#status").textContent.includes("neįjungtas")||document.querySelector("#status").textContent.includes("not enabled"));assert.equal(await page.locator("#results tr").count(),0);assert.equal(requests.length,before);
  assert.deepEqual(errors,[]);await page.close();console.log("PASS",width,lang);
 }}finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);server.close();process.exitCode=1;});
