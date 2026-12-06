"use strict";
(()=>{
const $=id=>document.getElementById(id),M=TrapfanRecords,params=new URLSearchParams(location.search);
let lang=params.get("lang")==="en"?"en":"lt";
const context=M.route(location.pathname,params),source=M.contextRows(context),f=M.defaults();
const lt={profile:"MANO PROFILIS · DEMO",demo:"DEMO · Visi dalyviai, rezultatai ir renginiai išgalvoti. Nėra ryšio su tikra duomenų baze.",events:"Renginiai",managed:"Tik administratoriaus kuriami",filters:"Filtrai",reset:"Išvalyti filtrus",program:"ISSF programa",country:"Šalis",city:"Miestas",gender:"Lytis",ageGroup:"Amžiaus grupė",year:"Rezultato metai",rankBy:"Rikiuoti pagal",privacy:"Šalis, miestas, lytis ir amžiaus grupė į filtrus patenka tik su atskiru sutikimu. Amžiaus grupių įskaitos demonstruojamos išgalvotais duomenimis.",results:"Rezultatai",docs:"ŽINYNAS",all:"Visi",world:"WORLD RECORDS",schools:"SCHOOLS",competitions:"COMPETITIONS",eventNav:"EVENTS",worldSubtitle:"Patvirtintų TFGUN QR rekordų sistemos demonstracija.",eventsSubtitle:"Renginio rezultatų demonstracija · atskiros įskaitos ir tas pats lentelės šablonas.",schoolsSubtitle:"Išgalvotos mokyklų įskaitos. Tikrų mokinių duomenys neviešinami.",competeSubtitle:"Atskiras TF COMPETE rezultatų šaltinis · tik demonstracija.",notFound:"Renginys nerastas",notFoundHint:"Pasirink administratoriaus sukurtą demonstracinį renginį.",players:"Dalyviai",series:"Serijos",targets:"Taikiniai",table:"Lentelė",chart:"Grafikas",hits:"HIT1 / HIT2 / MISS",best:"Rekordą",avg:"Vidurkį",male:"Vyriška",female:"Moteriška",empty:"Nėra rezultatų pagal pasirinktus filtrus.",rankHint:"Atskiros H/C ir ISSF įskaitos. Vienodi rezultatai – vienoda vieta. Iki 100 dalyvių įskaitoje.",total:"dalyviai",close:"Uždaryti",history:"Demonstracinės serijos",noLocation:"Vieta nenurodyta",notSpecified:"Nenurodyta"};
const en={profile:"MY PROFILE · DEMO",demo:"DEMO · All players, results and events are fictional. No live database connection.",events:"Events",managed:"Administrator-created only",filters:"Filters",reset:"Reset filters",program:"ISSF program",country:"Country",city:"City",gender:"Gender",ageGroup:"Age group",year:"Result year",rankBy:"Rank by",privacy:"Country, city, gender and age group filters require separate consent. Age divisions use fictional demo data only.",results:"Results",docs:"DOCS",all:"All",world:"WORLD RECORDS",schools:"SCHOOLS",competitions:"COMPETITIONS",eventNav:"EVENTS",worldSubtitle:"Verified TFGUN QR records concept demonstration.",eventsSubtitle:"Event results demo · independent divisions and shared table template.",schoolsSubtitle:"Fictional school divisions. No real student data.",competeSubtitle:"Separate TF COMPETE result source · demonstration only.",notFound:"Event not found",notFoundHint:"Choose an administrator-created demo event.",players:"Players",series:"Series",targets:"Clays",table:"Table",chart:"Chart",hits:"HIT1 / HIT2 / MISS",best:"Best",avg:"Average",male:"Male",female:"Female",empty:"No results matching these filters.",rankHint:"Separate H/C and ISSF divisions. Equal scores share a rank. Up to 100 players per division.",total:"players",close:"Close",history:"Demo series",noLocation:"Location not specified",notSpecified:"Not specified"};
const t=k=>(lang==="lt"?lt:en)[k]||k;
const element=(tag,cls,txt)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(txt!==undefined)e.textContent=txt;return e};
const btn=(txt,fn,cls="")=>{const b=element("button",cls,txt);b.type="button";b.onclick=fn;return b};
const set=(key,value)=>{f[key]=value;if(key==="mode")f.hc="all";if(key==="country")f.city="all";render();};
const setOptions=(key,values)=>{const s=$(key);s.replaceChildren(...values.map(([value,label])=>new Option(label,value)));if(!values.some(v=>v[0]===f[key]))f[key]=values[0][0];s.value=f[key];};
const withAll=values=>[["all",t("all")],...values];
const countryName=c=>ProfileCountries.name(c,lang)||c;
const flag=c=>ProfileCountries.flag(c);
const fmt=n=>new Intl.NumberFormat(lang==="lt"?"lt-LT":"en-GB").format(n);
const fmtAvg=n=>n.toFixed(1);
const scopeLabel=s=>t(s==="events"?"eventNav":s);
const href=(scope,event=null)=>event?"/events/"+encodeURIComponent(event.slug)+"?lang="+lang:"/records?scope="+scope+"&lang="+lang;
function renderHeader(){
 document.documentElement.lang=lang;
 for(const el of document.querySelectorAll("[data-t]"))el.textContent=t(el.dataset.t);
 $("lang").textContent=lang==="lt"?"EN":"LT";$("profile-link").href="/me?demo=1&profile=1&lang="+lang;$("docs-link").href="/docs/index.html?lang="+lang;
 $("page-title").textContent=context.notFound?t("notFound"):context.event?context.event.title[lang]:scopeLabel(context.scope);
 $("subtitle").textContent=context.notFound?t("notFoundHint"):context.event?context.event.place[lang]+" · "+context.event.date+" · "+context.event.description[lang]:t(context.scope==="world"?"worldSubtitle":context.scope==="events"?"eventsSubtitle":context.scope==="schools"?"schoolsSubtitle":"competeSubtitle");
 $("scopes").replaceChildren(...M.SCOPES.map(s=>{const a=element("a",context.scope===s?"active":"",scopeLabel(s));a.href=href(s);if(context.scope===s)a.setAttribute("aria-current","page");return a;}));
 $("event-picker").hidden=context.scope==="world";
 $("event-list").replaceChildren(...M.EVENTS.filter(e=>e.scope===context.scope).map(e=>{const a=element("a","event-card"+(context.event?.slug===e.slug?" active":""));a.href=href(e.scope,e);a.append(element("strong","",e.title[lang]),element("small","",e.date+" · "+e.place[lang]));return a;}));
}
function renderFilters(){
 $("mode-buttons").replaceChildren(...["all",...Object.keys(M.MODES)].map(m=>{const b=btn(m==="all"?t("all").toUpperCase():m,()=>set("mode",m),f.mode===m?"active":"");b.dataset.mode=m;b.setAttribute("aria-pressed",String(f.mode===m));return b;}));
 const o=M.options(source,f);
 setOptions("hc",withAll(o.hc.map(x=>[x,x])));
 setOptions("program",withAll(Array.from({length:10},(_,i)=>[String(i+1),"ISSF "+(i+1)])));
 setOptions("country",withAll(o.countries.map(c=>[c,flag(c)+" "+countryName(c)])));
 setOptions("city",withAll(o.cities.map(c=>{const [code,city]=c.split("|");return[c,flag(code)+" "+city];})));
 setOptions("gender",withAll([["male",t("male")],["female",t("female")]]));
 setOptions("ageGroup",withAll(M.AGE_GROUPS.map(g=>[g.id,g.id+" ("+g.min+(g.max===120?"+":"–"+g.max)+")"])));
 setOptions("year",withAll(o.years.map(x=>[x,x])));
 setOptions("metric",[["best",t("best")],["avg",t("avg")],["series",t("series")]]);
 $("view-switch").replaceChildren(...[["table",t("table")],["chart",t("chart")],["hits",t("hits")]].map(([v,label])=>{const b=btn(label,()=>set("view",v),f.view===v?"active":"");b.setAttribute("aria-pressed",String(f.view===v));return b;}));
}
function renderSummary(rows){const n=M.totals(rows);$("summary").replaceChildren(...[["players",n.players],["series",n.series],["targets",n.targets]].map(([key,v])=>{const e=element("div","stat");e.append(element("small","",t(key)),element("strong","",fmt(v)));return e;}));}
function detail(p,g){
 const panel=$("player-detail");panel.hidden=false;panel.className="detail";
 const head=element("div","section-title");head.append(element("h3","",p.nick+" · "+g.hc+" · ISSF "+g.program),btn(t("close"),()=>{panel.hidden=true;panel.replaceChildren();},"text-btn"));
 const list=element("div","detail-list");for(const h of p.history){const s=element("span","",h.score+"/25 · HIT1 "+h.first+" · HIT2 "+h.second);s.append(element("small","",h.date));list.append(s);}
 panel.replaceChildren(head,element("p","hint",t("history")),list);panel.scrollIntoView({block:"nearest",behavior:"smooth"});
}
function rankCell(p){return element("td","rank-"+p.rank,p.rank===1?"1 🥇":p.rank===2?"2 🥈":p.rank===3?"3 🥉":String(p.rank));}
function renderTable(g){
 const table=element("table"),thead=element("thead"),tr=element("tr");
 tr.append(element("th","","#"),element("th","","Nick / "+t("city")));
 for(const [metric,label] of [["best","BEST"],["avg","AVG"],["series","SER."]]){const th=element("th");th.append(btn(label+(f.metric===metric?" ↓":""),()=>set("metric",metric),"sort"+(f.metric===metric?" active":"")));tr.append(th);}
 thead.append(tr);const tbody=element("tbody");
 for(const p of g.results){const row=element("tr"),nick=element("td");
 nick.append(btn((p.country?flag(p.country)+" ":"")+p.nick,()=>detail(p,g),"link-btn nick"));
 const loc=element("div","loc-line");
 if(p.country)loc.append(btn(countryName(p.country),()=>set("country",p.country),"link-btn"));
 if(p.city)loc.append(btn(p.city,()=>{f.country=p.country;f.city=p.country+"|"+p.city;render();},"link-btn"));
 nick.append(loc);row.append(rankCell(p),nick,element("td","best",p.best+"/25"),element("td","",fmtAvg(p.avg)),element("td","",fmt(p.series)));tbody.append(row);}
 table.append(thead,tbody);const wrap=element("div","table-wrap");wrap.append(table);return wrap;
}
function progress(value,max,cls,label){const e=element("progress",cls);e.max=Math.max(1,max);e.value=value;e.setAttribute("aria-label",label);return e}
function renderChart(g){
 const list=element("div","chart");
 for(const p of g.results){
 const row=element("div","bar-row");row.append(btn((p.country?flag(p.country)+" ":"")+p.nick,()=>detail(p,g),"link-btn"));
 if(f.view==="hits"){
  const bars=element("div","hit-bars");const total=p.series*25;bars.append(progress(p.first,total,"hit1","HIT1 "+p.first),progress(p.second,total,"hit2","HIT2 "+p.second),progress(p.miss,total,"miss","MISS "+p.miss));row.append(bars,element("span","value",p.first+"/"+p.second+"/"+p.miss));
 }else{const max=f.metric==="series"?Math.max(...g.results.map(x=>x.series)):25;row.append(progress(p[f.metric],max,"",p.nick+" "+String(p[f.metric])),element("span","value",f.metric==="avg"?fmtAvg(p.avg)+"/25":p[f.metric]+(f.metric==="series"?"":"/25")));}
 list.append(row);}
 return list;
}
function render(){
 renderHeader();renderFilters();
 const rows=M.filterRows(source,f),groups=M.aggregate(rows,f.metric);renderSummary(rows);
 $("result-caption").textContent=t("rankHint")+" · "+fmt(rows.length)+" "+t("series");
 $("player-detail").hidden=true;$("player-detail").replaceChildren();
 const result=$("results");result.replaceChildren();
 if(!groups.length){result.append(element("p","empty",t("empty")));return;}
 for(const g of groups){const group=element("section","group"),head=element("div","group-title"),badge=element("span","mode-label",g.mode);badge.dataset.mode=g.mode;
 const event=g.event?M.eventBySlug(g.event):null;
 head.append(badge,element("h3","",g.hc+" · ISSF "+g.program+(event&&!context.event?" · "+event.title[lang]:"")),element("small","",g.total+" "+t("total")));
 group.append(head,f.view==="table"?renderTable(g):renderChart(g));result.append(group);}
}
for(const key of ["hc","program","country","city","gender","ageGroup","year","metric"])$(key).onchange=e=>set(key,e.target.value);
$("reset").onclick=()=>{Object.assign(f,M.defaults());render();};
$("lang").onclick=()=>{lang=lang==="lt"?"en":"lt";render();};
render();
})();
