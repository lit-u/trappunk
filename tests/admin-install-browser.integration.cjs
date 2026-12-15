"use strict";
// Real Chromium + actual ADMIN JS and endpoints + fresh PostgreSQL.
// The HTTP adapter is a loopback-only CI fixture, never a deployment.
const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const https=require("node:https");
const {Client}=require("pg");
const {chromium}=require("playwright");
const {generateKeyPairSync,createHash,sign,randomBytes}=require("node:crypto");
const {hashToken}=require("../lib/participant-registration.cjs");
const P=require("../lib/install-proof.cjs");
const routes={
 "/admin/install":"admin.html","/assets/admin.js":"assets/admin.js",
 "/assets/admin-install-flow.js":"assets/admin-install-flow.js","/assets/admin.css":"assets/admin.css"
};
const handlers={
 "/api/admin-session":require("../api/admin-session.js"),
 "/api/admin-install-check":require("../api/admin-install-check.js"),
 "/api/admin-install-enroll":require("../api/admin-install-enroll.js")
};
const url="postgresql://tfci:tfci@127.0.0.1:5432/tf_install_ci";
test("ADMIN browser enrollment with real PostgreSQL and synthetic device",async()=>{
 assert.equal(process.env.TF_DISPOSABLE_INSTALL_TEST,"1");
 assert.equal(process.env.DATABASE_URL,url);
 const root=randomBytes(32).toString("hex"),step=randomBytes(32).toString("hex");
 const db=new Client({connectionString:url});await db.connect();
 let server,browser;
 try{
  assert.equal((await db.query("SELECT tablename FROM pg_tables WHERE schemaname='public'")).rowCount,0);
  for(const f of ["participants.sql","result-receipts.sql","admin-auth-preview.sql","admin-install-preview.sql"])
    await db.query(fs.readFileSync(path.join(__dirname,"..","db",f),"utf8"));
  const owner=await db.query("INSERT INTO public.tf_participants(recovery_hash,name,city,owns_tfgun,consent_version) VALUES($1,'BROWSER CI','',false,1) RETURNING id",[hashToken(root)]);
  server=https.createServer({key:fs.readFileSync(process.env.TF_CI_TLS_KEY),cert:fs.readFileSync(process.env.TF_CI_TLS_CERT)},async(req,res)=>{
   const pathname=new URL(req.url,"https://localhost").pathname;
   if(Object.hasOwn(routes,pathname)&&req.method==="GET"){
    const f=routes[pathname];
    res.setHeader("Content-Type",f.endsWith(".js")?"application/javascript":f.endsWith(".css")?"text/css":"text/html");
    return res.end(fs.readFileSync(path.join(__dirname,"..",f)));
   }
   if(!Object.hasOwn(handlers,pathname)){res.statusCode=404;return res.end();}
   let body="";
   for await(const chunk of req){body+=chunk;if(body.length>16384){res.statusCode=413;return res.end();}}
   const response={setHeader:(k,v)=>res.setHeader(k,v),status(code){res.statusCode=code;return this;},
     json(value){res.setHeader("Content-Type","application/json");res.end(JSON.stringify(value));return this;}};
   try{await handlers[pathname]({method:req.method,headers:req.headers,body},response);}
   catch{if(!res.headersSent)res.statusCode=500;res.end();}
  });
  await new Promise((resolve,reject)=>{server.once("error",reject);server.listen(0,"127.0.0.1",resolve);});
  const origin="https://127.0.0.1:"+server.address().port;
  Object.assign(process.env,{VERCEL_ENV:"preview",TF_ADMIN_ENABLED:"1",TF_ADMIN_ID:String(owner.rows[0].id),
   TF_ADMIN_ROOT_HASH:hashToken(root),TF_ADMIN_ORIGIN:origin,TF_ADMIN_INSTALL_WRITE:"1",
   TF_ADMIN_INSTALL_LEDGER_READY:"1",TF_ADMIN_INSTALL_STEPUP_HASH:hashToken(step),TF_ADMIN_INSTALL_CHECK:"1"});
  browser=await chromium.launch({headless:true});
  const context=await browser.newContext({ignoreHTTPSErrors:true,acceptDownloads:true});
  const page=await context.newPage();page.setDefaultTimeout(15000);
  const errors=[];page.on("pageerror",e=>errors.push(e.message));page.on("dialog",d=>d.accept());
  const $=id=>page.locator("#"+id);
  const waitText=(id,text)=>page.waitForFunction(([id,text])=>document.getElementById(id).textContent.includes(text),[id,text]);
  const fillFile=(id,value)=>$(id).setInputFiles({name:"fixture.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify(value))});
  const action=async id=>{await $("enroll-stepup").fill(step);await $(id).click();};
  await page.goto(origin+"/admin/install");
  await waitText("status","Owner authorization required");
  assert.equal(await $("hub").isHidden(),true);
  // Only a synthetic owner token is injected into the isolated browser.
  await page.evaluate(root=>localStorage.setItem("trapfan-participant-recovery-v1",root),root);
  await page.reload();await waitText("status","Owner authorization required");
  await $("enter").click();await $("enroll-reserve").waitFor({state:"visible"});
  const cookie=(await context.cookies()).find(c=>c.name==="__Host-tf-admin");
  assert.ok(cookie&&cookie.secure&&cookie.httpOnly&&cookie.sameSite==="Strict");
  assert.equal(await page.evaluate(()=>document.cookie.includes("__Host-tf-admin")),false);
  const hardware="020102030405",number=102;
  await $("enroll-mac").fill(hardware);await $("enroll-number").fill(String(number));
  await action("enroll-reserve");await waitText("enroll-status","Number reserved");
  assert.equal(await $("enroll-stepup").inputValue(),"");
  const kp=generateKeyPairSync("ec",{namedCurve:"prime256v1"});
  const der=kp.publicKey.export({format:"der",type:"spki"}),sha256=createHash("sha256").update(der).digest("hex"),keyId=sha256.slice(0,8).toUpperCase();
  const report={schema:1,mode:"FRESH_CANDIDATE",hardware,label:"TFG102",pair:"UNBOUND",public_key_readback:true,
   qr:{key_id:keyId,public_der:der.toString("hex"),sha256}};
  await fillFile("enroll-report",report);await action("enroll-challenge");await waitText("enroll-status","Challenge issued");
  const [download]=await Promise.all([page.waitForEvent("download"),$("enroll-download").click()]);
  const ctx=JSON.parse(fs.readFileSync(await download.path(),"utf8"));
  assert.equal(ctx.hardware,hardware);assert.equal(ctx.number,number);assert.equal(ctx.keyId,keyId);assert.equal(ctx.sha256,sha256);
  const signature=sign("sha256",P.payload(hardware,number,keyId,ctx.nonce),{key:kp.privateKey,dsaEncoding:"ieee-p1363"}).toString("hex");
  await fillFile("enroll-proof",{...ctx,nonce:"34".repeat(32),signature});
  await action("enroll-complete");await waitText("enroll-status","Proof does not match");
  await fillFile("enroll-proof",{...ctx,signature});await action("enroll-complete");
  await waitText("enroll-status","REGISTERED");
  assert.equal(await $("enroll-stepup").inputValue(),"");
  assert.equal(await page.evaluate(step=>Object.values(localStorage).includes(step)||Object.values(sessionStorage).includes(step),step),false);
  const row=await db.query("SELECT n.state,d.enabled,k.enabled AS key_enabled,k.public_der FROM public.tf_install_numbers n JOIN public.tf_result_devices d USING(device) JOIN public.tf_result_keys k USING(device) WHERE n.number=$1",[number]);
  assert.equal(row.rowCount,1);assert.equal(row.rows[0].state,"REGISTERED");assert.ok(row.rows[0].enabled&&row.rows[0].key_enabled);assert.deepEqual(row.rows[0].public_der,der);
  await fillFile("install-report",report);await $("install-check").click();await waitText("install-status","Registered public key matches");
  await $("logout").click();await waitText("status","Signed out");
  assert.equal((await db.query("SELECT 1 FROM public.tf_admin_sessions")).rowCount,0);
  assert.equal((await context.cookies()).some(c=>c.name==="__Host-tf-admin"),false);
  assert.deepEqual(errors,[]);
  console.log("REAL CHROMIUM ADMIN INSTALL PASS: login, cookie, reserve, download, proof, register, registry readback, logout");
 }finally{if(browser)await browser.close();if(server)await new Promise(r=>server.close(r));await db.end();}
});
