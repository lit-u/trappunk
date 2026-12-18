"use strict";
const http=require("node:http"),fs=require("node:fs"),path=require("node:path"),assert=require("node:assert/strict");
const {chromium}=require("playwright");
const root=path.resolve(__dirname,"..");
const mime={".html":"text/html; charset=utf-8",".js":"application/javascript; charset=utf-8",".css":"text/css; charset=utf-8",".webp":"image/webp",".png":"image/png",".svg":"image/svg+xml",".ico":"image/x-icon"};
const server=http.createServer((req,res)=>{
 const u=new URL(req.url,"http://127.0.0.1"),p=u.pathname;
 if(p.startsWith("/api/")){res.setHeader("content-type","application/json");res.end(JSON.stringify({enabled:false,restricted:false}));return;}
 if(p.startsWith("/_vercel/")){res.setHeader("content-type","application/javascript");res.end("");return;}
 const file=path.resolve(root,"."+ (p==="/" ? "/index.html":p==="/me"?"/result.html":p));
 if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404);res.end();return;}
 res.setHeader("content-type",mime[path.extname(file)]||"application/octet-stream");res.end(fs.readFileSync(file));
});
(async()=>{
 await new Promise(r=>server.listen(0,"127.0.0.1",r));
 const origin="http://127.0.0.1:"+server.address().port;
 const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:["--no-sandbox"]});
 try{
 for(const width of [320,390,1440])for(const lang of ["lt","en"]){
  const context=await browser.newContext({viewport:{width,height:900}}),page=await context.newPage(),errors=[];
  page.setDefaultTimeout(8000);
  page.on("pageerror",e=>errors.push(e.message));
  await page.route("**/*",route=>route.request().url().startsWith(origin+"/")?route.continue():route.abort());
  const go=async p=>{await page.goto(origin+p);await page.waitForLoadState("domcontentloaded");};
  const visible=async s=>{await page.locator(s).waitFor({state:"visible"});assert.equal(await page.locator(s).isVisible(),true,s);};
  const hidden=async s=>assert.equal(await page.locator(s).isVisible(),false,s);
  const fit=async label=>{
   const layout=await page.evaluate(()=>({width:innerWidth,scroll:document.documentElement.scrollWidth,overflow:[...document.querySelectorAll("body *")].filter(e=>{const r=e.getBoundingClientRect();return r.width>0&&r.right>innerWidth+1&&!e.closest(".tree-scroll,.path-trail,.challenge-workspace")}).slice(0,12).map(e=>({tag:e.tagName,id:e.id,cls:String(e.className).slice(0,80),right:Math.round(e.getBoundingClientRect().right)}))}));
   assert.ok(layout.scroll<=layout.width+1,label+" horizontal overflow "+width+" "+lang+" "+JSON.stringify(layout));
  };
  await go("/?lang="+lang);await visible('header a.profile-nav-link');assert.equal(new URL(await page.locator('header a.profile-nav-link').getAttribute("href"),origin).searchParams.get("lang"),lang);await fit("HOME");
  await page.locator('header .top nav a[href*="challenge.html"]').click();
  await visible("#public-forest");await hidden("#explorer");await hidden("#world-demo-banner");
  assert.equal(await page.locator("#public-world-map circle").count(),0);
  assert.ok(await page.locator("#public-world-map path").count()>0);
  await fit("public FOREST");
  await page.locator('[data-world="clubs"]').click();await visible("#world-clubs");
  assert.equal(await page.locator("#world-club-list article").count(),0);
  await visible('#world-club-list a[href="mailto:info@trapfan.com"]');await fit("CLUBS");
  await page.locator('[data-world="competitions"]').click();
  for(const name of ["live","upcoming","challenges","results","rankings","records"]){
   await page.locator('[data-competition="'+name+'"]').click();await visible("#competition-overview");await hidden("#competition-challenges");
   assert.ok((await page.locator("#competition-overview").innerText()).trim().length>0);
  }
  await fit("COMPETITIONS");
  await page.locator('[data-world="forest"]').click();await Promise.all([page.waitForURL(u=>u.searchParams.get("demo")==="1"),page.locator("#world-open-demo").click()]);
  await visible("#explorer");await visible("#world-demo-banner");await hidden("#public-forest");
  assert.ok(await page.locator("#connectionsSvg circle").count()>0);
  await page.locator("#ambassadorsTab").click();await visible("#ambassadorsView");assert.ok(await page.locator("#world-player-list article").count()>0);
  await page.locator('[data-world="clubs"]').click();assert.equal(await page.locator("#world-club-list article").count(),4);
  await page.locator("#world-club-search").fill("Palanga");assert.equal(await page.locator("#world-club-list article").count(),1);
  await page.locator('#world-club-list article button').click();await visible("#competition-challenges");
  await page.locator("#world-create").click();assert.ok((await page.locator("#world-draft-status").innerText()).trim().length>0);
  await Promise.all([page.waitForURL(u=>!u.searchParams.has("demo")),page.locator("#world-exit-demo").click()]);await visible("#public-forest");await hidden("#explorer");
  await go("/challenge.html?section=profiles&lang="+lang);await visible("#ambassadorsView");await visible("#world-demo-banner");assert.match(page.url(),/demo=1/);
  await go("/challenge.html?section=clubs&lang="+lang);await visible("#world-clubs");assert.equal(await page.locator("#world-club-list article").count(),0);
  await page.locator("#world-profile").click();assert.equal(new URL(page.url()).pathname,"/me");
  await go("/faq.html?lang="+lang);const tips=page.locator('#quick-tips [data-lang="'+lang+'"] details');assert.equal(await tips.count(),5);
  assert.equal(await tips.first().getAttribute("open"),null);await tips.first().locator("summary").click();assert.notEqual(await tips.first().getAttribute("open"),null);
  await fit("FAQ");
  assert.deepEqual(errors,[],"JS errors "+width+" "+lang);
  await context.close();console.log("PASS "+width+"px "+lang+" HOME, public TFWorld, all six competition tabs, demo, legacy links, profile route and FAQ");
 }
 }finally{await browser.close();server.close()}
})().catch(e=>{console.error(e);server.close();process.exitCode=1});
