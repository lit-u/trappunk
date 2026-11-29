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
// Illustrative portraits only; no camera frames, no real participant image.
function demoPortrait(palette,style){
 const bytes=new Uint8Array(1024);
 for(let y=0;y<64;y++)for(let x=0;x<64;x++){
  const head=((x-32)/16)**2+((y-25)/19)**2<1;
  const hair=head&&(y<14+(style===1?Math.max(0,Math.sin(x*.22)*5):0)||x<19||x>45&&y<29);
  const shoulders=((x-32)/29)**2+((y-67)/26)**2<1;
  const eyes=y>=25&&y<=27&&((x>=23&&x<=27)||(x>=37&&x<=41));
  const mouth=y===36&&x>=28&&x<=36;
  const tone=hair||eyes||mouth?0:head?2:shoulders?1:0;
  const i=y*64+x;bytes[i>>2]|=tone<<((i%4)*2);
 }
 return {palette,mask:Array.from(bytes,b=>b.toString(16).padStart(2,"0")).join("")};
}
const layoutFixture={name:"TRAPFAN CUP · DEMO",preset:"H2C1",series:8,rows:[
 {no:3,name:"TEST ALPHA",city:"PALANGA",avatar:demoPortrait(1,0),ownGun:true,scores:[25,24,23,25,24,22,25,24],demoFinals:[24,25]},
 {no:1,name:"TEST BRAVO",city:"KLAIPEDA",avatar:demoPortrait(2,1),ownGun:false,scores:[24,23,25,22,24,24,23,25],demoFinals:[24,23]},
 {no:2,name:"TEST LONG PLAYER NAME",city:"VILNIUS",ownGun:true,scores:[22,25,21,23,24,22,24,23],demoFinals:[null,null]},
 {no:4,name:"TEST DELTA",city:"KAUNAS",scores:[20,18,19,21,24,20,22,18],demoFinals:[null,null]}
]};
const words={
 en:{title:"Competition results",intro:"Enter the view code shown on TF COMPETE.",demoIntro:"Design preview — choose a theme. All results and event information are fictitious.",skinLabel:"Design",demoVenue:"PALANGA · EXAMPLE VENUE",demoDate:"29 NOV 2026",demoPhoto:"Illustrative cover, not an event photograph",demoMark:"DEMO EVENT",demoNote:"TOT = S1–S8. Stars use the existing series thresholds. F1/F2 are examples only; no final ranking is calculated.",starNote:"Stars: event-local best only, not a permanent or Challenge ranking.",open:"Open event",sortLabel:"Sort:",rank:"Rank",no:"Player no.",refresh:"Refresh",share:"Copy link",note:"Provisional ranking until all series are complete. Equal totals share a place.",pos:"POS",num:"NO.",player:"PLAYER",city:"CITY",ownGun:"OWN",ownGunFull:"Own TFGUN",yes:"YES",tot:"TOTAL",done:"DONE",complete:"Complete",progress:"In progress",loading:"Loading…",error:"Could not refresh. Check the code or connection.",invalid:"Enter the 16-character view code.",copied:"Link copied.",copyError:"Copy the address from the browser.",updated:"Last sync",placeholder:"16-character code"},
 lt:{title:"Varžybų rezultatai",intro:"Įveskite TF COMPETE ekrane rodomą kodą.",demoIntro:"Dizaino maketas — pasirinkite stilių. Visi rezultatai ir renginio informacija išgalvoti.",skinLabel:"Dizainas",demoVenue:"PALANGA · PAVYZDINĖ VIETA",demoDate:"2026-11-29",demoPhoto:"Iliustracinis viršelis, ne renginio nuotrauka",demoMark:"RENGINIO MAKETAS",demoNote:"SUMA = S1–S8. Žvaigždės pagal esamas serijų ribas. F1/F2 – tik pavyzdys; finalo vietos neskaičiuojamos.",starNote:"Žvaigždės: tik šio renginio pasiekimai, ne nuolatinis ar Challenge reitingas.",open:"Atverti varžybas",sortLabel:"Rikiuoti:",rank:"Vieta",no:"Dalyvio nr.",refresh:"Atnaujinti",share:"Kopijuoti nuorodą",note:"Vietos preliminarios, kol nebaigtos visos serijos. Vienodos sumos – ta pati vieta.",pos:"VIETA",num:"NR.",player:"DALYVIS",city:"MIESTAS",ownGun:"SAVAS",ownGunFull:"Nuosavas TFGUN",yes:"TAIP",tot:"SUMA",done:"BAIGTA",complete:"Baigta",progress:"Vyksta",loading:"Kraunama…",error:"Nepavyko atnaujinti. Patikrinkite kodą arba ryšį.",invalid:"Įveskite 16 simbolių peržiūros kodą.",copied:"Nuoroda nukopijuota.",copyError:"Nukopijuokite adresą naršyklėje.",updated:"Paskutinis atnaujinimas",placeholder:"16 simbolių kodas"}
};
const cardWords={
 en:{title:"PLAYER CARD",close:"Close",open:"Open player card",start:"START NO.",own:"OWN TFGUN · YES",series:"SERIES",finals:"FINALS · DEMO",done:"SERIES DONE",rank:"POSITION",total:"TOTAL",stars:"EVENT STARS",demoPhoto:"Illustrative portrait · DEMO",noPhoto:"No portrait",photo:"Stylized event portrait",note:"Only this event's results. Event stars are not a permanent player ranking.",legacyNote:"Only this event's results. Permanent player ranking not available.",demoNote:"Fictitious player, scores and illustrative portrait. No actual registration."},
 lt:{title:"DALYVIO KORTELĖ",close:"Uždaryti",open:"Atidaryti dalyvio kortelę",start:"STARTO NR.",own:"SAVAS TFGUN · TAIP",series:"SERIJOS",finals:"FINALAI · DEMO",done:"BAIGTA SERIJŲ",rank:"VIETA",total:"SUMA",stars:"RENGINIO ŽVAIGŽDĖS",demoPhoto:"Iliustracinis portretas · DEMO",noPhoto:"Nėra portreto",photo:"Stilizuotas renginio portretas",note:"Tik šio renginio rezultatai. Renginio žvaigždės nėra nuolatinis dalyvio reitingas.",legacyNote:"Tik šio renginio rezultatai. Nuolatinis dalyvio reitingas neskaičiuojamas.",demoNote:"Išgalvotas dalyvis, rezultatai ir iliustracinis portretas. Ne tikra registracija."}
};
const cardLang=()=>cardWords[$("lang").value]||cardWords.en;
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
let code="", snapshot=null,seq=0,busy=false,selectedNo=null;
const lang=()=>words[$("lang").value]||words.en;
function cell(tr,tag,value,cls){const el=document.createElement(tag);el.textContent=value;if(cls)el.className=cls;tr.append(el);return el;}
function portrait(a){
 const c=document.createElement("canvas");c.width=c.height=64;c.setAttribute("aria-hidden","true");
 const ctx=c.getContext("2d");const palette=palettes[a.palette];if(!ctx||!palette||!/^[0-9a-f]{2048}$/.test(a.mask))return null;const im=ctx.createImageData(64,64);
 for(let i=0;i<4096;i++){let byte=parseInt(a.mask.slice((i>>2)*2,(i>>2)*2+2),16),v=palette[(byte>>((i%4)*2))&3];if(v===undefined)return null;im.data[i*4]=v>>16;im.data[i*4+1]=(v>>8)&255;im.data[i*4+2]=v&255;im.data[i*4+3]=255;}
 ctx.putImageData(im,0,0);return c;
}
function closeCard(){
 const dialog=$("playerCard");selectedNo=null;
 if(dialog.open)dialog.close();
}
function cardMetric(parent,label,value,cls=""){
 const div=document.createElement("div");div.className="card-metric"+(cls?" "+cls:"");
 const small=document.createElement("small");small.textContent=label;const strong=document.createElement("strong");strong.textContent=value;div.append(small,strong);parent.append(div);
}
function cardScore(parent,label,score,final=false){
 const div=document.createElement("div");div.className="card-score"+(score===25?" perfect":score===24?" near":"")+(final?" final":"");
 const small=document.createElement("small");small.textContent=label;const strong=document.createElement("strong");strong.textContent=score===null?"—":score;div.append(small,strong);parent.append(div);
}
function rankRows(rows){
 const ordered=rows.map(r=>({...r,total:r.scores.reduce((a,b)=>a+(b??0),0),done:r.scores.filter(x=>x!==null).length})).sort((a,b)=>b.total-a.total||a.no-b.no);
 let previous=-1,rank=0;ordered.forEach((r,i)=>{if(r.total!==previous)rank=i+1;previous=r.total;r.rank=r.done?rank:"—";});
 return ordered;
}
function renderCard(){
 if(selectedNo===null||!snapshot)return;
 const r=rankRows(snapshot.rows).find(r=>r.no===selectedNo);
 if(!r){closeCard();return;}
 const t=cardLang(),category=categoryFor(layoutDemo?skinData[validSkin($("skin").value)].preset:snapshot.preset);
 $("cardTitle").textContent=t.title;$("cardClose").textContent=t.close;
 $("cardName").textContent=r.name;$("cardEvent").textContent=$("event").textContent;
 const av=r.avatar?portrait(r.avatar):null,photo=$("cardPhoto");photo.replaceChildren();
 if(av){photo.append(av);$("cardPhotoNote").textContent=layoutDemo?t.demoPhoto:t.photo;$("cardPhotoNote").hidden=false;}
 else{const initials=document.createElement("span");initials.className="card-initials";initials.textContent=r.name.trim().split(/ +/).slice(0,2).map(x=>x[0]||"").join("");photo.append(initials);$("cardPhotoNote").textContent=t.noPhoto;$("cardPhotoNote").hidden=false;}
 const meta=$("cardMeta");meta.replaceChildren();
 for(const [label,cls] of [[t.start+" "+r.no,""],[r.city||"",""],[r.ownGun===true?t.own:"","card-own"]])if(label){const e=document.createElement("span");e.textContent=label;e.className=cls;meta.append(e);}
 const metrics=$("cardMetrics");metrics.replaceChildren();
 cardMetric(metrics,t.rank,r.rank);cardMetric(metrics,t.total,r.total+" / "+snapshot.series*25);cardMetric(metrics,t.done,r.done+"/"+snapshot.series);
 if(category){const stars=eventStars(r.scores);cardMetric(metrics,t.stars,stars?stars+"★":"—","star");}
 $("cardSeriesTitle").textContent=t.series;const series=$("cardSeries");series.replaceChildren();r.scores.forEach((v,i)=>cardScore(series,"S"+(i+1),v));
 $("cardFinalsSection").hidden=!layoutDemo;
 if(layoutDemo){$("cardFinalsTitle").textContent=t.finals;const finals=$("cardFinals");finals.replaceChildren();r.demoFinals.forEach((v,i)=>cardScore(finals,"F"+(i+1),v,true));}
 $("cardNote").textContent=layoutDemo?t.demoNote:category?t.note:t.legacyNote;
}
function openCard(no){
 selectedNo=no;renderCard();const dialog=$("playerCard");
 if(selectedNo!==null&&!dialog.open)dialog.showModal();
}
$("cardClose").addEventListener("click",closeCard);
$("playerCard").addEventListener("close",()=>{selectedNo=null;});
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
 const ordered=rankRows(s.rows);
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
  const name=cell(tr,"td","","player");const button=document.createElement("button");button.type="button";button.className="player-card-link";button.setAttribute("aria-label",cardLang().open+": "+r.name);button.title=cardLang().open+": "+r.name;button.addEventListener("click",()=>openCard(r.no));if(r.avatar){const av=portrait(r.avatar);if(av)button.append(av);}const label=document.createElement("span");label.className="player-name";label.textContent=r.name;button.append(label);name.append(button);
  cell(tr,"td",r.city||"—",r.city?"city":"city missing");
  for(const v of r.scores)cell(tr,"td",v===null?"—":v,v===25?"perfect":v===24?"near":v===null?"missing":"");
  cell(tr,"td",r.total,"total");if(category){const stars=eventStars(r.scores);cell(tr,"td",stars?stars+"★":"","stars");}if(layoutDemo){for(let i=0;i<2;i++){const v=r.demoFinals[i];cell(tr,"td",v===null?"":v,"final "+(i===0?"final-first ":"")+(v===25?"perfect":v===24?"near":""));}}else cell(tr,"td",r.done+"/"+s.series);fragment.append(tr);
 }
 $("rows").replaceChildren(fragment);
 $("updated").textContent=layoutDemo?"":t.updated+": "+new Date(s.updatedAt).toLocaleString($("lang").value);
 $("result").hidden=false;
 updatePinnedWidth();
 renderCard();
}
async function refresh(force=false){
 if(!code||busy)return;busy=true;const n=++seq;const requested=code;if(force||!snapshot)$("status").textContent=lang().loading;
 try{const response=await fetch("/api/compete-sync?"+new URLSearchParams({code:requested}),{cache:"no-store",signal:AbortSignal.timeout(12000)});
 if(!response.ok)throw Error("request");const data=await response.json();if(n!==seq)return;snapshot=data;render();$("status").textContent="";
 }catch(e){if(n===seq)$("status").textContent=lang().error;}finally{if(n===seq)busy=false;}
}
function selectCode(value){
 const v=value.trim().toLowerCase();if(!/^[0-9a-f]{16}$/.test(v)){$("status").textContent=lang().invalid;return;}
 if(v!==code){closeCard();seq++;busy=false;code=v;snapshot=null;$("result").hidden=true;}
 $("code").value=v;history.replaceState(null,"","#"+v);refresh(true);
}
function language(){const t=lang();document.documentElement.lang=$("lang").value;for(const id of ["title","intro","open","sortLabel","refresh","share","note"])$(id).textContent=t[id];$("sort").options[0].textContent=t.rank;$("sort").options[1].textContent=t.no;$("code").placeholder=t.placeholder;if(layoutDemo){$("intro").textContent=t.demoIntro;$("note").textContent=t.demoNote;$("skinLabel").textContent=t.skinLabel;}render();}
$("form").addEventListener("submit",e=>{e.preventDefault();selectCode($("code").value);});
$("skin").addEventListener("change",()=>{if(layoutDemo)render();});
$("lang").addEventListener("change",language);$("sort").addEventListener("change",render);$("refresh").addEventListener("click",()=>refresh(true));
$("share").addEventListener("click",async()=>{try{await navigator.clipboard.writeText(location.origin+location.pathname+"#"+code);$("status").textContent=lang().copied;}catch{$("status").textContent=lang().copyError;}});
if(new URLSearchParams(location.search).get("lang")==="lt")$("lang").value="lt";
if(layoutDemo){snapshot=layoutFixture;$("skinTools").hidden=false;$("skin").value=validSkin(params.get("skin"));$("form").hidden=true;$("refresh").hidden=true;$("share").hidden=true;language();}else{language();if(location.hash.length===17)selectCode(location.hash.slice(1));setInterval(()=>{if(!document.hidden)refresh();},30000);}

