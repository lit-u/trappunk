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
 {no:3,demoId:"alpha",name:"TEST ALPHA",city:"PALANGA",avatar:demoPortrait(1,0),ownGun:true,scores:[25,24,23,25,24,22,25,24],demoFinals:[24,25]},
 {no:1,demoId:"bravo",name:"TEST BRAVO",city:"KLAIPEDA",avatar:demoPortrait(2,1),ownGun:false,scores:[24,23,25,22,24,24,23,25],demoFinals:[24,23]},
 {no:2,demoId:"charlie",name:"TEST LONG PLAYER NAME",city:"VILNIUS",ownGun:true,scores:[22,25,21,23,24,22,24,23],demoFinals:[null,null]},
 {no:4,demoId:"delta",name:"TEST DELTA",city:"KAUNAS",scores:[20,18,19,21,24,20,22,18],demoFinals:[null,null]}
]};
// Separate fictitious historical competitions. The demo registry key is not a real TF ID.
// Names and start numbers are not used to match people across events.
function archiveRow(demoId,no,scores){
 const {name,city,avatar,ownGun}=layoutFixture.rows.find(r=>r.demoId===demoId);
 return {demoId,no,name,city,avatar,ownGun,scores};
}
const demoArchive={
 "master-autumn":{name:"MASTER AUTUMN",preset:"H1C1",date:"2026-11-22",venue:"KLAIPEDA",series:4,rows:[
  archiveRow("alpha",2,[22,23,22,23]),archiveRow("bravo",4,[24,24,24,24]),archiveRow("delta",1,[14,13,15,10])]},
 "pro-open":{name:"PRO OPEN",preset:"H1C2",date:"2026-11-15",venue:"VILNIUS",series:2,rows:[
  archiveRow("alpha",7,[21,21]),archiveRow("bravo",2,[20,17]),archiveRow("charlie",1,[25,24])]},
 "fun-day":{name:"FUN DAY",preset:"H3C2",date:"2026-11-08",venue:"PALANGA",series:8,rows:[
  archiveRow("alpha",1,[25,25,25,24,24,24,24,24]),archiveRow("delta",2,[24,24,24,24,24,24,24,24])]},
 "fan-cup":{name:"FAN CUP",preset:"H2C2",date:"2026-10-30",venue:"KAUNAS",series:4,rows:[
  archiveRow("alpha",3,[23,22,23,22]),archiveRow("bravo",1,[24,22,24,21]),archiveRow("charlie",2,[21,20,19,22])]}
};
const archiveKey=layoutDemo&&Object.hasOwn(demoArchive,params.get("event"))?params.get("event"):null;
const demoFinals=layoutDemo&&!archiveKey;
const demoPresets=["MASTER","PRO","FAN","FUNNY"];
const demoCurrentRecord=()=>({...layoutFixture,name:skinData[validSkin($("skin").value)].name,preset:skinData[validSkin($("skin").value)].preset,date:"2026-11-29",venue:"PALANGA"});
const activePreset=()=>layoutDemo?(archiveKey?demoArchive[archiveKey].preset:demoCurrentRecord().preset):snapshot.preset;
const words={
 en:{title:"Competition results",intro:"Enter the view code shown on TF COMPETE.",demoIntro:"Design preview — choose a theme. All results and event information are fictitious.",skinLabel:"Design",demoVenue:"PALANGA · EXAMPLE VENUE",demoDate:"29 NOV 2026",demoPhoto:"Illustrative cover, not an event photograph",demoMark:"DEMO EVENT",demoNote:"TOT = S1–S8. Stars use the existing series thresholds. F1/F2 are examples only; no final ranking is calculated.",starNote:"Stars: event-local best only, not a permanent or Challenge ranking.",open:"Open event",sortLabel:"Sort:",rank:"Rank",no:"Player no.",refresh:"Refresh",share:"Copy link",note:"Provisional ranking until all series are complete. Equal totals share a place.",pos:"POS",num:"NO.",player:"PLAYER",city:"CITY",ownGun:"OWN",ownGunFull:"Own TFGUN",yes:"YES",tot:"TOTAL",done:"DONE",complete:"Complete",progress:"In progress",loading:"Loading…",error:"Could not refresh. Check the code or connection.",invalid:"Enter the 16-character view code.",copied:"Link copied.",copyError:"Copy the address from the browser.",updated:"Last sync",placeholder:"16-character code"},
 lt:{title:"Varžybų rezultatai",intro:"Įveskite TF COMPETE ekrane rodomą kodą.",demoIntro:"Dizaino maketas — pasirinkite stilių. Visi rezultatai ir renginio informacija išgalvoti.",skinLabel:"Dizainas",demoVenue:"PALANGA · PAVYZDINĖ VIETA",demoDate:"2026-11-29",demoPhoto:"Iliustracinis viršelis, ne renginio nuotrauka",demoMark:"RENGINIO MAKETAS",demoNote:"SUMA = S1–S8. Žvaigždės pagal esamas serijų ribas. F1/F2 – tik pavyzdys; finalo vietos neskaičiuojamos.",starNote:"Žvaigždės: tik šio renginio pasiekimai, ne nuolatinis ar Challenge reitingas.",open:"Atverti varžybas",sortLabel:"Rikiuoti:",rank:"Vieta",no:"Dalyvio nr.",refresh:"Atnaujinti",share:"Kopijuoti nuorodą",note:"Vietos preliminarios, kol nebaigtos visos serijos. Vienodos sumos – ta pati vieta.",pos:"VIETA",num:"NR.",player:"DALYVIS",city:"MIESTAS",ownGun:"SAVAS",ownGunFull:"Nuosavas TFGUN",yes:"TAIP",tot:"SUMA",done:"BAIGTA",complete:"Baigta",progress:"Vyksta",loading:"Kraunama…",error:"Nepavyko atnaujinti. Patikrinkite kodą arba ryšį.",invalid:"Įveskite 16 simbolių peržiūros kodą.",copied:"Nuoroda nukopijuota.",copyError:"Nukopijuokite adresą naršyklėje.",updated:"Paskutinis atnaujinimas",placeholder:"16 simbolių kodas"}
};
const cardWords={
 en:{title:"PLAYER CARD",close:"Close",open:"Open player card",start:"START NO.",own:"OWN TFGUN · YES",rank:"POSITION",total:"TOTAL",stars:"EVENT STARS",awards:"BEST EARNED STARS",history:"COMPETITION HISTORY",rating:"RATING",later:"Coming later",none:"—",incomplete:"History and permanent achievements are not connected yet.",notEarned:"Not earned",noHistory:"No other demo competitions",demoPhoto:"Illustrative portrait · DEMO",noPhoto:"No portrait",photo:"Stylized event portrait",note:"This event only. Permanent achievements and history require a verified participant profile.",demoNote:"Demo history and results are fictitious. Stars show the best achieved level per category, not a sum. Rating rules are not defined.",link:"Open results",back:"← Back to main demo",archiveIntro:"Fictitious archived competition — click a player to view profile history.",archiveNote:"Archived demonstration. All scores and event details are fictitious.",community:"Competition photos & community"},
 lt:{title:"DALYVIO KORTELĖ",close:"Uždaryti",open:"Atidaryti dalyvio kortelę",start:"STARTO NR.",own:"SAVAS TFGUN · TAIP",rank:"VIETA",total:"SUMA",stars:"RENGINIO ŽVAIGŽDĖS",awards:"PELNYTOS ŽVAIGŽDĖS",history:"VARŽYBŲ ISTORIJA",rating:"REITINGAS",later:"Vėliau",none:"—",incomplete:"Varžybų istorija ir nuolatinės žvaigždės dar nesusietos.",notEarned:"Nepelnyta",noHistory:"Kitų demonstracinių varžybų nėra",demoPhoto:"Iliustracinis portretas · DEMO",noPhoto:"Nėra portreto",photo:"Stilizuotas renginio portretas",note:"Tik šio renginio duomenys. Istorija ir nuolatiniai pasiekimai bus siejami su patvirtintu dalyvio profiliu.",demoNote:"Istorija ir rezultatai išgalvoti. Rodomas aukščiausias pasiektas kiekvienos kategorijos žvaigždžių lygis, ne jų suma. Reitingo taisyklės dar nenustatytos.",link:"Atidaryti rezultatus",back:"← Grįžti į pagrindinį maketą",archiveIntro:"Išgalvotos ankstesnės varžybos — paspauskite dalyvio vardą, kad peržiūrėtumėte istoriją.",archiveNote:"Ankstesnių varžybų demonstracija. Visi rezultatai ir renginio duomenys išgalvoti.",community:"Varžybų nuotraukos ir bendruomenė"}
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
function rankRows(rows){
 const ordered=rows.map(r=>({...r,total:r.scores.reduce((a,b)=>a+(b??0),0),done:r.scores.filter(x=>x!==null).length})).sort((a,b)=>b.total-a.total||a.no-b.no);
 let previous=-1,rank=0;ordered.forEach((r,i)=>{if(r.total!==previous)rank=i+1;previous=r.total;r.rank=r.done?rank:"—";});
 return ordered;
}
function demoRecords(demoId){
 // The synthetic permanent profile is stable even when the visual theme preview changes.
 const current={...layoutFixture,name:skinData.fan.name,preset:skinData.fan.preset,date:"2026-11-29",venue:"PALANGA"};
 const all=[["main",current],...Object.entries(demoArchive)];
 return all.flatMap(([key,event])=>{
  const r=rankRows(event.rows).find(r=>r.demoId===demoId);
  if(!r)return [];
  const complete=event.rows.every(p=>p.scores.length===event.series&&p.scores.every(v=>Number.isInteger(v)&&v>=0&&v<=25));
  return [{key,name:event.name,date:event.date,venue:event.venue,category:categoryFor(event.preset),rank:r.rank,total:r.total,max:event.series*25,stars:eventStars(r.scores),complete}];
 }).sort((a,b)=>b.date.localeCompare(a.date)||a.key.localeCompare(b.key));
}
function bestAwards(records){
 const best=Object.fromEntries(demoPresets.map(k=>[k,0]));
 for(const r of records)if(r.complete&&Object.hasOwn(best,r.category))best[r.category]=Math.max(best[r.category],r.stars);
 return best;
}
function demoLink(key){
 const qp=new URLSearchParams({demo:"layout",lang:$("lang").value});
 if(key!=="main")qp.set("event",key);else qp.set("skin","fan");
 return "results.html?"+qp.toString();
}
function cardText(parent,tag,value,cls=""){
 const e=document.createElement(tag);e.textContent=value;if(cls)e.className=cls;parent.append(e);return e;
}
function renderHistory(r){
 const t=cardLang(),awards=$("cardAwards"),history=$("cardHistory");
 $("cardAwardsTitle").textContent=t.awards;$("cardHistoryTitle").textContent=t.history;
 $("cardRatingTitle").textContent=t.rating;$("cardRatingState").textContent=t.later;
 awards.replaceChildren();history.replaceChildren();
 const records=layoutDemo?demoRecords(r.demoId):[];
 const best=layoutDemo?bestAwards(records):null;
 for(const category of demoPresets){
  const box=document.createElement("div");box.className="award";box.setAttribute("data-level",category);
  cardText(box,"span",category,"award-label");
  const n=best?.[category];
  const value=cardText(box,"span",n?"★".repeat(n):t.none,n?"award-stars":"award-empty");
  value.setAttribute("aria-label",n?category+" "+n+" / 5":layoutDemo?t.notEarned:t.incomplete);
  awards.append(box);
 }
 if(!layoutDemo){cardText(history,"p",t.incomplete,"card-empty");return;}
 const others=records.filter(x=>x.key!==(archiveKey||"main"));
 if(!others.length){cardText(history,"p",t.noHistory,"card-empty");return;}
 for(const e of others){
  const link=document.createElement("a");link.href=demoLink(e.key);link.className="history-row";link.setAttribute("aria-label",t.link+": "+e.name);
  const desc=document.createElement("div");
  cardText(desc,"span",e.name+" · DEMO","history-name");
  cardText(desc,"span",e.date+" · "+e.venue+" · "+e.category+" · "+t.rank+" "+e.rank,"history-details");
  const score=document.createElement("div");score.className="history-total";
  cardText(score,"strong",e.total+" / "+e.max);
  cardText(score,"small",e.stars?e.stars+"★":t.none,"history-star");
  link.append(desc,score);history.append(link);
 }
}
function renderCard(){
 if(selectedNo===null||!snapshot)return;
 const r=rankRows(snapshot.rows).find(r=>r.no===selectedNo);
 if(!r){closeCard();return;}
 const t=cardLang(),category=categoryFor(activePreset());
 $("cardTitle").textContent=t.title;$("cardClose").textContent=t.close;
 $("cardName").textContent=r.name;$("cardEvent").textContent=$("event").textContent;
 const av=r.avatar?portrait(r.avatar):null,photo=$("cardPhoto");photo.replaceChildren();
 if(av){photo.append(av);$("cardPhotoNote").textContent=layoutDemo?t.demoPhoto:t.photo;$("cardPhotoNote").hidden=false;}
 else{const initials=document.createElement("span");initials.className="card-initials";initials.textContent=r.name.trim().split(/ +/).slice(0,2).map(x=>x[0]||"").join("");photo.append(initials);$("cardPhotoNote").textContent=t.noPhoto;$("cardPhotoNote").hidden=false;}
 const meta=$("cardMeta");meta.replaceChildren();
 for(const [label,cls] of [[t.start+" "+r.no,""],[r.city||"",""],[r.ownGun===true?t.own:"","card-own"]])if(label){const e=document.createElement("span");e.textContent=label;e.className=cls;meta.append(e);}
 const metrics=$("cardMetrics");metrics.replaceChildren();
 cardMetric(metrics,t.rank,r.rank);cardMetric(metrics,t.total,r.total+" / "+snapshot.series*25);
 if(category){const stars=eventStars(r.scores);cardMetric(metrics,t.stars,stars?stars+"★":"—","star");}
 renderHistory(r);
 $("cardNote").textContent=layoutDemo?t.demoNote:t.note;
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
 const preset=activePreset();
 const category=categoryFor(preset);
 const skin=demoSkin?validSkin($("skin").value):validSkin(category.toLowerCase());
 document.documentElement.setAttribute("data-skin",skin);
 $("event").textContent=(demoSkin?(archiveKey?s.name:demoSkin.name)+" · DEMO":s.name)+(category?" — "+category:"");
 $("event").title=category?preset:"";$("result").setAttribute("data-category",category);
 $("eventCover").hidden=!demoSkin;$("eventMeta").hidden=!demoSkin;$("demoMark").hidden=!demoSkin;
 if(demoSkin){
  $("coverImage").src=demoSkin.photo;$("coverImage").alt=t.demoPhoto;
  $("coverCaption").textContent=t.demoPhoto;$("eventVenue").textContent=archiveKey?s.venue+" · DEMO":t.demoVenue;
  $("eventDate").textContent=archiveKey?s.date:t.demoDate;$("eventDate").dateTime=archiveKey?s.date:"2026-11-29";$("demoMark").textContent=t.demoMark;
 }
 $("note").textContent=layoutDemo?(archiveKey?cardLang().archiveNote:t.demoNote):t.note+(category?" "+t.starNote:"");
 const ordered=rankRows(s.rows);
 let completed=ordered.reduce((n,r)=>n+r.done,0),total=s.rows.length*s.series;
 $("progress").textContent=(completed===total?t.complete:t.progress)+" · "+completed+"/"+total;
 $("communityPhotos").textContent=cardLang().community;
 if($("sort").value==="no")ordered.sort((a,b)=>a.no-b.no);
 const h=document.createElement("tr");
 for(const [name,cls] of [[t.pos,"rank"],[t.ownGun,"ownership"],[t.num,""],[t.player,"player"],[t.city,"city"]]){const th=cell(h,"th",name,cls);if(cls==="ownership"){th.title=t.ownGunFull;th.setAttribute("aria-label",t.ownGunFull);}}
 for(let j=1;j<=s.series;j++)cell(h,"th","S"+j);
 cell(h,"th",t.tot);if(category)cell(h,"th","★","stars");if(demoFinals){cell(h,"th","F1","final final-first");cell(h,"th","F2","final");}else cell(h,"th",t.done);$("head").replaceChildren(h);
 const fragment=document.createDocumentFragment();
 for(const r of ordered){
  const tr=document.createElement("tr");cell(tr,"td",r.rank,"rank");cell(tr,"td",r.ownGun===true?t.yes:"","ownership");cell(tr,"td",r.no);
  const name=cell(tr,"td","","player");const button=document.createElement("button");button.type="button";button.className="player-card-link";button.setAttribute("aria-label",cardLang().open+": "+r.name);button.title=cardLang().open+": "+r.name;button.addEventListener("click",()=>openCard(r.no));if(r.avatar){const av=portrait(r.avatar);if(av)button.append(av);}const label=document.createElement("span");label.className="player-name";label.textContent=r.name;button.append(label);name.append(button);
  cell(tr,"td",r.city||"—",r.city?"city":"city missing");
  for(const v of r.scores)cell(tr,"td",v===null?"—":v,v===25?"perfect":v===24?"near":v===null?"missing":"");
  cell(tr,"td",r.total,"total");if(category){const stars=eventStars(r.scores);cell(tr,"td",stars?stars+"★":"","stars");}if(demoFinals){for(let i=0;i<2;i++){const v=r.demoFinals[i];cell(tr,"td",v===null?"":v,"final "+(i===0?"final-first ":"")+(v===25?"perfect":v===24?"near":""));}}else cell(tr,"td",r.done+"/"+s.series);fragment.append(tr);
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
function language(){const t=lang();document.documentElement.lang=$("lang").value;for(const id of ["title","intro","open","sortLabel","refresh","share","note"])$(id).textContent=t[id];$("sort").options[0].textContent=t.rank;$("sort").options[1].textContent=t.no;$("code").placeholder=t.placeholder;if(layoutDemo){$("intro").textContent=archiveKey?cardLang().archiveIntro:t.demoIntro;$("note").textContent=archiveKey?cardLang().archiveNote:t.demoNote;$("demoBack").hidden=!archiveKey;$("demoBack").textContent=cardLang().back;$("demoBack").href=demoLink("main");$("skinLabel").textContent=t.skinLabel;}render();}
$("form").addEventListener("submit",e=>{e.preventDefault();selectCode($("code").value);});
$("skin").addEventListener("change",()=>{if(layoutDemo)render();});
$("lang").addEventListener("change",language);$("sort").addEventListener("change",render);$("refresh").addEventListener("click",()=>refresh(true));
$("share").addEventListener("click",async()=>{try{await navigator.clipboard.writeText(location.origin+location.pathname+"#"+code);$("status").textContent=lang().copied;}catch{$("status").textContent=lang().copyError;}});
if(new URLSearchParams(location.search).get("lang")==="lt")$("lang").value="lt";
if(layoutDemo){snapshot=archiveKey?demoArchive[archiveKey]:layoutFixture;$("skinTools").hidden=!!archiveKey;$("skin").value=archiveKey?categoryFor(snapshot.preset).toLowerCase():validSkin(params.get("skin"));$("form").hidden=true;$("refresh").hidden=true;$("share").hidden=true;language();}else{language();if(location.hash.length===17)selectCode(location.hash.slice(1));setInterval(()=>{if(!document.hidden)refresh();},30000);}


