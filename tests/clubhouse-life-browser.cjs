"use strict";
const http=require("node:http"),fs=require("node:fs"),path=require("node:path"),assert=require("node:assert/strict");const {chromium}=require("playwright");
const root=path.resolve(__dirname,".."),types={".html":"text/html",".js":"application/javascript",".css":"text/css",".webp":"image/webp"};
const server=http.createServer((req,res)=>{const file=path.resolve(root,"."+new URL(req.url,"http://localhost").pathname);if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404);return res.end();}res.setHeader("Content-Type",types[path.extname(file)]||"application/octet-stream");res.end(fs.readFileSync(file));});
(async()=>{await new Promise(r=>server.listen(0,"127.0.0.1",r));const url="http://127.0.0.1:"+server.address().port,browser=await chromium.launch({headless:true,args:["--no-sandbox"]});try{
 for(const width of [320,390,1440])for(const lang of ["lt","en"]){
  const page=await browser.newPage({viewport:{width,height:900}}),errors=[],requests=[];page.on("pageerror",e=>errors.push(e.message));page.on("request",r=>{if(r.url().includes("/api/"))requests.push(r.url());});
  await page.addInitScript(()=>{for(const k of ["getItem","setItem","removeItem","clear"])Storage.prototype[k]=()=>{throw Error("Demo storage access");};});
  await page.goto(url+"/clubhouse-preview.html?demo=1&lang="+lang);await page.locator(".life-nav [data-tab=chat]").click();
  await page.getByText("Šiandien 24/25!",{exact:true}).waitFor();await page.locator(".life-form textarea").fill("QA FUNNY");await page.locator(".life-form button[type=submit]").click();await page.getByText("QA FUNNY",{exact:true}).waitFor();
  await page.locator(".life-nav [data-tab=events]").click();await page.getByText("FUNNY šeimos taurė",{exact:true}).waitFor();await page.getByRole("button",{name:lang==="lt"?"Dalyvausiu":"Going",exact:true}).click();
  await page.waitForFunction(()=>document.querySelector(".life-event button[aria-pressed=true]")!==null);
  await page.locator(".life-nav [data-tab=honors]").click();await page.getByText("🎯 25/25 · H3C2",{exact:true}).waitFor();
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),"page horizontal overflow");assert.deepEqual(requests,[]);assert.deepEqual(errors,[]);await page.close();console.log("PASS",width,lang);
 }
}finally{await browser.close();server.close();}})().catch(e=>{console.error(e);server.close();process.exitCode=1;});
