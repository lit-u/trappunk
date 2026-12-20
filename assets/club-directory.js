"use strict";
(()=>{
 const $=id=>document.getElementById(id),params=new URLSearchParams(location.search),lang=params.get("lang")==="lt"?"lt":"en",T=(a,b)=>lang==="lt"?a:b;
 const parts=location.pathname.split("/").filter(Boolean),slug=parts[0]==="club"&&parts.length===2?parts[1]:null,valid=s=>typeof s==="string"&&/^[a-z0-9][a-z0-9_-]{1,23}$/.test(s);
 document.documentElement.lang=lang;$("lang").textContent=T("EN","LT");$("lang").href=location.pathname+"?lang="+T("en","lt");$("profiles").textContent=T("PROFILIAI","PROFILES");$("profiles").href="/me?lang="+lang;$("all").href="/club?lang="+lang;$("all").textContent=T("KLUBAI","CLUBS");$("heading").textContent=T("KLUBAI","CLUBS");$("search-label").textContent=T("Ieškoti klubo, miesto ar šalies","Find a club, city or country");$("search").hidden=$("search-label").hidden=!!slug;
 $("sort-label").textContent=T("Rikiuoti pagal","Sort by");$("division-label").textContent=T("Kategorija","Division");$("sort").hidden=$("sort-label").hidden=!!slug;
 function option(el,value,label){const o=document.createElement("option");o.value=value;o.textContent=label;el.append(o);}
 for(const [v,a,b] of [["name","Pavadinimą","Name"],["country","Šalį","Country"],["city","Miestą","City"],["members","Narių skaičių","Members"],["verifiedDevices","Naudotus QR įrenginius","QR devices used"],["declaredDevices","Deklaruotus TFGUN","Declared TFGUNs"],["qrSeries","QR serijų skaičių","QR series"],["topBand","Stipriausią grupę","Top band"],["medianBand","Vidurinę grupę","Median band"]])option($("sort"),v,T(a,b));
 for(const [v,n] of [["1:1","MASTER"],["1:2","PRO"],["2:1","FAN C1"],["2:2","FAN C2"],["3:1","FUNNY C1"],["3:2","FUNNY C2"]])option($("division"),v,n);
 let rows=[];
 const country=c=>window.ProfileCountries?.name(c,lang)||c||"",N=n=>Number.isSafeInteger(n)&&n>=0?n:null;
 const division=c=>(c.stats?.divisions||[]).find(d=>d.h+":"+d.c===$("division").value);
 function node(tag,txt,cls){const e=document.createElement(tag);if(txt!=null)e.textContent=txt;if(cls)e.className=cls;return e;}
 function band(n){return ({0:"0–<50%",50:"50–<75%",75:"75–<90%",90:"90–100%"})[n]||"—";}
 function metric(c,k){if(k==="topBand"||k==="medianBand")return N(division(c)?.distribution?.[k]);return N(c.stats?.[k]);}
 function draw(){
  const term=$("search").value.trim().toLocaleLowerCase(lang),list=$("clubs"),sort=$("sort").value;list.replaceChildren();
  let filtered=rows.filter(c=>[c.name,c.city,country(c.country),c.country,c.slug].join(" ").toLocaleLowerCase(lang).includes(term));
  const cmp=(a,b)=>String(a||"").localeCompare(String(b||""),lang);
  filtered.sort((a,b)=>sort==="name"?cmp(a.name,b.name):sort==="city"?cmp(a.city,b.city)||cmp(a.name,b.name):sort==="country"?cmp(country(a.country),country(b.country))||cmp(a.city,b.city):((metric(b,sort)??-1)-(metric(a,sort)??-1))||cmp(a.name,b.name));
  for(const c of filtered){const card=node("article",null,"club");card.append(node("h2",c.name),node("p",[c.city,country(c.country)].filter(Boolean).join(" · ")));
   if(c.stats){const stats=c.stats,dl=node("dl",null,"club-metrics");for(const [k,a,b] of [["members","Nariai","Members"],["contributors","Sutikę dalyvauti","Opted in"],["verifiedDevices","QR įrenginiai","QR devices used"],["declaredDevices","Deklaruoti TFGUN","Declared TFGUNs"],["qrSeries","QR serijos","QR series"]]){const div=node("div");div.append(node("dt",T(a,b)),node("dd",String(N(stats[k])??"—")));dl.append(div);}card.append(dl);
    const d=division(c),dist=d?.distribution,qualified=N(d?.qualified)||0;
    card.append(node("h3",$("division").selectedOptions[0].textContent+" · "+T("paskutinės 8","latest 8")));
    if(!dist||qualified<3){card.append(node("p",T("Įskaitoje "+qualified+"; pasiskirstymas nuo 3 dalyvių su 8 serijomis.","Qualified "+qualified+"; distribution requires 3 players with 8 series."),"stats-note"));}
    else{card.append(node("p",T("Stipriausia grupė: ","Top band: ")+band(dist.topBand)+" · "+T("Vidurinė grupė: ","Median band: ")+band(dist.medianBand)));const bars=node("div",null,"club-bands");
     for(const [k,label] of [["from90","90–100%"],["from75","75–<90%"],["from50","50–<75%"],["under50","0–<50%"]]){const row=node("div",null,"club-band"),n=N(dist[k])||0,m=node("meter");m.min=0;m.max=qualified;m.value=n;m.setAttribute("aria-label",label);row.append(node("span",label),m,node("strong",String(n)));bars.append(row);}card.append(bars,node("p",T("Patvirtintos QR treniruotės po įstojimo, ne oficialios varžybos.","Verified QR practice after joining, not official competition."),"stats-note"));}}
   else if(rows.some(x=>Object.hasOwn(x,"stats")))card.append(node("p",T("Klubas statistikos dar neskelbia.","Club statistics not published."),"stats-note"));
   if(!slug&&valid(c.slug)){const a=node("a","trapfan.com/club/"+c.slug);a.href="/club/"+c.slug+"?lang="+lang;card.append(a);}list.append(card);if(slug)$("heading").textContent=c.name;
  }$("status").textContent=filtered.length?"":slug?T("Klubas nerastas arba privatus.","Club not found or private."):T("Klubų nerasta.","No clubs found.");
 }
 $("search").oninput=$("sort").onchange=$("division").onchange=draw;
 (async()=>{try{if(slug&&!valid(slug))throw Error();$("status").textContent=T("Kraunama…","Loading…");const r=await fetch("/api/club-access?directory=1"+(slug?"&slug="+encodeURIComponent(slug):""),{cache:"no-store",credentials:"omit"});if(!r.ok)throw Error();const d=await r.json();if(!Array.isArray(d.clubs))throw Error();rows=d.clubs.filter(c=>c&&typeof c.name==="string"&&(!slug||c.slug===slug));$("stats-filters").hidden=!rows.some(x=>Object.hasOwn(x,"stats"));draw();}catch{$("status").textContent=T("Klubas arba katalogas šiuo metu nepasiekiamas.","Club or directory currently unavailable.");}})();
})();
