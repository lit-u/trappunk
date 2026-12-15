"use strict";
(()=>{
 const $=id=>document.getElementById(id);
 const hub=$("hub"),section=$("install"),button=$("usb-run"),number=$("usb-number"),
       secret=$("usb-stepup"),status=$("usb-status"),fallback=$("usb-fallback");
 const supported=!!navigator.serial&&!!globalThis.crypto?.subtle&&window.isSecureContext;
 let busy=false;
 const need=(ok,message)=>{if(!ok)throw Error(message);};
 const guard=()=>need(!hub.hidden&&!section.hidden,"Authorization or INSTALL page closed.");
 const wait=ms=>new Promise(r=>setTimeout(r,ms));
 const hex=b=>Array.from(new Uint8Array(b),v=>v.toString(16).padStart(2,"0")).join("");
 const bytes=s=>Uint8Array.from(s.match(/../g),v=>parseInt(v,16));
 function sync(){
   const idle=supported&&!busy&&!hub.hidden&&!section.hidden;
   button.disabled=number.disabled=secret.disabled=!idle;
   fallback.disabled=busy;
   if(hub.hidden)secret.value="";
 }
 if(!supported)status.textContent="USB requires a secure Chromium browser with Web Serial. Use JSON fallback.";
 async function request(body,token){
   guard();
   const res=await fetch("/api/admin-install-enroll",{method:"POST",credentials:"same-origin",cache:"no-store",
     headers:{"Content-Type":"application/json"},body:JSON.stringify({...body,stepUp:token}),signal:AbortSignal.timeout(15000)});
   const r=await res.json().catch(()=>({}));
   need(res.ok,["install_closed","forbidden","ledger_incomplete","reservation_conflict","registry_conflict","challenge_invalid","proof_invalid"].includes(r.error)?r.error:"Server response unavailable");
   guard();return r;
 }
 // Only one command in flight. A timeout is terminal; never blindly repeat a
 // write. WebSerial does not expose USB serial-number strings; bind every
 // phase to the protocol identity on the same selected port.
 async function link(port){
   const info=port.getInfo();
   need(info.usbVendorId===0x303a&&info.usbProductId===0x0006,"Select runtime TFGUN, not BOOT.");
   await port.open({baudRate:115200,bufferSize:4096});
   let reader,writer,ended=false,active=null,buffer="",pump;
   const decoder=new TextDecoder(),encoder=new TextEncoder();
   function settle(error){
     const x=active;active=null;
     if(!x)return;
     clearTimeout(x.timer);
     if(error)x.reject(error);else x.resolve(x.values);
   }
   function fail(){ended=true;settle(Error("USB connection lost; inspect before retry."));}
   try{
     await port.setSignals({dataTerminalReady:true,requestToSend:false});
     reader=port.readable.getReader();writer=port.writable.getWriter();
     pump=(async()=>{
       try{
         while(!ended){
           const {value,done}=await reader.read();if(done)break;
           buffer+=decoder.decode(value,{stream:true});
           let i;
           while((i=buffer.indexOf("\n"))>=0){
             const line=buffer.slice(0,i).trim();buffer=buffer.slice(i+1);
             if(line.length>4096)throw Error("Invalid USB line");
             if(active)for(const [k,p] of Object.entries(active.wanted))
               if(!Object.hasOwn(active.values,k)&&p(line))active.values[k]=line;
             if(active&&Object.keys(active.values).length===Object.keys(active.wanted).length)settle();
           }
           if(buffer.length>4096)throw Error("Invalid USB line");
         }
       }catch{}finally{fail();}
     })();
     await wait(700);
     return {
       async ask(command,wanted,timeout=6000){
         guard();need(!ended&&!active&&port.connected!==false,"USB unavailable");
         buffer="";
         const reply=new Promise((resolve,reject)=>{
           active={wanted,values:{},resolve,reject,timer:setTimeout(()=>{
             ended=true;settle(Error("No USB reply to "+command.split(" ")[0]+"; inspect before retry."));
           },timeout)};
         });
         // Install rejection handling immediately, including when a write hangs.
         const write=writer.write(encoder.encode("\r\n"+command+"\r\n")).catch(()=>{fail();throw Error("USB write failed");});
         let deadline;
         let result;
         try{[,result]=await Promise.race([Promise.all([write,reply]),new Promise((_,reject)=>{
           deadline=setTimeout(()=>{fail();reject(Error("USB command timed out; inspect before retry."));},timeout+1000);
         })]);}finally{clearTimeout(deadline);}
         guard();need(!ended&&port.connected!==false,"USB connection lost.");
         return result;
       },
       async close(){
         ended=true;settle(Error("USB closed"));
         if(reader){await reader.cancel().catch(()=>{});await pump;reader.releaseLock();}
         if(writer){await writer.abort().catch(()=>{});writer.releaseLock();}
         await port.close().catch(()=>{});
       }
     };
   }catch(e){
     ended=true;if(reader){await reader.cancel().catch(()=>{});if(pump)await pump;reader.releaseLock();}
     if(writer){await writer.abort().catch(()=>{});writer.releaseLock();}
     await port.close().catch(()=>{});throw e;
   }
 }
 async function install(io,n,token){
   const label="TFG"+String(n).padStart(3,"0");
   const line=async(cmd,prefix,timeout)=> (await io.ask(cmd,{line:s=>s.startsWith(prefix)},timeout)).line;
   const first=await line("TFG?","TFG,ID,");
   const m=/^TFG,ID,([0-9A-F]{12}),UNREGISTERED$/.exec(first);
   need(m&&m[1]!=="000000000000"&&!(parseInt(m[1].slice(0,2),16)&1),"Only an unregistered device is allowed. Existing devices: use registry check.");
   const hardware=m[1],id="TFG,ID,"+hardware+",";
   const check=async expected=>{
     need(await line("TFG?","TFG,ID,")===id+expected,"Device identity changed; STOP.");
     need(await line("PAIR?","PAIR,")==="PAIR,UNBOUND,0","Device is paired or binding is faulty.");
   };
   await check("UNREGISTERED");
   need(window.confirm("Permanently reserve "+label+" for "+hardware+" and install its identity and key?"),"Cancelled.");
   status.textContent="Reserving "+label+"...";
   const reservation=await request({action:"reserve",hardware,number:n},token);
   need(reservation.status==="RESERVED"&&reservation.hardware===hardware&&reservation.number===n,"Reservation reply mismatch.");
   await check("UNREGISTERED");
   status.textContent="Assigning "+label+"...";
   need(await line("TFGSET "+n,"TFG,SET,")==="TFG,SET,OK,"+hardware+","+label,"Identity write not confirmed.");
   await check(label);
   async function clock(){
     const v=await io.ask("TIME?",{utc:s=>s==="TIME,NOT_SET"||/^TIME,OK,\d{4}-\d\d-\d\d \d\d:\d\d:\d\d UTC$/.test(s),
       rtc:s=>/^TIME,RTC,(READY|NOT_READY),[^,\r\n]+$/.test(s)});
     const stamp=Date.parse(v.utc.slice(8).replace(" ","T").replace(" UTC","Z"));
     return v.rtc.startsWith("TIME,RTC,READY,")&&Number.isFinite(stamp)&&Math.abs(stamp-Date.now())<=5000;
   }
   if(!await clock()){
     await check(label);
     const now=Date.now();
     need(await line("TIMESET "+Math.floor(now/1000)+" "+now%1000,"TIME,")==="TIME,OK,RTC_SAVED","RTC write not confirmed.");
     need(await clock(),"RTC not ready.");
   }
   async function busyLine(command,prefix){
     for(let i=0;i<6;i++){
       await check(label);
       const s=await line(command,prefix,30000);
       if(s!==prefix+"ERROR,BUSY")return s;
       if(i<5){status.textContent="USB BUSY. Keep HOME and safely eject SD.";await wait(3000);}
     }
     throw Error("USB remains BUSY; inspect SD release.");
   }
   async function key(){
     const s=await busyLine("QRKEY","TFINSTALL,QRKEY,");
     const k=/^TFINSTALL,QRKEY,OK,([0-9A-F]{12}),([0-9A-F]{8}),([0-9a-fA-F]{182})$/.exec(s);
     need(k&&k[1]===hardware&&k[2]!=="00000000"&&k[2]!=="FFFFFFFF","Public key reply invalid.");
     const publicDer=k[3].toLowerCase(),der=bytes(publicDer);
     need(publicDer.startsWith("3059301306072a8648ce3d020106082a8648ce3d03010703420004"),"Unexpected public key format.");
     const sha256=hex(await crypto.subtle.digest("SHA-256",der));
     need(sha256.slice(0,8).toUpperCase()===k[2],"Public key digest mismatch.");
     const publicKey=await crypto.subtle.importKey("spki",der,{name:"ECDSA",namedCurve:"P-256"},false,["verify"]);
     return {keyId:k[2],publicDer,sha256,publicKey};
   }
   status.textContent="Reading durable public key...";
   const k=await key(),again=await key();
   need(k.publicDer===again.publicDer&&k.keyId===again.keyId,"Public key changed.");
   await check(label);need(await clock(),"Final RTC verification failed.");
   const c=await request({action:"challenge",hardware,number:n,keyId:k.keyId,publicDer:k.publicDer,sha256:k.sha256},token);
   need(c.status==="CHALLENGE"&&/^[0-9A-F]{64}$/.test(c.nonce)&&c.nonce!=="0".repeat(64)&&c.expiresInSeconds===300,"Challenge reply invalid.");
   status.textContent="Verifying device signature...";
   const p=await busyLine("QRPROOF "+c.nonce,"TFINSTALL,QRPROOF,");
   const prefix="TFINSTALL,QRPROOF,OK,"+hardware+","+n+","+k.keyId+","+c.nonce+",";
   const signature=p.slice(prefix.length);
   need(p.startsWith(prefix)&&/^[0-9a-f]{128}$/.test(signature),"Proof reply mismatch.");
   const message=new TextEncoder().encode(["TRAPFAN-INSTALL-PROOF-V1",hardware,String(n).padStart(9,"0"),k.keyId,c.nonce].join(":"));
   need(await crypto.subtle.verify({name:"ECDSA",hash:"SHA-256"},k.publicKey,bytes(signature),message),"Device signature invalid.");
   await check(label);
   const result=await request({action:"complete",nonce:c.nonce,signature},token);
   need(result.status==="REGISTERED"&&result.hardware===hardware&&result.number===n&&result.keyId===k.keyId&&
     result.proofOfPossession===true&&result.installComplete===false,"Registration reply mismatch.");
   return label+" REGISTERED · key "+k.keyId+". Other INSTALL acceptance checks remain.";
 }
 button.addEventListener("click",async()=>{
   if(busy||!supported||hub.hidden||section.hidden)return;
   const n=Number(number.value),token=secret.value;secret.value="";
   if(!Number.isInteger(n)||n<1||n>999999999||!/^[0-9a-f]{64}$/.test(token)){
     status.textContent="Enter valid TFG number and separate INSTALL credential.";return;
   }
   busy=true;sync();let io;
   try{
     // requestPort must be called directly from the user gesture.
     const port=await navigator.serial.requestPort({filters:[{usbVendorId:0x303a,usbProductId:0x0006}]});
     guard();status.textContent="Checking device...";
     io=await link(port);
     status.textContent=await install(io,n,token);
   }catch(e){
     status.textContent="STOP. "+String(e.message||"Operation failed").slice(0,180)+" Do not erase or reassign a number. Inspect registry before retry.";
   }finally{
     if(io)await io.close().catch(()=>{});
     busy=false;sync();
   }
 });
 new MutationObserver(sync).observe(hub,{attributes:true,attributeFilter:["hidden"]});
 new MutationObserver(sync).observe(section,{attributes:true,attributeFilter:["hidden"]});
 sync();
})();
