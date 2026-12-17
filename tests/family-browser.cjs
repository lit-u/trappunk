"use strict";
const http=require("node:http"),fs=require("node:fs"),path=require("node:path"),assert=require("node:assert/strict");const {chromium}=require("playwright");
const root=path.resolve(__dirname,".."),types={".html":"text/html",".js":"application/javascript",".css":"text/css",".webp":"image/webp",".png":"image/png",".svg":"image/svg+xml",".json":"application/json"};
const server=http.createServer((req,res)=>{const file=path.resolve(root,"."+new URL(req.url,"http://localhost").pathname);if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404);return res.end();}res.setHeader("Content-Type",types[path.extname(file)]||"application/octet-stream");res.end(fs.readFileSync(file));});
(async()=>{await new Promise(r=>server.listen(0,"127.0.0.1",r));const url="http://127.0.0.1:"+server.address().port,browser=await chromium.launch({headless:true,args:["--no-sandbox"]});try{
 for(const width of [320,390,1440])for(const lang of ["lt","en"]){
  const page=await browser.newPage({viewport:{width,height:900}}),errors=[],requests=[];page.on("pageerror",e=>errors.push(e.message));page.on("request",r=>{if(r.url().includes("/api/family")||r.url().includes("/api/suns"))requests.push(r.url());});
  await page.goto(url+"/result.html?demo=1&family=1&lang="+lang);await page.locator("#family-choose").waitFor({state:"visible"});
  await page.locator("#save").click();await page.waitForFunction(()=>document.getElementById("family-choose-status").textContent.length>0);
  assert.equal(await page.locator("#saved").isVisible(),false);
  await page.locator("#family-options [data-member=demo-robot]").click();await page.locator("#save").click();await page.locator("#saved").waitFor({state:"visible"});
  assert.match(await page.locator("#owner").textContent(),/Robotas/);
  await page.goto(url+"/result.html?demo=1&profile=1&family=1&lang="+lang);await page.locator("#tab-profile").click();
  await page.locator("#family-panel").waitFor({state:"visible"});await page.locator("#family-add").click();await page.locator("#family-alias").fill("QA Rocket");await page.locator("#family-age").selectOption("15+");await page.locator("#family-avatar").selectOption("rocket");await page.locator("#family-consent").check();await page.locator("#family-editor-save").click();await page.locator(".family-card").filter({hasText:"QA Rocket"}).waitFor();
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),"page horizontal overflow");assert.deepEqual(requests,[]);assert.deepEqual(errors,[]);await page.close();console.log("PASS",width,lang);
 }
}finally{await browser.close();server.close();}})().catch(e=>{console.error(e);server.close();process.exitCode=1;});
