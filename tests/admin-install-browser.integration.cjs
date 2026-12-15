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
 "/assets/admin-install-flow.js":"assets/admin-install-flow.js","/assets/admin-install-usb.js":"assets/admin-install-usb.js","/assets/admin.css":"assets/admin.css"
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
  // Synthetic USB endpoint; only the transport and physical hardware are
  // simulated. Browser WebCrypto, actual page, HTTP handlers and DB are real.
  const usbHardware="020102030407",usbNumber=103;
  const usbKey=generateKeyPairSync("ec",{namedCurve:"prime256v1"});
  const usbDer=usbKey.publicKey.export({format:"der",type:"spki"}),usbSha=createHash("sha256").update(usbDer).digest("hex"),usbKid=usbSha.slice(0,8).toUpperCase();
  let usbLabel="TFG777",usbClock=false,usbBusy=true;
  const commands=[];
  await page.exposeFunction("tfCiSerialCommand",async raw=>{
    const cmd=raw.trim();commands.push(cmd);
    if(cmd==="TFG?")return ["TFG,ID,"+usbHardware+","+usbLabel];
    if(cmd==="PAIR?")return ["PAIR,UNBOUND,0"];
    if(cmd==="TFGSET "+usbNumber){
      const reserved=await db.query("SELECT state FROM public.tf_install_numbers WHERE number=$1 AND device=$2",[usbNumber,usbHardware.toLowerCase()]);
      assert.equal(reserved.rows[0]?.state,"RESERVED","USB identity assignment must follow durable reservation");
      assert.equal(usbLabel,"UNREGISTERED");usbLabel="TFG103";
      return ["TFG,SET,OK,"+usbHardware+","+usbLabel];
    }
    if(cmd==="TIME?")return [usbClock?"TIME,OK,"+new Date().toISOString().slice(0,19).replace("T"," ")+" UTC":"TIME,NOT_SET",
      usbClock?"TIME,RTC,READY,ok":"TIME,RTC,NOT_READY,missing"];
    if(/^TIMESET \d+ \d+$/.test(cmd)){usbClock=true;return ["TIME,OK,RTC_SAVED"];}
    if(cmd==="QRKEY"){
      if(usbBusy){usbBusy=false;return ["TFINSTALL,QRKEY,ERROR,BUSY"];}
      return ["TFINSTALL,QRKEY,OK,"+usbHardware+","+usbKid+","+usbDer.toString("hex")];
    }
    if(/^QRPROOF [0-9A-F]{64}$/.test(cmd)){
      const nonce=cmd.slice(8);
      const signature=sign("sha256",P.payload(usbHardware,usbNumber,usbKid,nonce),{key:usbKey.privateKey,dsaEncoding:"ieee-p1363"}).toString("hex");
      return ["TFINSTALL,QRPROOF,OK,"+usbHardware+","+usbNumber+","+usbKid+","+nonce+","+signature];
    }
    throw Error("Unexpected synthetic USB command: "+cmd);
  });
  await page.addInitScript(()=>{
    const fake={async requestPort(options){
      if(JSON.stringify(options.filters)!==JSON.stringify([{usbVendorId:0x303a,usbProductId:6}]))throw Error("Invalid filter");
      let controller;
      return {connected:true,getInfo:()=>({usbVendorId:0x303a,usbProductId:6}),
        async open(){
          const encoder=new TextEncoder(),decoder=new TextDecoder();
          this.readable=new ReadableStream({start(c){controller=c;}});
          this.writable=new WritableStream({async write(chunk){
            const lines=await window.tfCiSerialCommand(decoder.decode(chunk));
            const data=encoder.encode("DIAG,ignored\r\n"+lines.join("\r\n")+"\r\n");
            // Split protocol lines across USB reads, as a real CDC stream can.
            controller.enqueue(data.slice(0,7));controller.enqueue(data.slice(7,19));controller.enqueue(data.slice(19));
          }});
        },async setSignals(s){if(!s.dataTerminalReady||s.requestToSend)throw Error("Incorrect modem signals");},
        async close(){this.connected=false;}
      };
    }};
    Object.defineProperty(navigator,"serial",{value:fake,configurable:true});
  });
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
  // Existing device must not be changed, even with a valid owner session.
  await $("usb-number").fill(String(usbNumber));await $("usb-stepup").fill(step);await $("usb-run").click();
  await waitText("usb-status","Only an unregistered device is allowed");
  assert.deepEqual(commands,["TFG?"]);
  await page.waitForFunction(()=>!document.getElementById("usb-run").disabled);
  assert.equal((await db.query("SELECT 1 FROM public.tf_install_numbers WHERE number=$1",[usbNumber])).rowCount,0);
  usbLabel="UNREGISTERED";
  await $("usb-stepup").fill(step);await $("usb-run").click();
  await waitText("usb-status","TFG103 REGISTERED");
  await page.waitForFunction(()=>!document.getElementById("usb-run").disabled);
  assert.equal(await $("usb-stepup").inputValue(),"");
  assert.equal(commands.filter(x=>x.startsWith("TFGSET ")).length,1);
  assert.equal(commands.filter(x=>x.startsWith("TIMESET ")).length,1);
  assert.equal(commands.filter(x=>x==="QRKEY").length,3);
  assert.equal(commands.filter(x=>x.startsWith("QRPROOF ")).length,1);
  const registered=await db.query("SELECT n.state,k.public_der FROM public.tf_install_numbers n JOIN public.tf_result_keys k USING(device) WHERE n.number=$1",[usbNumber]);
  assert.equal(registered.rowCount,1);assert.equal(registered.rows[0].state,"REGISTERED");assert.deepEqual(registered.rows[0].public_der,usbDer);
  console.log("WEB SERIAL ADMIN PASS: existing refusal, reservation before TFGSET, RTC, BUSY, duplicate key, real WebCrypto proof and PostgreSQL");
  await $("logout").click();await waitText("status","Signed out");
  assert.equal((await db.query("SELECT 1 FROM public.tf_admin_sessions")).rowCount,0);
  assert.equal((await context.cookies()).some(c=>c.name==="__Host-tf-admin"),false);
  assert.deepEqual(errors,[]);
  console.log("REAL CHROMIUM ADMIN INSTALL PASS: login, cookie, reserve, download, proof, register, registry readback, logout");
 }finally{if(browser)await browser.close();if(server)await new Promise(r=>server.close(r));await db.end();}
});
