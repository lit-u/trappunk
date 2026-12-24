/* Private gallery. Demo and non-owner Preview stay local; production owner uses authenticated storage. */
(()=>{"use strict";
 const $=id=>document.getElementById(id),el=$("photo-gallery"),grid=$("photo-grid"),form=$("photo-form"),status=$("photo-status");
 let enabled=false,lt=true,busy=false,expanded=false,items=[],liked=false,demoMode=false,remote=false,ownerKey=null,token=null,epoch=0,loaded=false,editing=null,pending=null,shared=false;
 const T=(a,b)=>lt?a:b,node=(tag,text,cls)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n;};
 async function paint(canvas,blob){let image;try{image=await createImageBitmap(blob);canvas.width=image.width;canvas.height=image.height;canvas.getContext("2d").drawImage(image,0,0);}catch{canvas.hidden=true;}finally{image?.close();}}
 const to64=async blob=>{const bytes=new Uint8Array(await blob.arrayBuffer());let s="";for(let i=0;i<bytes.length;i+=8192)s+=String.fromCharCode(...bytes.subarray(i,i+8192));return btoa(s);};
 function parsePhotos(d){if(!Array.isArray(d?.photos)||d.photos.length>12)throw Error("unavailable");return d.photos.map(p=>{if(typeof p.id!=="string"||typeof p.caption!=="string"||typeof p.image!=="string"||p.image.length>53336)throw Error("unavailable");return {id:p.id,caption:p.caption,blob:new Blob([Uint8Array.from(atob(p.image),x=>x.charCodeAt(0))],{type:"image/jpeg"})};});}
 async function request(b,credential){const r=await fetch("/api/gallery",{method:"POST",headers:{"Content-Type":"application/json"},cache:"no-store",body:JSON.stringify({...b,recoveryToken:credential})});const d=await r.json();if(!r.ok)throw Error(d.error||"unavailable");return parsePhotos(d);}
 function updateForm(){
  form.hidden=!expanded;const toggle=$("photo-toggle");toggle.textContent=remote&&!loaded?T("Bandyti dar kartą","Retry"):expanded?T("Užverti","Close"):T("+ Pridėti nuotrauką","+ Add photo");toggle.setAttribute("aria-expanded",String(expanded));toggle.disabled=busy||(!expanded&&loaded&&items.length>=12);
  $("photo-file").hidden=!!editing;$("photo-file").required=!editing;$("photo-file-label").hidden=!!editing;
  $("photo-cancel").textContent=T("Atšaukti","Cancel");$("photo-cancel").disabled=busy;
  $("photo-add").textContent=editing?T("Išsaugoti","Save"):T("Pridėti nuotrauką","Add photo");$("photo-add").disabled=busy||(!editing&&items.length>=12);
  $("photo-caption").disabled=busy;$("photo-file").disabled=busy;
 }
 function closeForm(){expanded=false;editing=null;pending=null;form.reset();updateForm();}
 $("photo-toggle").onclick=()=>{if(!enabled||busy)return;if(remote&&!loaded){void load();return;}if(expanded){closeForm();status.textContent="";}else{expanded=true;editing=null;status.textContent="";updateForm();$("photo-file").focus();}};
 $("photo-cancel").onclick=()=>{if(busy)return;closeForm();status.textContent="";$("photo-toggle").focus();};
 $("photo-file").onchange=()=>{pending=null;};
 function render(){
  el.hidden=!enabled;if(!enabled)return;
  $("photo-title").textContent=T("FOTO AKIMIRKOS","PHOTO MOMENTS");
  $("photo-note").textContent=demoMode?T("DEMO · tik šiame lange.","DEMO · this tab only."):remote?(shared?T("Vieša galerija. Visos nuotraukos ir aprašymai matomi viešame profilyje. Nekelk kitų žmonių nuotraukų be leidimo ar asmens duomenų.","Public gallery. All photos and captions appear on your public profile. Do not share others’ photos without permission or personal details."):T("Privati galerija. Nuotraukos matomos tik tau, kol neįjungsi viso profilio viešinimo.","Private gallery. Only you can see your photos until you enable full public profile sharing.")):T("Privati vietinė peržiūra · dingsta perkrovus puslapį.","Private local preview · disappears on reload.");
  $("photo-file-label").textContent=T("Pasirink nuotrauką","Choose photo");$("photo-caption-label").textContent=T("Trumpas aprašymas","Short caption");
  updateForm();const left=grid.scrollLeft;grid.replaceChildren();grid.tabIndex=0;grid.setAttribute("aria-label",T("Nuotraukos, slinkti į šonus","Photos, scroll horizontally"));
  if(demoMode){const sample=node("article",null,"photo-card"),image=node("img");image.src="/assets/photos/trap/trap-gameplay.webp";image.alt=T("Demonstracinė TRAP akimirka","Demo TRAP moment");const reaction=node("button","☀ "+(liked?1:0)+" "+T("Saulių","Suns")+" · DEMO");reaction.type="button";reaction.onclick=()=>{liked=!liked;render();};sample.append(globalThis.TrapPhotoViewer?.attach(image,T("Demonstracinė TRAP akimirka","Demo TRAP moment"),lt?"lt":"en")||image,node("p",T("Pavyzdinė klubo akimirka","Sample club moment")),reaction);grid.append(sample);}
  for(const p of items){const card=node("article",null,"photo-card"),canvas=node("canvas");canvas.setAttribute("role","img");canvas.setAttribute("aria-label",p.caption||T("Nuotrauka","Photo"));void paint(canvas,p.blob);
   const actions=node("div",null,"photo-card-actions"),edit=node("button",T("Keisti","Edit")),del=node("button",T("Pašalinti","Remove"));edit.type=del.type="button";edit.disabled=del.disabled=busy;
   edit.onclick=()=>{if(busy)return;closeForm();editing=p.id;expanded=true;$("photo-caption").value=p.caption;status.textContent="";updateForm();$("photo-caption").focus();};
   del.onclick=()=>{if(busy||!confirm(T("Pašalinti šią nuotrauką?","Remove this photo?")))return;void change({action:"remove",id:p.id});};
   actions.append(edit,del);card.append(globalThis.TrapPhotoViewer?.attach(canvas,p.caption,lt?"lt":"en")||canvas,node("p",p.caption),...(demoMode?[node("p","☀ 0 "+T("Saulių","Suns"))]:[]),actions);grid.append(card);
  }
  grid.scrollLeft=left;
 }
 async function load(){if(!enabled||!remote||busy)return;const g=epoch,credential=token;busy=true;status.textContent=T("Kraunama…","Loading…");updateForm();
  try{const rows=await request({action:"list"},credential);if(g!==epoch)return;items=rows;loaded=true;status.textContent="";}
  catch{if(g===epoch){loaded=false;status.textContent=T("Galerija nepasiekiama. Bandyk dar kartą.","Gallery unavailable. Try again.");}}
  finally{if(g===epoch){busy=false;render();}}
 }
 async function change(b){
  if(busy||!enabled)return;const g=epoch,credential=token;busy=true;updateForm();
  try{if(remote){const rows=await request(b,credential);if(g!==epoch)return;items=rows;}
   else if(b.action==="remove")items=items.filter(x=>x.id!==b.id);
   else if(b.action==="edit")items=items.map(x=>x.id===b.id?{...x,caption:b.caption}:x);
   if(g===epoch){if(editing===b.id)closeForm();status.textContent=b.action==="remove"?T("Nuotrauka pašalinta.","Photo removed."):T("Išsaugota.","Saved.");}
  }catch{if(g===epoch)status.textContent=T("Nepavyko išsaugoti. Bandyk dar kartą.","Could not save. Try again.");}
  finally{if(g===epoch){busy=false;render();}}
 }
 form.onsubmit=async e=>{
  e.preventDefault();if(!enabled||!expanded||busy||(remote&&!loaded))return;
  const caption=$("photo-caption").value.trim().slice(0,160);
  if(editing){await change({action:"edit",id:editing,caption});return;}
  if(items.length>=12)return;const file=$("photo-file").files[0];if(!file)return;
  const g=epoch,credential=token;busy=true;status.textContent=T("Išsaugoma…","Saving…");updateForm();
  try{
   if(!pending||pending.file!==file||pending.caption!==caption){const p=await TrapPhotoResizer.resize(file);if(g!==epoch)return;const image=remote?await to64(p.blob):null;if(g!==epoch)return;pending={...p,file,caption,id:crypto.randomUUID(),image};}
   const p=pending;
   if(remote){const rows=await request({action:"add",id:p.id,caption:p.caption,image:p.image},credential);if(g!==epoch)return;items=rows;}
   else items.unshift({id:p.id,blob:p.blob,caption:p.caption});
   if(g===epoch){closeForm();status.textContent=T("Nuotrauka pridėta.","Photo added.");}
  }catch(err){if(g===epoch)status.textContent=err.message==="photo_limit"?T("Pasiekta 12 nuotraukų riba.","12-photo limit reached."):T("Nepavyko išsaugoti nuotraukos. Bandyk dar kartą.","Could not save photo. Try again.");}
  finally{if(g===epoch){busy=false;render();if(!expanded)$("photo-toggle").focus();}}
 };
 globalThis.TrapPhotoDemo={sync(c){
  const nextRemote=!!(c.enabled&&!c.demo&&c.restricted&&c.credential),key=c.enabled?(c.demo?"demo":c.owner??null):null,nextToken=nextRemote?c.credential:null;
  const changed=key!==ownerKey||nextToken!==token||nextRemote!==remote;
  if(changed){ownerKey=key;token=nextToken;remote=nextRemote;epoch++;items=[];liked=false;expanded=false;editing=null;pending=null;busy=false;loaded=!remote;form.reset();status.textContent="";}
  enabled=!!key;demoMode=!!c.demo;shared=c.shared===true;lt=c.lang!=="en";render();if(changed&&enabled&&remote)void load();
 }};
 globalThis.TrapPhotoDemo.sync({enabled:!publicView&&(profileDemo||canEditProfile()&&(!profile?.clubMemberPilot||profile?.privateGalleryEnabled===true)),demo:profileDemo,owner:profile?.id,credential,restricted:profile?.restrictedPilot,shared:profile?.settings?.isPublic===true&&profile?.settings?.shareGallery===true,lang});
})();
