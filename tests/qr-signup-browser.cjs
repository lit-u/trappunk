// Real browser UI with mocked HTTP. Verify signed QR signup flow without contacting Production.
"use strict";
const {chromium}=require("playwright"),fs=require("node:fs"),path=require("node:path"),assert=require("node:assert/strict");
const origin="https://preview.example",proof="A".repeat(131);
const result={h:3,c:2,program:1,score:21,first:18,second:3,miss:4,outcomes:Array.from({length:25},(_,i)=>i<18?1:i<21?2:3),start:1796200300,end:1796200397,duration:97};
(async()=>{const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||"/usr/bin/chromium",headless:true,args:["--no-sandbox"]});
try{for(const [lang,width] of [["lt",320],["en",1440]]){
 const context=await browser.newContext({viewport:{width,height:900}}),errors=[],requests=[];let profile=null,token=null,failOnce=true;
 await context.route(origin+"/**",async route=>{
  const req=route.request(),p=new URL(req.url()).pathname,send=(d,status=200)=>route.fulfill({status,contentType:"application/json",body:JSON.stringify(d)});
  if(p.startsWith("/api/")){
   const b=req.method()==="POST"?req.postDataJSON():null;
   if(p==="/api/result-receipt"&&b){requests.push(b);
    if(b.action==="inspect")return send({kind:"result",verified:true,result,profile,signupPilot:!profile,signupAvailable:!profile});
    if(b.action==="claim"){assert.equal(b.token,proof);assert.equal(b.nickname,"QA ALPHA");assert.equal(b.ageGroup,"22+");assert.equal(b.consent,true);assert.match(b.recoveryToken,/^[a-f0-9]{64}$/);if(token)assert.equal(token,b.recoveryToken);token=b.recoveryToken;if(failOnce){failOnce=false;return send({error:"unavailable"},503);}
     profile={id:"TF-100010",name:"QA ALPHA",restrictedPilot:true,clubMemberPilot:true,publicProfileEnabled:true,card:{city:"",ageGroup:"22+",gunSerial:null,gender:null,country:null,countryPublic:false},settings:{handle:"qa-alpha",isPublic:false,skin:"play",avatar:"silhouette"},handleChangesRemaining:3,best:[{h:3,c:2,program:1,score:21,series:1}],history:[{...result,end:result.end}]};return send({kind:"saved",verified:true,created:true,result,profile});}
    if(b.action==="updateProfile"){assert.equal(b.recoveryToken,token);profile.settings.isPublic=b.isPublic;profile.card.country=b.card.country;profile.card.countryPublic=b.card.countryPublic;return send({profile});}
    if(b.action==="publicProfile"){assert.equal(b.recoveryToken,undefined);return profile.settings.isPublic?send({profile:{handle:"qa-alpha",settings:{skin:"play",avatar:"silhouette"},country:null,best:profile.best}}):send({error:"public_not_found"},404);}
    if(b.action==="profile"){assert.equal(b.recoveryToken,token);return send({profile});}
   }return send({enabled:false});
  }
  const f=path.join(__dirname,"..",p==="/me"||p.startsWith("/@")?"result.html":p);if(!fs.existsSync(f)||!fs.statSync(f).isFile())return route.fulfill({status:404,body:""});
  return route.fulfill({path:f,contentType:{".js":"application/javascript",".html":"text/html",".css":"text/css",".json":"application/json",".webp":"image/webp",".svg":"image/svg+xml"}[path.extname(f)]||"application/octet-stream"});
 });
 const page=await context.newPage();page.on("pageerror",e=>errors.push(e.message));await page.goto(origin+"/result.html?lang="+lang+"#p="+proof);
 await page.locator("#qr-signup-fields").waitFor();assert.equal(await page.locator("#score").innerText(),"21");assert.equal(await page.locator("#nickname").isVisible(),true);assert.equal(await page.locator("#qr-age-group option").count(),4);assert.equal(await page.locator("#save").innerText(),lang==="lt"?"Sukurti profilį ir išsaugoti rezultatą":"Create profile and save result");
 await page.locator("#nickname").fill("QA ALPHA");await page.locator("#qr-age-group").selectOption("22+");await page.locator("#consent").check();await page.locator("#save").click();await page.waitForFunction(()=>document.querySelector("#status").textContent.includes(document.documentElement.lang==="lt"?"Nepavyko":"Server unavailable"));
 assert.equal(new URL(page.url()).hash,"#p="+proof);assert.equal(await page.evaluate(()=>localStorage.getItem("trapfan-participant-recovery-v1")),token);
 await page.locator("#save").click();await page.locator("#saved").waitFor();assert.equal(new URL(page.url()).hash,"");assert.equal(await page.locator("#claim").isVisible(),false);assert.equal(await page.locator("#qr-signup-fields").isVisible(),false);
 await page.goto(origin+"/me?lang="+lang);await page.locator("#player-id").waitFor();assert.match(await page.locator("#player-id").innerText(),/100010/);assert.equal(requests.filter(b=>b.action==="claim").length,2);await page.locator("#tab-profile").click();
 await page.locator("#panel-profile .optional-fields summary").click();await page.locator("#location-manual").click();await page.locator("#card-country-search").fill(lang==="lt"?"liet":"lith");assert.ok(await page.locator("#card-country option").count()<5);await page.locator("#card-country").selectOption("LT");await page.locator("#public-toggle").check();assert.equal(await page.locator("#country-public").isEnabled(),true);await page.locator("#country-public").check();await page.locator("#save-settings").click();await page.locator("#public-link").waitFor();
 assert.equal(profile.settings.isPublic,true);assert.equal(await page.locator("#footer-tree").innerText(),lang==="lt"?"Dovanų grandinė":"Gift Chain");
 const guest=await browser.newContext();await guest.route(origin+"/**",async route=>{const req=route.request(),p=new URL(req.url()).pathname;if(p.startsWith("/api/")){const b=req.method()==="POST"?req.postDataJSON():null;if(b?.action==="publicProfile"){assert.equal(b.recoveryToken,undefined);return route.fulfill({status:profile.settings.isPublic?200:404,json:profile.settings.isPublic?{profile:{handle:"qa-alpha",settings:{skin:"play",avatar:"silhouette"},country:null,best:profile.best}}:{error:"public_not_found"}});}return route.fulfill({json:{enabled:false}});}const f=path.join(__dirname,"..",p.startsWith("/@")?"result.html":p);if(!fs.existsSync(f)||!fs.statSync(f).isFile())return route.fulfill({status:404,body:""});return route.fulfill({path:f});});
 const viewer=await guest.newPage();viewer.on("pageerror",e=>errors.push(e.message));await viewer.goto(origin+"/@qa-alpha?lang="+lang);await viewer.locator("#profile").waitFor();assert.equal(await viewer.locator("#own-profile-link").count(),0);assert.equal(await viewer.locator("#private-history").isVisible(),false);assert.equal(await viewer.locator("#profile-settings").isVisible(),false);
 await page.locator("#public-toggle").uncheck();await page.locator("#save-settings").click();await page.waitForFunction(()=>document.querySelector("#public-link").hidden);assert.equal(profile.settings.isPublic,false);
 await viewer.reload();await viewer.waitForFunction(()=>document.querySelector("#status").textContent.includes(document.documentElement.lang==="lt"?"Tokio viešo profilio nėra":"Public profile not found"));assert.equal(await viewer.locator("#profile").isVisible(),false);await guest.close();
 assert.deepEqual(errors,[]);
 await context.close();
}console.log("PASS browser QR signup LT/EN 320/1440, form, retry credential, save, private profile reload");}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1);});
