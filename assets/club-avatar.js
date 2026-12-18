"use strict";
(()=>{
 const $=id=>document.getElementById(id);let token=null,lang="lt",epoch=0,image=null,busy=false,available=false;
 const T=(a,b)=>lang==="lt"?a:b;
 const status=(a,b)=>$("club-avatar-status").textContent=T(a,b);
 async function request(action,credential,photo){const r=await fetch("/api/club-avatar",{method:"POST",headers:{"Content-Type":"application/json"},cache:"no-store",body:JSON.stringify({action,recoveryToken:credential,...(action==="save"?{image:photo}:{})})});if(!r.ok)throw Error();const d=await r.json();if(d.image!==null&&(typeof d.image!=="string"||d.image.length>53336))throw Error();return d.image;}
 async function paint(){const canvas=$("club-avatar-canvas"),fallback=$("club-avatar-fallback"),value=image,g=epoch;if(!canvas||!fallback)return;canvas.hidden=true;fallback.hidden=false;if(!value)return;let bitmap;try{bitmap=await createImageBitmap(new Blob([Uint8Array.from(atob(value),x=>x.charCodeAt(0))],{type:"image/jpeg"}));if(g!==epoch||value!==image||!canvas.isConnected||bitmap.width!==bitmap.height||bitmap.width>320)return;canvas.width=bitmap.width;canvas.height=bitmap.height;canvas.getContext("2d").drawImage(bitmap,0,0);canvas.hidden=false;fallback.hidden=true;}catch{}finally{bitmap?.close();}}
 function render(){const editor=$("club-avatar-editor");editor.hidden=!token||!available;$("club-avatar-label").textContent=T("Kvadratinė klubo nuotrauka","Square club photo");$("club-avatar-save").textContent=T("Išsaugoti nuotrauką","Save photo");$("club-avatar-remove").textContent=T("Pašalinti nuotrauką","Remove photo");$("club-avatar-save").disabled=busy||!$("club-avatar-file").files.length;$("club-avatar-remove").hidden=!image;$("club-avatar-remove").disabled=busy;$("club-avatar-file").disabled=busy;void paint();}
 const reset=()=>{if(busy)return;$("club-avatar-file").value="";$("club-avatar-status").textContent="";render();};
 $("club-avatar-file").onchange=render;
 async function change(action){if(busy||!available||!token)return;const g=epoch,credential=token,file=$("club-avatar-file").files[0];if(action==="save"&&!file)return;busy=true;status("Išsaugoma…","Saving…");render();
 try{let photo;if(action==="save"){const p=await TrapPhotoResizer.resizeSquare(file);if(g!==epoch)return;const bytes=new Uint8Array(await p.blob.arrayBuffer());let s="";for(let i=0;i<bytes.length;i+=8192)s+=String.fromCharCode(...bytes.subarray(i,i+8192));photo=btoa(s);}
 if(g!==epoch)return;const value=await request(action,credential,photo);if(g!==epoch)return;image=value;$("club-avatar-file").value="";status("Išsaugota.","Saved.");}
 catch{if(g===epoch)status("Nepavyko. Bandyk dar kartą.","Could not save. Try again.");}finally{if(g===epoch){busy=false;render();}}
 }
 $("club-avatar-save").onclick=()=>void change("save");$("club-avatar-remove").onclick=()=>{if(confirm(T("Pašalinti klubo nuotrauką?","Remove club photo?")))void change("remove");};
 window.TrapClubAvatar={reset,async sync(c){lang=c.lang||"lt";const next=c.club?c.credential:null;if(next===token){render();return;}token=next;const g=++epoch;image=null;busy=false;available=false;$("club-avatar-file").value="";$("club-avatar-status").textContent="";render();if(!token)return;
 try{const r=await fetch("/api/club-avatar",{cache:"no-store"});const d=r.ok?await r.json():null;if(g!==epoch||!d?.enabled)return;const value=await request("load",next);if(g!==epoch)return;available=true;image=value;render();}catch{} }};
})();
