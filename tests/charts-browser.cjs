"use strict";
const http=require("node:http"),fs=require("node:fs"),path=require("node:path"),assert=require("node:assert/strict");
const {chromium}=require("playwright");
const root=path.resolve(__dirname,"..");
const types={".html":"text/html; charset=utf-8",".js":"application/javascript; charset=utf-8",".css":"text/css; charset=utf-8",".webp":"image/webp"};
const server=http.createServer((req,res)=>{const u=new URL(req.url,"http://127.0.0.1"),p=u.pathname;
 const file=path.resolve(root,"."+(p==="/records"||p.startsWith("/events/")?"/records.html":p));
 if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404);res.end();return;}
 res.setHeader("content-type",types[path.extname(file)]||"application/octet-stream");res.end(fs.readFileSync(file));
});
(async()=>{await new Promise(r=>server.listen(0,"127.0.0.1",r));const origin="http://127.0.0.1:"+server.address().port;
 const browser=await chromium.launch({headless:true,args:["--no-sandbox"]});
 try{for(const width of [320,390,1440])for(const lang of ["lt","en"]){
  const c=await browser.newContext({viewport:{width,height:900}}),p=await c.newPage(),errors=[],network=[];
  p.setDefaultTimeout(10000);p.on("pageerror",e=>errors.push(e.message));p.on("request",r=>{if(["fetch","xhr"].includes(r.resourceType()))network.push(r.url())});
  await p.route("**/*",route=>route.request().url().startsWith(origin+"/")?route.continue():route.abort());
  await p.goto(origin+"/records?lang="+lang);await p.locator("#scopes a").first().waitFor({state:"visible"});
  assert.deepEqual(await p.locator("#scopes a").allTextContents(),["CHARTS","TEAMS","EVENTS","CLUBS","COMPETE · WORLD RECORDS"]);
  await p.locator("#scopes a").filter({hasText:"CLUBS"}).click();await p.locator("#event-list a").first().waitFor({state:"visible"});
  assert.equal(await p.locator("#page-title").innerText(),"CLUBS");
  await p.locator("#private-link").click();await p.locator("#snapshot-file").waitFor({state:"visible"});
  assert.equal(await p.locator("#scopes").isVisible(),false);assert.equal(await p.locator("#results table").count(),0);
  const snapshot={format:"trapfan-private-qr-snapshot-v1",nick:"Local QA",series:[25,25,25,25,25,25,25,25,10,10].map((score,i)=>({h:1,c:2,program:1,first:score,second:0,score,ended:1797490000+i*60}))};
  const upload=async data=>p.locator("#snapshot-file").setInputFiles({name:"local-qa.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify(data))});
  await upload(snapshot);await p.locator("#results .best").filter({hasText:"200/200"}).waitFor({state:"visible"});
  assert.equal(await p.locator("#results tbody tr").count(),1);assert.equal(await p.locator("#results tbody tr td").first().textContent(),"—");
  await p.locator("#ranking-switch button").filter({hasText:"CURRENT"}).click();await p.locator("#results .best").filter({hasText:"170/200"}).waitFor({state:"visible"});
  await p.locator("#view-switch button").nth(1).click();await p.locator("#results progress").first().waitFor({state:"visible"});
  await p.locator("#view-switch button").nth(2).click();assert.equal(await p.locator("#results .hit-bars progress").count(),3);
  assert.ok(!(await p.locator("#results").innerText()).includes("DEMO"));
  const dims=await p.evaluate(()=>({w:innerWidth,s:document.documentElement.scrollWidth}));assert.ok(dims.s<=dims.w+1,"horizontal overflow "+JSON.stringify(dims));
  await upload({...snapshot,series:[{...snapshot.series[0],score:1}]});await p.locator("#results .empty").waitFor({state:"visible"});
  await p.evaluate(snapshot=>sessionStorage.setItem("trapfan.private.charts.once.v1",JSON.stringify({expires:Date.now()+60000,snapshot})),snapshot);
  await p.goto(origin+"/records?private=1&from=profile&lang="+lang);await p.locator("#results .best").filter({hasText:"200/200"}).waitFor({state:"visible"});
  assert.equal(await p.evaluate(()=>sessionStorage.getItem("trapfan.private.charts.once.v1")),null);
  await p.reload();await p.locator("#results .empty").waitFor({state:"visible"});
  assert.deepEqual(network,[]);assert.deepEqual(errors,[]);await c.close();console.log("PASS CHARTS "+width+" "+lang+" club routing, private file, current/best, chart/hits, invalid file, no network");
 }}finally{await browser.close();server.close()}
})().catch(e=>{console.error(e);server.close();process.exitCode=1});
