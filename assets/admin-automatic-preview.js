"use strict";
const form=document.getElementById("view"),status=document.getElementById("status"),devices=document.getElementById("devices"),token=document.getElementById("token");
function add(parent,tag,value){const n=document.createElement(tag);n.textContent=value;parent.append(n);return n;}
form.addEventListener("submit",async e=>{
 e.preventDefault();devices.replaceChildren();status.textContent="";const secret=token.value;token.value="";
 try{
  const res=await fetch("/api/automatic-install",{method:"POST",headers:{"Content-Type":"application/json","Authorization":"Bearer "+secret},body:JSON.stringify({action:"list"}),cache:"no-store"});
  if(!res.ok)throw Error();const result=await res.json();
  if(!Array.isArray(result.devices))throw Error();
  status.textContent="Įrenginių: "+result.devices.length;
  for(const row of result.devices){
   const section=add(devices,"article",""),r=row.report;
   add(section,"h2","TFG"+String(row.serial).padStart(3,"0")+" · "+(row.registered_at?(row.enabled?"REGISTRUOTAS":"NEAKTYVUS"):"REZERVUOTAS"));
   add(section,"p","MAC: "+row.device.toUpperCase()+" | Rezervuota: "+row.reserved_at);
   if(r){
    const detail=add(section,"details","");add(detail,"summary","INSTALL informacija");
    const fields={Plokštė:r.board,Firmware:r.version,Komitas:r.firmware,FLASH:r.flashBytes,PSRAM:r.psramBytes,RTC:r.rtc,Įdiegta:r.installedAtUtc,Registruota:row.registered_at||"Laukia","QR ID":r.key.keyId,"QR SHA256":r.key.sha256,"Viešasis QR DER":r.key.publicDer,"Paketo SHA256":r.packageManifestSha256,...r.checks};
    const dl=add(detail,"dl","");for(const [k,v] of Object.entries(fields)){add(dl,"dt",k);add(dl,"dd",String(v));}
   }
   add(section,"hr","");
  }
 }catch{devices.replaceChildren();status.textContent="Prieiga atmesta arba Preview nepasiekiamas.";}
});
