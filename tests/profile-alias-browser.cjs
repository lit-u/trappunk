"use strict";
const {chromium}=require("playwright"),fs=require("node:fs"),path=require("node:path"),assert=require("node:assert/strict");
const token="a".repeat(64),origin="https://trapfan.com",old="https://www.trapfan.com",key="trapfan-participant-recovery-v1";
const profile={id:"TF-100010",name:"QA ALIAS",restrictedPilot:true,clubMemberPilot:true,publicProfileEnabled:false,card:{city:"",ageGroup:"22+",gunSerial:null,gender:null,country:null,countryPublic:false},settings:{handle:"qa-alias",isPublic:false,skin:"play",avatar:"silhouette"},handleChangesRemaining:3,best:[],history:[]};
(async()=>{const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||"/usr/bin/chromium",headless:true,args:["--no-sandbox"]});try{
 for(const legacy of [true,false]){
 const ctx=await browser.newContext(),errors=[],requests=[];await ctx.addInitScript(({legacy,key,token})=>{if(legacy&&location.hostname==="www.trapfan.com")localStorage.setItem(key,token);},{legacy,key,token});
 await ctx.route(/^https:\/\/(?:www\.)?trapfan\.com\//,async route=>{const req=route.request(),u=new URL(req.url()),p=u.pathname;
 if(p.startsWith("/api/")){const b=req.method()==="POST"?req.postDataJSON():null;if(b?.action==="profile"){requests.push([u.origin,b.recoveryToken]);return route.fulfill({status:b.recoveryToken===token?200:403,json:b.recoveryToken===token?{profile}:{error:"pilot_invite"}});}return route.fulfill({json:{enabled:false}});}
 const f=path.join(__dirname,"..",p==="/me"||p.startsWith("/@")?"result.html":p);if(!fs.existsSync(f)||!fs.statSync(f).isFile())return route.fulfill({status:404,body:""});return route.fulfill({path:f});});
 const page=await ctx.newPage();page.on("pageerror",e=>errors.push(e.message));await page.goto(origin+"/me?lang=en");await page.waitForURL(u=>u.origin===origin&&u.pathname==="/me"&&!u.searchParams.has("checkedAlias")&&!u.hash);if(legacy){await page.locator("#player-id").waitFor();assert.equal(await page.evaluate(k=>localStorage.getItem(k),key),token);assert.equal(requests.length,1);assert.equal(requests[0][0],origin);await page.reload();await page.locator("#player-id").waitFor();}else{await page.locator("#desktop-restore").waitFor();assert.equal(await page.locator(".mascot").isVisible(),false);assert.equal(await page.evaluate(k=>localStorage.getItem(k),key),null);assert.equal(requests.length,0);await page.locator("#desktop-link").fill(old+"/me#recover="+token);await page.locator("#desktop-submit").click();await page.locator("#player-id").waitFor();}
 assert.deepEqual(errors,[]);await ctx.close();
 }
 console.log("PASS previous www credential migration, guest alias probe and old private link");
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exit(1);});
