"use strict";
(()=>{
 const $=id=>document.getElementById(id),params=new URLSearchParams(location.search),lang=params.get("lang")==="lt"?"lt":"en",T=(a,b)=>lang==="lt"?a:b;
 const world=!!$("world-catalogue");if(world&&window.tfWorldDemo)return;
 const parts=location.pathname.split("/").filter(Boolean),slug=parts[0]==="club"&&parts.length===2?parts[1]:null,valid=s=>typeof s==="string"&&/^[a-z0-9][a-z0-9_-]{1,23}$/.test(s);
 if(!world){
  document.documentElement.lang=lang;
  const links=[["club-nav-home","/?lang="+lang,T("PRADŽIA","HOME")],["club-nav-buy","/order.html?lang="+lang,T("PIRKTI","BUY DEVICE")],["club-nav-faq","/faq.html?lang="+lang,T("DUK","FAQ")],["club-nav-world","/challenge.html?section=clubs&lang="+lang,T("PASAULIS","WORLD")],["profiles","/me?lang="+lang,T("PROFILIAI","PROFILES")],["all","/challenge.html?section=clubs&lang="+lang,T("← KLUBAI","← CLUBS")]];
  for(const [id,href,label] of links){const a=$(id);if(a){a.href=href;a.textContent=label;}}
  if($("club-brand"))$("club-brand").href="/?lang="+lang;
  for(const code of ["en","lt"]){const a=$("club-lang-"+code);if(a){a.href=location.pathname+"?lang="+code;if(lang===code)a.setAttribute("aria-current","true");else a.removeAttribute("aria-current");}}
  const legacyLang=$("lang");if(legacyLang){legacyLang.textContent=T("EN","LT");legacyLang.href=location.pathname+"?lang="+T("en","lt");}
  $("heading").textContent=T("KLUBAI","CLUBS");
 }
 $("search-label").textContent=T("Ieškoti klubo, miesto ar šalies","Find a club, city or country");$("search").hidden=$("search-label").hidden=!!slug;
 $("sort-label").textContent=T("Rikiuoti pagal","Sort by");$("division-label").textContent=T("Kategorija","Division");$("sort").hidden=$("sort-label").hidden=!!slug;
 function option(el,value,label){const o=document.createElement("option");o.value=value;o.textContent=label;el.append(o);}
 for(const [v,a,b] of [["name","Pavadinimą","Name"],["country","Šalį","Country"],["city","Miestą","City"],["members","Narių skaičių","Members"],["qrSeries","QR serijų skaičių","QR series"],["best","BEST","BEST"],["approx","APPROX","APPROX"]])option($("sort"),v,T(a,b));
 option($("division"),"all",T("Visos kategorijos","All divisions"));
 for(const [v,n] of [["1:1","MASTER"],["1:2","PRO"],["2:1","FAN C1"],["2:2","FAN C2"],["3:1","FUNNY C1"],["3:2","FUNNY C2"]])option($("division"),v,n);
 let rows=[],busy=false;
 const fold=s=>String(s||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
 const faces={"clay":"🎯","fox":"🦊","owl":"🦉","rocket":"🚀","wave":"🌊","bolt":"⚡","crown":"👑","star":"⭐","alien":"👽","stone":"🗿","chili":"🌶️","skull":"💀","tooth":"🦷","cockroach":"🪳","mushroom":"🍄","shrimp":"🦐","ufo":"🛸","lobster":"🦞","underpants":"🩲","troll":"🧌"};
 const country=c=>window.ProfileCountries?.name(c,lang)||c||"",N=n=>Number.isSafeInteger(n)&&n>=0?n:null;
 const division=c=>(c.stats?.divisions||[]).find(d=>d.h+":"+d.c===$("division").value);
 function node(tag,txt,cls){const e=document.createElement(tag);if(txt!=null)e.textContent=txt;if(cls)e.className=cls;return e;}
 function band(n){return ({0:"0–<50%",50:"50–<75%",75:"75–<90%",90:"90–100%"})[n]||"—";}
 const performances=c=>(c.stats?.performances||[]).filter(d=>$("division").value==="all"||d.h+":"+d.c===$("division").value);
 function divisionName(d){return ({"1:1":"MASTER","1:2":"PRO","2:1":"FAN C1","2:2":"FAN C2","3:1":"FUNNY C1","3:2":"FUNNY C2"})[d.h+":"+d.c]||"";}
 function metric(c,k){if(k==="best"||k==="approx")return $("division").value==="all"?null:N(performances(c)[0]?.[k]);return N(c.stats?.[k]);}
 function draw(){
  const all=$("division").value==="all";for(const o of $("sort").options)if(["best","approx"].includes(o.value))o.disabled=all;if(all&&["best","approx"].includes($("sort").value))$("sort").value="name";
  const term=fold($("search").value.trim()),list=$("clubs"),sort=$("sort").value;list.replaceChildren();
  let filtered=rows.filter(c=>fold([c.name,c.city,country(c.country),c.country,c.slug].join(" ")).includes(term));
  const cmp=(a,b)=>String(a||"").localeCompare(String(b||""),lang);
  filtered.sort((a,b)=>sort==="name"?cmp(a.name,b.name):sort==="city"?cmp(a.city,b.city)||cmp(a.name,b.name):sort==="country"?cmp(country(a.country),country(b.country))||cmp(a.city,b.city):((metric(b,sort)??-1)-(metric(a,sort)??-1))||cmp(a.name,b.name));
  for(const c of filtered){const card=node("article",null,"club");const title=node("h2"),label=(faces[c.emblem]||"🎯")+" "+c.name;if(!slug&&valid(c.slug)){const link=node("a",label);link.href="/club/"+c.slug+"?lang="+lang;title.append(link);}else title.textContent=label;if(!slug||world)card.append(title);const place=[c.city,country(c.country)].filter(Boolean).join(" · ");if(place)card.append(node("p",place));
   if(c.stats){const stats=c.stats,dl=node("dl",null,"club-metrics");for(const [k,a,b] of [["members","Nariai","Members"],["qrSeries","QR serijos","QR series"]]){const div=node("div");div.append(node("dt",T(a,b)),node("dd",String(N(stats[k])??"—")));dl.append(div);}card.append(dl);
    const perf=performances(c);
    if(perf.length){const table=node("div",null,"club-performance");const head=node("div",null,"club-performance-row club-performance-head");head.append(node("span",T("Kategorija","Division")),node("span","BEST"),node("span","APPROX"));table.append(head);
     for(const d of perf){const row=node("div",null,"club-performance-row");row.append(node("strong",divisionName(d)),node("strong",N(d.best)!==null?d.best+"/25":"—"),node("strong",N(d.approx)!==null?"≈ "+d.approx+"%":"—"));table.append(row);}card.append(table,node("p",T("BEST – geriausia serija iš narių QR istorijos. APPROX – 4–8 naujausių serijų pataikymas.","BEST – best series from members' QR history. APPROX – hit rate across latest 4–8 series."),"stats-note"));}
    else card.append(node("p",T("Šioje kategorijoje QR rezultatų dar nėra.","No QR results in this division yet."),"stats-note"));
    if(slug){for(const d of (stats.divisions||[]).filter(d=>all||d.h+":"+d.c===$("division").value)){const dist=d.distribution,qualified=N(d.qualified)||0;if(!dist||!qualified)continue;const details=node("details",null,"club-distribution");details.append(node("summary",divisionName(d)+" · "+T("Rezultatų pasiskirstymas","Score distribution")));const bars=node("div",null,"club-bands");for(const [k,label] of [["from90","90–100%"],["from75","75–<90%"],["from50","50–<75%"],["under50","0–<50%"]]){const row=node("div",null,"club-band"),n=N(dist[k])||0,m=node("meter");m.min=0;m.max=qualified;m.value=n;m.setAttribute("aria-label",label);row.append(node("span",label),m,node("strong",String(n)));bars.append(row);}details.append(bars);card.append(details);}}
   }
   else if(rows.some(x=>Object.hasOwn(x,"stats")))card.append(node("p",T("Klubas statistikos dar neskelbia.","Club statistics not published."),"stats-note"));
   if(Array.isArray(c.publicMembers)){const members=c.publicMembers.filter(m=>typeof m?.handle==="string"&&/^[a-z0-9][a-z0-9_-]{2,23}$/.test(m.handle));const details=node("details",null,"club-distribution");details.append(node("summary",T("Vieši nariai","Public members")+" ("+members.length+")"));const names=node("ul");for(const m of members){const li=node("li"),link=node("a","@"+m.handle);link.href="/@"+encodeURIComponent(m.handle)+"?lang="+lang;li.append(link);names.append(li);}if(members.length)details.append(names);else details.append(node("p",T("Viešų narių dar nėra.","No public members yet."),"stats-note"));card.append(details);}
   list.append(card);if(slug&&!world){$("heading").textContent=label;const gallery=node("div");card.append(gallery);void window.TrapClubGallery?.publicMount(gallery,c.slug,lang);}
  }if(world)window.TrapClubMap?.draw(filtered,lang);$("status").textContent=filtered.length?"":slug?T("Klubas nerastas arba privatus.","Club not found or private."):T("Klubų nerasta.","No clubs found.");
 }
 $("search").oninput=$("sort").onchange=$("division").onchange=draw;
 async function load(){if(busy)return;busy=true;const retry=$("club-retry");if(retry)retry.hidden=true;try{if(slug&&!valid(slug))throw Error();$("status").textContent=T("Kraunama…","Loading…");const r=await fetch("/api/club-access?directory=1"+(slug?"&slug="+encodeURIComponent(slug):""),{cache:"no-store",credentials:"omit"});if(!r.ok)throw Error();const d=await r.json();if(!d.enabled||!Array.isArray(d.clubs))throw Error();rows=d.clubs.filter(c=>c&&typeof c.name==="string"&&(!slug||c.slug===slug));$("stats-filters").hidden=!rows.some(x=>Object.hasOwn(x,"stats"));draw();}catch{rows=[];draw();$("status").textContent=T("Klubas arba katalogas šiuo metu nepasiekiamas.","Club or directory currently unavailable.");if(retry){retry.textContent=T("Bandyti dar kartą","Retry");retry.hidden=false;}}finally{busy=false;}}
 if($("club-retry"))$("club-retry").onclick=()=>void load();
 window.TrapClubDirectory={load};if(!world)void load();
})();
