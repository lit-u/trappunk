/* Local-only profile demo. Nothing uploaded, no persistent storage. */
(()=>{"use strict";
 const $=id=>document.getElementById(id);
 const el=$("photo-gallery"),grid=$("photo-grid"),form=$("photo-form"),status=$("photo-status");
 let enabled=false,lt=true,busy=false,items=[],liked=false,demoMode=false,ownerKey=null,epoch=0;
 const T=(a,b)=>lt?a:b,node=(tag,text,cls)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n;};
 async function paint(canvas,blob){let image;try{image=await createImageBitmap(blob);canvas.width=image.width;canvas.height=image.height;canvas.getContext("2d").drawImage(image,0,0);}catch{canvas.hidden=true;}finally{image?.close();}}
 function render(){
  el.hidden=!enabled;if(!enabled)return;
  $("photo-title").textContent=T("FOTO AKIMIRKOS","PHOTO MOMENTS");
  $("photo-note").textContent=demoMode?T("DEMO · tik šiame lange. Iki 600 × 400, 40 KB. Originalas nesiunčiamas.","DEMO · this tab only. Up to 600 × 400, 40 KB. Original never uploaded."):T("Privati vietinė peržiūra · nuotraukos dingsta perkrovus puslapį. Iki 600 × 400, 40 KB. Į serverį nesiunčiama.","Private local preview · photos disappear on reload. Up to 600 × 400, 40 KB. Nothing uploaded.");
  $("photo-file-label").textContent=T("Pasirink nuotrauką","Choose photo");
  $("photo-caption-label").textContent=T("Trumpas aprašymas","Short caption");
  $("photo-add").textContent=T("Pridėti nuotrauką","Add photo");$("photo-add").disabled=busy||items.length>=12;
  grid.replaceChildren();
  if(demoMode){const sample=node("article",null,"photo-card"),image=node("img");
  image.src="/assets/photos/trap/trap-gameplay.webp";image.alt=T("Demonstracinė TRAP akimirka","Demo TRAP moment");
  const reaction=node("button","☀ "+(liked?1:0)+" "+T("Saulių","Suns")+" · DEMO");reaction.type="button";reaction.setAttribute("aria-pressed",String(liked));reaction.onclick=()=>{liked=!liked;render();};
  sample.append(image,node("p",T("Pavyzdinė klubo akimirka","Sample club moment")),reaction);grid.append(sample);}
  for(const p of items){const card=node("article",null,"photo-card"),canvas=node("canvas");canvas.setAttribute("role","img");canvas.setAttribute("aria-label",p.caption||T("Nuotrauka","Photo"));void paint(canvas,p.blob);
   const del=node("button",T("Pašalinti","Remove"));del.type="button";del.onclick=()=>{items=items.filter(x=>x!==p);render();};
   card.append(canvas,node("p",p.caption),node("p",p.width+" × "+p.height+" · "+(p.blob.size/1000).toFixed(1)+" KB"),...(demoMode?[node("p","☀ 0 "+T("Saulių","Suns"))]:[]),del);grid.append(card);
  }
 }
 form.onsubmit=async e=>{
  e.preventDefault();if(!enabled||busy||items.length>=12)return;
  let file=$("photo-file").files[0];if(!file)return;
  const g=epoch,caption=$("photo-caption").value.trim().slice(0,160);busy=true;$("photo-add").disabled=true;status.textContent=T("Mažinama…","Resizing…");
  try{const p=await TrapPhotoResizer.resize(file);if(enabled&&g===epoch){items.unshift({...p,caption});$("photo-caption").value="";status.textContent=T("Paruošta: ","Ready: ")+p.blob.size+" B";}}
  catch{if(g===epoch)status.textContent=T("Nepavyko atverti ar sumažinti. Pabandyk JPEG, PNG arba WebP (iki 40 MB).","Could not decode or resize. Try JPEG, PNG or WebP (up to 40 MB).");}
  finally{file=null;$("photo-file").value="";busy=false;render();}
 };
 globalThis.TrapPhotoDemo={sync(c){const key=c.enabled?(c.demo?"demo":c.owner??null):null;if(key!==ownerKey){ownerKey=key;epoch++;items=[];liked=false;status.textContent="";$("photo-caption").value="";$("photo-file").value="";}enabled=!!key;demoMode=!!c.demo;lt=c.lang!=="en";render();}};
 globalThis.TrapPhotoDemo.sync({enabled:!publicView&&(profileDemo||canEditProfile()),demo:profileDemo,owner:profile?.id,lang});
})();
