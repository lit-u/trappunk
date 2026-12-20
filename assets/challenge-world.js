(()=>{"use strict";
 const $=id=>document.getElementById(id),lt=window.tfLang==="lt",T=(a,b)=>lt?b:a,country=window.tfCountry||(s=>s);
 const tabs=["clubs","competitions","forest"];
 const demo=window.tfWorldDemo===true;
 if(!demo){
  const names={forest:T("GIFT CHAIN","DOVANŲ GRANDINĖ"),clubs:T("CLUBS","KLUBAI"),competitions:T("COMPETITIONS","VARŽYBOS")};
  const compNames={live:T("LIVE","GYVAI"),upcoming:T("UPCOMING","ARTĖJANČIOS"),challenges:T("CHALLENGES","IŠŠŪKIAI"),results:T("RESULTS","REZULTATAI"),rankings:T("RANKINGS","REITINGAI"),records:T("RECORDS","REKORDAI")};
  const notes={live:T("Live competition results are not connected yet.","Tiesioginiai varžybų rezultatai dar neprijungti."),upcoming:T("No public competition calendar is available yet.","Viešas varžybų kalendorius dar neprieinamas."),challenges:T("Club challenges are not open yet.","Klubų iššūkiai dar neatidaryti."),results:T("Official archived results are not available yet.","Oficialūs varžybų rezultatai dar neprieinami."),rankings:T("Verified rankings are not available yet.","Patvirtinti reitingai dar neprieinami."),records:T("Verified competition records are not available yet.","Patvirtinti varžybų rekordai dar neprieinami.")};
  const showComp=v=>{if(!Object.hasOwn(compNames,v))v="challenges";for(const b of document.querySelectorAll("[data-competition]")){b.textContent=compNames[b.dataset.competition];b.setAttribute("aria-pressed",String(b.dataset.competition===v));}const box=$("competition-overview");box.hidden=false;box.replaceChildren();const p=document.createElement("p");p.textContent=notes[v];p.setAttribute("role","status");box.append(p);};
  let directoryBusy=false,directoryRows=[];
  const norm=s=>String(s||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
  const validSlug=s=>typeof s==="string"&&/^[a-z0-9][a-z0-9_-]{1,23}$/.test(s);
  const faces={"clay":"🎯","fox":"🦊","owl":"🦉","rocket":"🚀","wave":"🌊","bolt":"⚡","crown":"👑","star":"⭐","alien":"👽","stone":"🗿","chili":"🌶️","skull":"💀","tooth":"🦷","cockroach":"🪳","mushroom":"🍄","shrimp":"🦐","ufo":"🛸","lobster":"🦞","underpants":"🩲","troll":"🧌"};
  const language=lt?"lt":"en",list=$("world-club-list"),note=$("world-clubs-note"),search=$("world-club-search");
  const catalogue=document.createElement("a");catalogue.className="btn";catalogue.id="world-club-catalogue";catalogue.href="/club?lang="+language;catalogue.textContent=T("CLUB STATISTICS","KLUBŲ STATISTIKA");
  function drawDirectory(){
   list.replaceChildren();
   const clubs=directoryRows.filter(c=>norm([c.name,c.city,c.country,country(c.country),c.slug].join(" ")).includes(norm(search.value)));
   for(const c of clubs){const card=document.createElement("article"),info=document.createElement("div"),title=document.createElement(validSlug(c.slug)?"a":"strong"),sub=document.createElement("p");card.className="world-entry";title.textContent=(faces[c.emblem]||"🎯")+" "+c.name;if(validSlug(c.slug))title.href="/club/"+c.slug+"?lang="+language;sub.textContent=[c.city,country(c.country)].filter(Boolean).join(" · ");info.append(title,sub);if(c.stats){const stats=document.createElement("p");stats.textContent=[Number.isSafeInteger(c.stats.members)?c.stats.members+" "+T("members","narių"):"",Number.isSafeInteger(c.stats.qrSeries)?c.stats.qrSeries+" "+T("QR series","QR serijų"):""].filter(Boolean).join(" · ");info.append(stats);}card.append(info);list.append(card);}
   if(!clubs.length){const p=document.createElement("p");p.textContent=T("No listed clubs found.","Paskelbtų klubų nerasta.");list.append(p);}
   list.append(catalogue,myClub);
  }
  const loadDirectory=async()=>{if(directoryBusy)return;directoryBusy=true;note.textContent=T("Loading clubs…","Kraunami klubai…");try{const r=await fetch("/api/club-access?directory=1",{cache:"no-store",credentials:"omit"});if(!r.ok)throw Error("unavailable");const d=await r.json();if(!d.enabled||!Array.isArray(d.clubs))throw Error("unavailable");directoryRows=d.clubs.filter(c=>c&&typeof c.name==="string");note.textContent=T("Clubs listed with founder approval.","Klubai, paskelbti steigėjo leidimu.");$("world-club-search-field").hidden=false;$("club-search-label").textContent=T("Find a club, city or country","Klubas, miestas arba šalis");search.oninput=drawDirectory;drawDirectory();}catch{note.textContent=T("Club directory temporarily unavailable.","Klubų katalogas laikinai nepasiekiamas.");list.replaceChildren();const retry=document.createElement("button");retry.type="button";retry.className="btn";retry.textContent=T("Retry","Bandyti dar kartą");retry.onclick=()=>void loadDirectory();list.append(retry,catalogue,myClub);}finally{directoryBusy=false;}};
  const show=tab=>{if(tab==="challenges")tab="competitions";if(!tabs.includes(tab))tab="forest";for(const name of tabs){$("world-"+name).hidden=name!==tab;const b=document.querySelector('[data-world="'+name+'"]');b.setAttribute("aria-pressed",String(name===tab));b.textContent=names[name];}const url=new URL(location.href);if(tab==="forest")url.searchParams.delete("section");else url.searchParams.set("section",tab);url.searchParams.delete("demo");url.searchParams.delete("view");url.searchParams.delete("person");history.replaceState(null,"",url);if(tab==="clubs")void loadDirectory();for(const a of document.querySelectorAll("[data-site-lang]")){const target=new URL(location.href);target.searchParams.set("lang",a.dataset.siteLang);a.href=target.href;}};
  $("world-title").textContent=T("World","Pasaulis");$("world-subtitle").textContent=T("Clubs, profiles and competitions.","Klubai, profiliai ir varžybos.");
  $("world-profile").textContent=T("PROFILES","PROFILIAI");$("world-profile").href="/me?lang="+(lt?"lt":"en");
  $("world-clubs-title").textContent=T("E-TRAP CLUBS","E-TRAP KLUBAI");
  $("world-clubs-note").textContent=T("Public club directory.","Viešas klubų katalogas.");
  const myClub=document.createElement("a");myClub.className="btn";myClub.id="world-my-club";myClub.href="/me?lang="+(lt?"lt":"en");myClub.textContent=T("MY CLUB","MANO KLUBAS");$("world-club-list").append(catalogue,myClub);
  $("world-challenges-title").textContent=T("COMPETITIONS","VARŽYBOS");$("world-challenges-note").textContent=T("Competition services are being prepared. No registrations or official standings here yet.","Varžybų sistema ruošiama. Registracija ir oficialios įskaitos dar neatidarytos.");
  document.querySelectorAll("[data-world]").forEach(b=>b.onclick=()=>show(b.dataset.world));document.querySelectorAll("[data-competition]").forEach(b=>b.onclick=()=>showComp(b.dataset.competition));
  showComp("challenges");show(new URLSearchParams(location.search).get("section")||"forest");return;
 }
 document.querySelectorAll("[data-world-demo]").forEach(e=>e.hidden=false);
 $("world-club-search-field").hidden=false;
 $("world-exit-demo").href="challenge.html?lang="+(lt?"lt":"en");
 const people=JSON.parse($("demoData").textContent);
 // Invented fixtures only; not claimed clubs or real participant records.
 const clubs=[{id:"sventoji",name:"ETC Šventoji",city:"Šventoji",country:"Lithuania",members:6},{id:"palanga",name:"ETC Palanga",city:"Palanga",country:"Lithuania",members:8},{id:"falcons",name:"ETC Baltic Falcons",city:"Vilnius",country:"Lithuania",members:12},{id:"sample-helsinki",name:"ETC Northern Demo",city:"Helsinki",country:"Finland",members:5}];
 const node=(tag,text,cls)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n;};
 const norm=s=>String(s||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
 const btn=(text,action)=>{const b=node("button",text,"challenge-soft-btn");b.type="button";b.onclick=action;return b;};
 const entry=(title,desc,action)=>{const card=node("article",null,"world-entry"),info=node("div");info.append(node("strong",title),node("p",desc));card.append(info);if(action)card.append(action);return card;};
 const names={forest:T("GIFT CHAIN","DOVANŲ GRANDINĖ"),clubs:T("CLUBS","KLUBAI"),competitions:T("COMPETITIONS","VARŽYBOS")};
 function show(tab){
  if(["players","profiles","ambassadors"].includes(tab))tab="forest";if(tab==="challenges")tab="competitions";if(!tabs.includes(tab))tab="forest";
  for(const name of tabs){$("world-"+name).hidden=name!==tab;const b=document.querySelector('[data-world="'+name+'"]');b.setAttribute("aria-pressed",String(name===tab));b.textContent=names[name];}
  const url=new URL(location.href);if(tab==="forest")url.searchParams.delete("section");else url.searchParams.set("section",tab);history.replaceState(null,"",url);
  for(const a of document.querySelectorAll("[data-site-lang]")){const target=new URL(location.href);target.searchParams.set("lang",a.dataset.siteLang);a.href=target.href;}
 }
 $("world-title").textContent=T("World","Pasaulis");
 $("world-subtitle").textContent=T("Clubs, profiles and competitions.","Klubai, profiliai ir varžybos.");
 $("world-profile").textContent=T("PROFILES","PROFILIAI");$("world-profile").href="/me?lang="+(lt?"lt":"en");
 const labels={"world-clubs-title":["WORLD ETRAP CLUBS","PASAULIO ETRAP KLUBAI"],"world-clubs-note":["Illustrative clubs. Real directory not open yet.","Išgalvoti klubai. Tikras katalogas dar neatidarytas."],"club-search-label":["Find a club, city or country","Klubas, miestas arba šalis"],"ambassadorsTab":["AMBASSADORS","AMBASADORIAI"],"world-players-title":["AMBASSADORS","AMBASADORIAI"],"world-players-note":["Illustrative Gift Chain participants and their gift journeys. These are not player profiles.","Išgalvoti Dovanų grandinės dalyviai ir jų dovanų keliai. Tai ne žaidėjų profiliai."],"player-search-label":["Find an ambassador or country","Ambasadorius arba šalis"],"world-challenges-title":["COMPETITIONS","VARŽYBOS"],"world-challenges-note":["Illustrative club challenge. Drafts are local; no invitations are sent.","Klubų iššūkio pavyzdys. Juodraščiai vietiniai, kvietimai nesiunčiami."],"world-draft-title":["Challenge a club","Mesti iššūkį klubui"],"world-from-label":["From","Nuo"],"world-to-label":["To","Kam"],"world-format-label":["Format","Formatas"],"world-category-label":["Category","Kategorija"],"world-create":["Preview challenge","Peržiūrėti iššūkį"]};
 for(const [id,p] of Object.entries(labels))$(id).textContent=T(...p);
 function drawClubs(){
  const q=norm($("world-club-search").value),list=$("world-club-list");list.replaceChildren();
  const found=clubs.filter(c=>norm([c.name,c.city,c.country,country(c.country)].join(" ")).includes(q)).sort((a,b)=>a.country.localeCompare(b.country)||a.city.localeCompare(b.city));
  let prev="";
  for(const c of found){if(c.country!==prev){list.append(node("h3",country(c.country),"world-country"));prev=c.country;}list.append(entry(c.name,c.city+" · "+c.members+" "+T("demo members","narių (DEMO)"),btn(T("CHALLENGE","IŠŠŪKIS"),()=>{$("world-to").value=c.id;if($("world-from").value===c.id)$("world-from").value=clubs.find(x=>x.id!==c.id).id;show("competitions");showCompetition("challenges");$("world-draft-title").scrollIntoView({block:"nearest"});})));}if(!found.length)list.append(node("p",T("No demo clubs found.","Klubų nerasta."),"small"));
 }
 function drawPlayers(){const q=norm($("world-player-search").value),list=$("world-player-list");list.replaceChildren();for(const p of people.filter(p=>norm(p.name+" "+p.country+" "+country(p.country)).includes(q)).sort((a,b)=>a.name.localeCompare(b.name))){list.append(entry(p.name,country(p.country)+" · "+T("Gift Chain participant","Dovanų grandinės dalyvis"),btn(T("VIEW PATH","RODYTI KELIĄ"),()=>{const url=new URL(location.href);url.searchParams.delete("section");url.searchParams.set("person",p.id);url.searchParams.set("view","path");location.href=url.href;})));}if(!list.children.length)list.append(node("p",T("No demo ambassadors found.","Ambasadorių nerasta."),"small"));}
 for(const c of clubs)for(const id of ["world-from","world-to"]){const o=node("option",c.name);o.value=c.id;$(id).append(o);}
 $("world-to").value=clubs[1].id;
 $("world-challenge-list").append(entry("ETC Šventoji × ETC Palanga","x3 · PRO · ISSF 8 · 4 × 25 · 7 "+T("days · DEMO","dienos · DEMO")));
 $("world-challenge-form").onsubmit=e=>{e.preventDefault();const a=clubs.find(c=>c.id===$("world-from").value),b=clubs.find(c=>c.id===$("world-to").value);if(!a||!b||a===b){$("world-draft-status").textContent=T("Choose two different clubs.","Pasirink du skirtingus klubus.");return;}$("world-draft-status").textContent=T("Local preview only: ","Tik vietinė peržiūra: ")+a.name+" × "+b.name+" · "+$("world-format").value+" · "+$("world-category").value;};
 const compNames={live:T("LIVE","GYVAI"),upcoming:T("UPCOMING","ARTĖJANČIOS"),challenges:T("CHALLENGES","IŠŠŪKIAI"),results:T("RESULTS","REZULTATAI"),rankings:T("RANKINGS","REITINGAI"),records:T("RECORDS","REKORDAI")};
 function showCompetition(view){
  if(!Object.hasOwn(compNames,view))view="challenges";
  for(const b of document.querySelectorAll("[data-competition]")){b.textContent=compNames[b.dataset.competition];b.setAttribute("aria-pressed",String(b.dataset.competition===view));}
  $("competition-challenges").hidden=view!=="challenges";
  const box=$("competition-overview");box.hidden=view==="challenges";box.replaceChildren();
  if(view!=="challenges"){
   const notes={live:T("Live TFCompete integration is not connected yet.","Tiesioginis TFCompete ryšys dar neprijungtas."),upcoming:T("Competition calendar and registration are not connected yet.","Varžybų kalendorius ir registracija dar neprijungti."),results:T("Official archived competition results are not connected yet.","Oficialių varžybų archyvas dar neprijungtas."),rankings:T("Ranking rules and verified data are pending.","Reitingų taisyklės ir patvirtinti duomenys dar ruošiami."),records:T("Verified sports records are not connected yet.","Patvirtinti sportiniai rekordai dar neprijungti.")};
   box.append(entry(compNames[view],notes[view]));
   if(["results","rankings","records"].includes(view)){const link=node("a",T("CHARTS · DEMO","CHARTS · DEMO"),"btn");link.href="/records?lang="+(lt?"lt":"en");box.append(link);}
  }
 }
 document.querySelectorAll("[data-competition]").forEach(b=>b.onclick=()=>showCompetition(b.dataset.competition));
 showCompetition("challenges");
 $("world-club-search").oninput=drawClubs;$("world-player-search").oninput=drawPlayers;drawClubs();drawPlayers();
 document.querySelectorAll("[data-world]").forEach(b=>b.onclick=()=>show(b.dataset.world));
 show(new URLSearchParams(location.search).get("section")||"forest");
})();
