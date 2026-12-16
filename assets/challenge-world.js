(()=>{"use strict";
 const $=id=>document.getElementById(id),lt=window.tfLang==="lt",T=(a,b)=>lt?b:a,country=window.tfCountry||(s=>s);
 const tabs=["forest","clubs","players","challenges"];
 const people=JSON.parse($("demoData").textContent);
 // Invented fixtures only; not claimed clubs or real participant records.
 const clubs=[{id:"sventoji",name:"ETC Šventoji",city:"Šventoji",country:"Lithuania",members:6},{id:"palanga",name:"ETC Palanga",city:"Palanga",country:"Lithuania",members:8},{id:"falcons",name:"ETC Baltic Falcons",city:"Vilnius",country:"Lithuania",members:12},{id:"sample-helsinki",name:"ETC Northern Demo",city:"Helsinki",country:"Finland",members:5}];
 const node=(tag,text,cls)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n;};
 const norm=s=>String(s||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
 const btn=(text,action)=>{const b=node("button",text,"challenge-soft-btn");b.type="button";b.onclick=action;return b;};
 const entry=(title,desc,action)=>{const card=node("article",null,"world-entry"),info=node("div");info.append(node("strong",title),node("p",desc));card.append(info);if(action)card.append(action);return card;};
 const names={forest:T("FOREST","MIŠKAS"),clubs:T("CLUBS","KLUBAI"),players:T("PLAYERS","DALYVIAI"),challenges:T("CHALLENGES","IŠŠŪKIAI")};
 function show(tab){
  if(!tabs.includes(tab))tab="forest";
  for(const name of tabs){$("world-"+name).hidden=name!==tab;const b=document.querySelector('[data-world="'+name+'"]');b.setAttribute("aria-pressed",String(name===tab));b.textContent=names[name];}
  const url=new URL(location.href);if(tab==="forest")url.searchParams.delete("section");else url.searchParams.set("section",tab);history.replaceState(null,"",url);
  for(const a of document.querySelectorAll("[data-site-lang]")){const target=new URL(location.href);target.searchParams.set("lang",a.dataset.siteLang);a.href=target.href;}
 }
 $("world-title").textContent=T("World","Pasaulis");
 $("world-subtitle").textContent=T("Clubs, players and challenges.","Klubai, dalyviai ir iššūkiai.");
 $("world-profile").textContent=T("PROFILE","PROFILIS");$("world-profile").href="/me?lang="+(lt?"lt":"en");
 const labels={"world-clubs-title":["WORLD ETRAP CLUBS","PASAULIO ETRAP KLUBAI"],"world-clubs-note":["Illustrative clubs. Real directory not open yet.","Išgalvoti klubai. Tikras katalogas dar neatidarytas."],"club-search-label":["Find a club, city or country","Klubas, miestas arba šalis"],"world-players-title":["PLAYERS","DALYVIAI"],"world-players-note":["Fictional players from the forest. No real private profiles.","Išgalvoti miško dalyviai. Privačių profilių čia nėra."],"player-search-label":["Find a player or country","Dalyvis arba šalis"],"world-challenges-title":["CHALLENGES","IŠŠŪKIAI"],"world-challenges-note":["Illustrative club challenge. Drafts are local; no invitations are sent.","Klubų iššūkio pavyzdys. Juodraščiai vietiniai, kvietimai nesiunčiami."],"world-draft-title":["Challenge a club","Mesti iššūkį klubui"],"world-from-label":["From","Nuo"],"world-to-label":["To","Kam"],"world-format-label":["Format","Formatas"],"world-category-label":["Category","Kategorija"],"world-create":["Preview challenge","Peržiūrėti iššūkį"]};
 for(const [id,p] of Object.entries(labels))$(id).textContent=T(...p);
 function drawClubs(){
  const q=norm($("world-club-search").value),list=$("world-club-list");list.replaceChildren();
  const found=clubs.filter(c=>norm([c.name,c.city,c.country,country(c.country)].join(" ")).includes(q)).sort((a,b)=>a.country.localeCompare(b.country)||a.city.localeCompare(b.city));
  let prev="";
  for(const c of found){if(c.country!==prev){list.append(node("h3",country(c.country),"world-country"));prev=c.country;}list.append(entry(c.name,c.city+" · "+c.members+" "+T("demo members","narių (DEMO)"),btn(T("CHALLENGE","IŠŠŪKIS"),()=>{$("world-to").value=c.id;if($("world-from").value===c.id)$("world-from").value=clubs.find(x=>x.id!==c.id).id;show("challenges");$("world-draft-title").scrollIntoView({block:"nearest"});})));}if(!found.length)list.append(node("p",T("No demo clubs found.","Klubų nerasta."),"small"));
 }
 function drawPlayers(){const q=norm($("world-player-search").value),list=$("world-player-list");list.replaceChildren();for(const p of people.filter(p=>norm(p.name+" "+p.country+" "+country(p.country)).includes(q)).sort((a,b)=>a.name.localeCompare(b.name))){list.append(entry(p.name,country(p.country)+" · "+(p.score||T("No score","Nėra rezultato")),btn(T("VIEW PATH","RODYTI KELIĄ"),()=>{const url=new URL(location.href);url.searchParams.delete("section");url.searchParams.set("person",p.id);url.searchParams.set("view","path");location.href=url.href;})));}if(!list.children.length)list.append(node("p",T("No demo players found.","Dalyvių nerasta."),"small"));}
 for(const c of clubs)for(const id of ["world-from","world-to"]){const o=node("option",c.name);o.value=c.id;$(id).append(o);}
 $("world-to").value=clubs[1].id;
 $("world-challenge-list").append(entry("ETC Šventoji × ETC Palanga","x3 · PRO · ISSF 8 · 4 × 25 · 7 "+T("days · DEMO","dienos · DEMO")));
 $("world-challenge-form").onsubmit=e=>{e.preventDefault();const a=clubs.find(c=>c.id===$("world-from").value),b=clubs.find(c=>c.id===$("world-to").value);if(!a||!b||a===b){$("world-draft-status").textContent=T("Choose two different clubs.","Pasirink du skirtingus klubus.");return;}$("world-draft-status").textContent=T("Local preview only: ","Tik vietinė peržiūra: ")+a.name+" × "+b.name+" · "+$("world-format").value+" · "+$("world-category").value;};
 $("world-club-search").oninput=drawClubs;$("world-player-search").oninput=drawPlayers;drawClubs();drawPlayers();
 document.querySelectorAll("[data-world]").forEach(b=>b.onclick=()=>show(b.dataset.world));
 show(new URLSearchParams(location.search).get("section")||"forest");
})();
