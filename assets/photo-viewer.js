"use strict";
(()=>{
 let active=null;
 const node=(tag,text,cls)=>{const e=document.createElement(tag);if(text!=null)e.textContent=text;if(cls)e.className=cls;return e};
 function close(){if(active){const d=active;active=null;d.close();d.remove()}}
 function open(source,caption,lang){if(source.hidden||!source.isConnected||source.tagName==="CANVAS"&&(!source.width||!source.height)||source.tagName==="IMG"&&!source.naturalWidth)return;close();
 const dialog=node("dialog",null,"tf-photo-viewer"),panel=node("div",null,"tf-photo-viewer-panel"),bar=node("div",null,"tf-photo-viewer-bar"),button=node("button",lang==="lt"?"Užverti ×":"Close ×");button.type="button";button.onclick=close;bar.append(button);
 const copy=node("canvas");copy.width=source.tagName==="IMG"?source.naturalWidth:source.width;copy.height=source.tagName==="IMG"?source.naturalHeight:source.height;const ctx=copy.getContext("2d");if(!ctx)return;ctx.drawImage(source,0,0);copy.setAttribute("role","img");copy.setAttribute("aria-label",caption||(lang==="lt"?"Nuotrauka":"Photo"));
 panel.append(bar,copy);if(caption)panel.append(node("p",caption));dialog.append(panel);dialog.setAttribute("aria-label",lang==="lt"?"Padidinta nuotrauka":"Enlarged photo");dialog.addEventListener("close",()=>{if(active===dialog)active=null;dialog.remove()});dialog.addEventListener("click",e=>{if(e.target===dialog)close()});document.body.append(dialog);active=dialog;dialog.showModal();button.focus();
 }
 function attach(source,caption,lang){if(!source)return source;const button=node("button",null,"tf-photo-zoom");button.type="button";button.setAttribute("aria-label",(lang==="lt"?"Padidinti nuotrauką":"Enlarge photo")+(caption?": "+caption:""));button.append(source);button.onclick=()=>open(source,caption,lang);return button}
 globalThis.TrapPhotoViewer=Object.freeze({attach,close});
})();