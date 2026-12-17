"use strict";
const http=require("node:http"),fs=require("node:fs"),path=require("node:path"),assert=require("node:assert/strict");
const {chromium}=require("playwright");
const root=path.resolve(__dirname,".."),types={".html":"text/html",".js":"application/javascript",".css":"text/css",".webp":"image/webp"};
const server=http.createServer((req,res)=>{const file=path.resolve(root,"."+new URL(req.url,"http://localhost").pathname);if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404);return res.end();}res.setHeader("Content-Type",types[path.extname(file)]||"application/octet-stream");res.end(fs.readFileSync(file));});
(async()=>{await new Promise(r=>server.listen(0,"127.0.0.1",r));const url="http://127.0.0.1:"+server.address().port,browser=await chromium.launch({headless:true,args:["--no-sandbox"]});try{
 for(const width of [320,390,1440])for(const lang of ["lt","en"]){
  const page=await browser.newPage({viewport:{width,height:900}}),errors=[],requests=[];page.on("pageerror",e=>errors.push(e.message));page.on("request",r=>{if(r.url().includes("/api/"))requests.push(r.url());});
  await page.addInitScript(()=>{for(const k of ["getItem","setItem","removeItem","clear"])Storage.prototype[k]=()=>{throw Error("Demo storage access");};});
  await page.goto(url+"/clubhouse-preview.html?demo=1&lang="+lang);await page.locator(".club").waitFor();
  assert.equal(await page.locator("table").count(),0);assert.equal(await page.locator(".club .member").count(),4);
  await page.locator(".member button").nth(1).click();await page.locator("[name=name]").fill("QA Fox");await page.locator(".choice[aria-label=fox]").click();await page.locator("#save").click();await page.getByText("QA Fox",{exact:true}).waitFor();
  await page.locator("#new-club").click();await page.locator("[name=name]").fill("QA CLUB");await page.locator("[name=city]").fill("Palanga");await page.locator("[name=country]").fill("LT");await page.locator(".choice[aria-label=rocket]").click();await page.locator(".choice[aria-label=ocean]").click();await page.locator("#save").click();
  assert.equal(await page.locator(".club").count(),2);const club=page.locator(".club").nth(1);assert.equal(await club.locator("h2").textContent(),"QA CLUB");
  await club.getByRole("button",{name:lang==="lt"?"+ Komanda":"+ Team",exact:true}).click();await page.locator("[name=name]").fill("QA X5");await page.locator('.choice[aria-label="x5"]').click();await page.locator("#save").click();await club.getByText("QA X5",{exact:true}).waitFor();assert.equal(await club.locator(".slot").count(),5);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),"page horizontal overflow");assert.deepEqual(requests,[]);assert.deepEqual(errors,[]);await page.close();console.log("PASS",width,lang);
 }
}finally{await browser.close();server.close();}})().catch(e=>{console.error(e);server.close();process.exitCode=1;});
