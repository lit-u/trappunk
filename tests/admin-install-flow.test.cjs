"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const vm=require("node:vm");
const {generateKeyPairSync,createHash}=require("node:crypto");
const script=fs.readFileSync("assets/admin-install-flow.js","utf8");
const html=fs.readFileSync("admin.html","utf8");
function fixture(){
 const nodes=new Map();
 for(const [,id] of html.matchAll(/\bid="([^"]+)"/g))
   nodes.set(id,{value:"",files:[],hidden:id==="hub",disabled:false,textContent:"",
     events:{},addEventListener(k,f){this.events[k]=f;}});
 const $=id=>{assert.ok(nodes.has(id),id);return nodes.get(id);};
 const calls=[];let observer,downloaded,confirm=true;
 const hw="020102030405",number=102,nonce="12".repeat(32),step="a".repeat(64);
 const der=generateKeyPairSync("ec",{namedCurve:"prime256v1"}).publicKey.export({format:"der",type:"spki"}).toString("hex");
 const sha256=createHash("sha256").update(Buffer.from(der,"hex")).digest("hex"),keyId=sha256.slice(0,8).toUpperCase();
 const ctx={schema:1,hardware:hw,number,keyId,sha256,nonce};
 const runtime={schema:1,mode:"FRESH_CANDIDATE",hardware:hw,label:"TFG102",pair:"UNBOUND",public_key_readback:true,qr:{key_id:keyId,public_der:der,sha256}};
 vm.runInNewContext(script,{document:{getElementById:$,createElement(){return {click(){}}}},
   window:{confirm:()=>confirm},MutationObserver:class{constructor(f){observer=f;}observe(){}},
   Blob:class{constructor(parts){downloaded=JSON.parse(parts[0]);}},URL:{createObjectURL:()=>"blob:test",revokeObjectURL(){}},
   setTimeout(){},fetch:async(url,options)=>{
     assert.equal(url,"/api/admin-install-enroll");
     assert.equal(options.credentials,"same-origin");
     const body=JSON.parse(options.body);calls.push(body);
     assert.equal(body.stepUp,step);
     const responses={reserve:{status:"RESERVED",hardware:hw,number},challenge:{status:"CHALLENGE",nonce,expiresInSeconds:300},
       complete:{status:"REGISTERED",hardware:hw,number,keyId,proofOfPossession:true,installComplete:false}};
     return {ok:true,json:async()=>responses[body.action]};
   }});
 const click=async id=>{$("enroll-stepup").value=step;await $(id).events.click();};
 const upload=(id,body)=>{$(id).files=[{size:1024,text:async()=>JSON.stringify(body)}];};
 const login=()=>{$("hub").hidden=false;observer();};
 const reserve=async()=>{$("enroll-mac").value=hw;$("enroll-number").value="102";await click("enroll-reserve");};
 return {$,calls,ctx,runtime,click,upload,login,reserve,downloaded:()=>downloaded,
   cancel:()=>{confirm=false;},logout:()=>{$("hub").hidden=true;observer();}};
}
test("ADMIN UI staged workflow binds fresh report and exact challenge; credential cleared",async()=>{
 const f=fixture();
 assert.equal(f.$("enroll-reserve").disabled,true);
 f.login();await f.reserve();
 assert.equal(f.calls.length,1);assert.equal(f.$("enroll-stepup").value,"");
 assert.equal(f.$("enroll-runtime").hidden,false);
 f.upload("enroll-report",{...f.runtime,mode:"EXISTING_KEY_CHECK"});
 await f.click("enroll-challenge");assert.equal(f.calls.length,1);
 f.upload("enroll-report",f.runtime);await f.click("enroll-challenge");
 assert.equal(f.calls.length,2);assert.equal(f.$("enroll-sign").hidden,false);
 f.$("enroll-download").events.click();assert.deepEqual(f.downloaded(),f.ctx);
 f.upload("enroll-proof",{...f.ctx,nonce:"34".repeat(32),signature:"ab".repeat(64)});
 await f.click("enroll-complete");assert.equal(f.calls.length,2);
 f.upload("enroll-proof",{...f.ctx,signature:"ab".repeat(64)});
 await f.click("enroll-complete");assert.equal(f.calls.length,3);
 assert.match(f.$("enroll-status").textContent,/^REGISTERED/);
 assert.equal(f.$("enroll-complete").disabled,true);
 assert.equal(f.$("enroll-stepup").value,"");
 f.logout();assert.equal(f.$("enroll-mac").value,"");assert.equal(f.$("enroll-sign").hidden,true);
});
test("ADMIN UI requires explicit confirmation, no write on cancellation",async()=>{
 const f=fixture();f.login();f.cancel();await f.reserve();
 assert.equal(f.calls.length,0);assert.equal(f.$("enroll-stepup").value,"");
});
