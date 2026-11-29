"use strict";
const $=id=>document.getElementById(id);
const params=new URLSearchParams(location.search);
const layoutDemo=params.get("demo")==="layout";
const skinData={
 master:{preset:"H1C1",name:"MASTER OPEN",photo:"assets/start-banner.webp"},
 pro:{preset:"H1C2",name:"PRO CUP",photo:"assets/photos/trap/trap-gameplay.webp"},
 fan:{preset:"H2C1",name:"TRAPFAN CUP",photo:"assets/photos/home/home-hero-blue.webp"},
 funny:{preset:"H3C2",name:"FUN DAY",photo:"assets/trappunk-screen-trap.png"},
 kids:{preset:"H3C2",name:"JUNIOR CUP",photo:"assets/photos/home/home-hero-blue.webp"}
};
const validSkin=value=>Object.hasOwn(skinData,value)?value:"fan";
// Visual fixture only. Never infer final rounds from the live series count.
const layoutFixture={name:"TRAPFAN CUP · DEMO",preset:"H2C1",series:8,rows:[
 {no:3,name:"TEST ALPHA",city:"PALANGA",ownGun:true,scores:[25,24,23,25,24,22,25,24],demoFinals:[24,25]},
 {no:1,name:"TEST BRAVO",city:"KLAIPEDA",ownGun:false,scores:[24,23,25,22,24,24,23,25],demoFinals:[24,23]},
 {no:2,name:"TEST LONG PLAYER NAME",city:"VILNIUS",ownGun:true,scores:[22,25,21,23,24,22,24,23],demoFinals:[null,null]},
 {no:4,name:"TEST DELTA",city:"KAUNAS",scores:[20,18,19,21,24,20,22,18],demoFinals:[null,null]}
]};
const words={
 en:{title:"Competition results",intro:"Enter the view code shown on TF COMPETE.",demoIntro:"Design preview — choose a theme. All results and event information are fictitious.",skinLabel:"Design",demoVenue:"PALANGA · EXAMPLE VENUE",demoDate:"29 NOV 2026",demoPhoto:"Illustrative cover, not an event photograph",demoMark:"DEMO EVENT",demoNote:"TOT = S1–S8. Stars use the existing series thresholds. F1/F2 are examples only; no final ranking is calculated.",starNote:"Stars: event-local best only, not a permanent or Challenge ranking.",open:"Open event",sortLabel:"Sort:",rank:"Rank",no:"Player no.",refresh:"Refresh",share:"Copy link",note:"Provisional ranking until all series are complete. Equal totals share a place.",pos:"POS",num:"NO.",player:"PLAYER",city:"CITY",ownGun:"OWN",ownGunFull:"Own TFGUN",yes:"YES",tot:"TOTAL",done:"DONE",complete:"Complete",progress:"In progress",loading:"Loading…",error:"Could not refresh. Check the code or connection.",invalid:"Enter the 16-character view code.",copied:"Link copied.",copyError:"Copy the address from the browser.",updated:"Last sync",placeholder:"16-character code"},
 lt:{title:"Varžybų rezultatai",intro:"Įveskite TF COMPETE ekrane rodomą kodą.",demoIntro:"Dizaino maketas — pasirinkite stilių. Visi rezultatai ir renginio informacija išgalvoti.",skinLabel:"Dizainas",demoVenue:"PALANGA · PAVYZDINĖ VIETA",demoDate:"2026-11-29",demoPhoto:"Iliustracinis viršelis, ne renginio nuotrauka",demoMark:"RENGINIO MAKETAS",demoNote:"SUMA = S1–S8. Žvaigždės pagal esamas serijų ribas. F1/F2 – tik pavyzdys; finalo vietos neskaičiuojamos.",starNote:"Žvaigždės: tik šio renginio pasiekimai, ne nuolatinis ar Challenge reitingas.",open:"Atverti varžybas",sortLabel:"Rikiuoti:",rank:"Vieta",no:"Dalyvio nr.",refresh:"Atnaujinti",share:"Kopijuoti nuorodą",note:"Vietos preliminarios, kol nebaigtos visos serijos. Vienodos sumos – ta pati vieta.",pos:"VIETA",num:"NR.",player:"DALYVIS",city:"MIESTAS",ownGun:"SAVAS",ownGunFull:"Nuosavas TFGUN",yes:"TAIP",tot:"SUMA",done:"BAIGTA",complete:"Baigta",progress:"Vyksta",loading:"Kraunama…",error:"Nepavyko atnaujinti. Patikrinkite kodą arba ryšį.",invalid:"Įveskite 16 simbolių peržiūros kodą.",copied:"Nuoroda nukopijuota.",copyError:"Nukopijuokite adresą naršyklėje.",updated:"Paskutinis atnaujinimas",placeholder:"16 simbolių kodas"}
};
// PR128 classification and PR130 achievement thresholds. Event-local best only.
function categoryFor(preset){
 return /^H[1-3]C[1-2]$/.test(preset||"")?(preset==="H1C1"?"MASTER":preset==="H1C2"?"PRO":preset[1]==="2"?"FAN":"FUNNY"):"";
}
function eventStars(scores){
 let best=0;
 for(let i=0;i<scores.length;i++){
  let sum=0;
  for(let n=1;n<=8&&n<=i+1;n++){
   const v=scores[i+1-n];if(!Number.isInteger(v)||v<0||v>25)break;
   sum+=v;
   const level=n===8&&sum>=195?5:(n===4&&sum>=96)||(n===6&&sum>=143)||(n===8&&sum>=190)?4:(n===4&&sum>=90)||(n===6&&sum>=134)?3:n===2&&sum>=42?2:n===1&&sum>=16?1:0;
   best=Math.max(best,level);
  }
 }
 return best;
}
const palettes=[[0x17243d,0xe56b42,0xffdf9b],[0x172e43,0x168d9d,0xf2d66e],[0x352043,0xc4518b,0xffcfb1],[0x183626,0x63a85d,0xf4e7a1],[0x252441,0x7763cf,0xbde9f0],[0x3e2521,0xd77e35,0xffecba],[0x233043,0x4488e0,0xf5ce93],[0x39273a,0xe05d68,0xffe2ca],[0x172f38,0x35a89b,0xffd6e7],[0x3b263d,0x9c77c5,0xf7dc76],[0x263427,0xa2ab43,0xffd4aa],[0x132f50,0xe47899,0xf4eada]];
let code="", snapshot=null,seq=0,busy=false;
const lang=()=>words[$("lang").value]||words.en;
function cell(tr,tag,value,cls){const el=document.createElement(tag);el.textContent=value;if(cls)el.className=cls;tr.append(el);return el;}
function portrait(a){
 const c=document.createElement("canvas");c.width=c.height=64;c.setAttribute("aria-hidden","true");
 const ctx=c.getContext("2d");const im=ctx.createImageData(64,64);const palette=palettes[a.palette];if(!palette||!/^[0-9a-f]{2048}$/.test(a.mask))return null;
 for(let i=0;i<4096;i++){let byte=parseInt(a.mask.slice((i>>2)*2,(i>>2)*2+2),16),v=palette[(byte>>((i%4)*2))&3];if(v===undefined)return null;im.data[i*4]=v>>16;im.data[i*4+1]=(v>>8)&255;im.data[i*4+2]=v&255;im.data[i*4+3]=255;}
 ctx.putImageData(im,0,0);return c;
}
function updatePinnedWidth(){const rank=$("head").querySelector("th.rank");if(rank){const w=rank.getBoundingClientRect().width;if(w>0)$("head").closest("table").style.setProperty("--rank-offset",w+"px");}}
window.addEventListener("resize",updatePinnedWidth);
function render(){
 if(!snapshot)return;
 const s=snapshot,t=lang();
 const demoSkin=layoutDemo?skinData[validSkin($("skin").value)]:null;
 const preset=demoSkin?demoSkin.preset:s.preset;
 const category=categoryFor(preset);
 const skin=demoSkin?validSkin($("skin").value):validSkin(category.toLowerCase());
 document.documentElement.setAttribute("data-skin",skin);
 $("event").textContent=(demoSkin?demoSkin.name+" · DEMO":s.name)+(category?" — "+category:"");
 $("event").title=category?preset:"";$("result").setAttribute("data-category",category);
 $("eventCover").hidden=!demoSkin;$("eventMeta").hidden=!demoSkin;$("demoMark").hidden=!demoSkin;
 if(demoSkin){
  $("coverImage").src=demoSkin.photo;$("coverImage").alt=t.demoPhoto;
  $("coverCaption").textContent=t.demoPhoto;$("eventVenue").textContent=t.demoVenue;
  $("eventDate").textContent=t.demoDate;$("demoMark").textContent=t.demoMark;
 }
 $("note").textContent=layoutDemo?t.demoNote:t.note+(category?" "+t.starNote:"");
 const ordered=s.rows.map(r=>({...r,total:r.scores.reduce((a,b)=>a+(b??0),0),done:r.scores.filter(x=>x!==null).length})).sort((a,b)=>b.total-a.total||a.no-b.no);
 let previous=-1,rank=0;ordered.forEach((r,i)=>{if(r.total!==previous)rank=i+1;previous=r.total;r.rank=r.done?rank:"—";});
 let completed=ordered.reduce((n,r)=>n+r.done,0),total=s.rows.length*s.series;
 $("progress").textContent=(completed===total?t.complete:t.progress)+" · "+completed+"/"+total;
 if($("sort").value==="no")ordered.sort((a,b)=>a.no-b.no);
 const h=document.createElement("tr");
 for(const [name,cls] of [[t.pos,"rank"],[t.ownGun,"ownership"],[t.num,""],[t.player,"player"],[t.city,"city"]]){const th=cell(h,"th",name,cls);if(cls==="ownership"){th.title=t.ownGunFull;th.setAttribute("aria-label",t.ownGunFull);}}
 for(let j=1;j<=s.series;j++)cell(h,"th","S"+j);
 cell(h,"th",t.tot);if(category)cell(h,"th","★","stars");if(layoutDemo){cell(h,"th","F1","final final-first");cell(h,"th","F2","final");}else cell(h,"th",t.done);$("head").replaceChildren(h);
 const fragment=document.createDocumentFragment();
 for(const r of ordered){
  const tr=document.createElement("tr");cell(tr,"td",r.rank,"rank");cell(tr,"td",r.ownGun===true?t.yes:"","ownership");cell(tr,"td",r.no);
  const name=cell(tr,"td","","player");const label=document.createElement("span");label.className="player-name";label.textContent=r.name;label.title=r.name;name.append(label);if(r.avatar){const av=portrait(r.avatar);if(av)name.prepend(av);}
  cell(tr,"td",r.city||"—",r.city?"city":"city missing");
  for(const v of r.scores)cell(tr,"td",v===null?"—":v,v===25?"perfect":v===24?"near":v===null?"missing":"");
  cell(tr,"td",r.total,"total");if(category){const stars=eventStars(r.scores);cell(tr,"td",stars?stars+"★":"","stars");}if(layoutDemo){for(let i=0;i<2;i++){const v=r.demoFinals[i];cell(tr,"td",v===null?"":v,"final "+(i===0?"final-first ":"")+(v===25?"perfect":v===24?"near":""));}}else cell(tr,"td",r.done+"/"+s.series);fragment.append(tr);
 }
 $("rows").replaceChildren(fragment);
 $("updated").textContent=layoutDemo?"":t.updated+": "+new Date(s.updatedAt).toLocaleString($("lang").value);
 $("result").hidden=false;
 updatePinnedWidth();
}
async function refresh(force=false){
 if(!code||busy)return;busy=true;const n=++seq;const requested=code;if(force||!snapshot)$("status").textContent=lang().loading;
 try{const response=await fetch("/api/compete-sync?"+new URLSearchParams({code:requested}),{cache:"no-store",signal:AbortSignal.timeout(12000)});
 if(!response.ok)throw Error("request");const data=await response.json();if(n!==seq)return;snapshot=data;render();$("status").textContent="";
 }catch(e){if(n===seq)$("status").textContent=lang().error;}finally{if(n===seq)busy=false;}
}
function selectCode(value){
 const v=value.trim().toLowerCase();if(!/^[0-9a-f]{16}$/.test(v)){$("status").textContent=lang().invalid;return;}
 if(v!==code){seq++;busy=false;code=v;snapshot=null;$("result").hidden=true;}
 $("code").value=v;history.replaceState(null,"","#"+v);refresh(true);
}
function language(){const t=lang();document.documentElement.lang=$("lang").value;for(const id of ["title","intro","open","sortLabel","refresh","share","note"])$(id).textContent=t[id];$("sort").options[0].textContent=t.rank;$("sort").options[1].textContent=t.no;$("code").placeholder=t.placeholder;if(layoutDemo){$("intro").textContent=t.demoIntro;$("note").textContent=t.demoNote;$("skinLabel").textContent=t.skinLabel;}render();}
$("form").addEventListener("submit",e=>{e.preventDefault();selectCode($("code").value);});
$("skin").addEventListener("change",()=>{if(layoutDemo)render();});
$("lang").addEventListener("change",language);$("sort").addEventListener("change",render);$("refresh").addEventListener("click",()=>refresh(true));
$("share").addEventListener("click",async()=>{try{await navigator.clipboard.writeText(location.origin+location.pathname+"#"+code);$("status").textContent=lang().copied;}catch{$("status").textContent=lang().copyError;}});
if(new URLSearchParams(location.search).get("lang")==="lt")$("lang").value="lt";
if(layoutDemo){snapshot=layoutFixture;$("skinTools").hidden=false;$("skin").value=validSkin(params.get("skin"));$("form").hidden=true;$("refresh").hidden=true;$("share").hidden=true;language();}else{language();if(location.hash.length===17)selectCode(location.hash.slice(1));setInterval(()=>{if(!document.hidden)refresh();},30000);}
