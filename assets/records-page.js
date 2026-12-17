"use strict";
(()=>{
const $=id=>document.getElementById(id),M=TrapfanRecords,T=TrapfanTeams,params=new URLSearchParams(location.search);
let lang=params.get("lang")==="en"?"en":"lt";
const privateMode=params.get("private")==="1",context=privateMode?{scope:"world",event:null,notFound:false}:M.route(location.pathname,params),teamConfig=T.config(context),teamView=!!teamConfig&&(context.scope==="teams"||params.get("entry")==="teams"),f={...M.defaults(),teamSize:2};let source=privateMode?[]:M.contextRows(context),ranking=params.get("ranking")==="current"?"current":"best";
const lt={profile:"MANO PROFILIS · DEMO",demo:"DEMO · Visi dalyviai, rezultatai ir renginiai išgalvoti. Nėra ryšio su tikra duomenų baze.",events:"Renginiai",managed:"Tik administratoriaus kuriami",filters:"Filtrai",reset:"Išvalyti filtrus",country:"Šalis",city:"Miestas",gender:"Lytis",ageGroup:"Amžiaus grupė",clay:"Lėkštelė",both:"Abi",smallClay:"Mažesnė",largeClay:"Didesnė",privacy:"Šalis, miestas, lytis ir amžiaus grupė į filtrus patenka tik su atskiru sutikimu. Amžiaus grupių įskaitos demonstruojamos išgalvotais duomenimis.",results:"Rezultatai",docs:"ŽINYNAS",all:"Visi",world:"NOTFORMAL :) WORLD RECORDS",clubs:"CLUBS",competitions:"COMPETE · WORLD RECORDS",eventNav:"EVENTS",worldSubtitle:"Neoficialus QR reitingas · 200 taikinių, geriausios 8 iš eilės pateiktos patvirtintos serijos.",eventsSubtitle:"Renginio rezultatų demonstracija · atskiros įskaitos ir tas pats lentelės šablonas.",clubsSubtitle:"Klubų įskaitų demonstracija. Mokykla yra vienas klubo tipų.",competeSubtitle:"Oficialių pasaulio rekordų įskaita tik gyvose TF COMPETE varžybose · demonstracija.",notFound:"Renginys nerastas",notFoundHint:"Pasirink administratoriaus sukurtą demonstracinį renginį.",series:"Serijos",table:"Lentelė",chart:"Grafikas",hits:"HIT1 / HIT2 / MISS",best:"Rekordą",avg:"Vidurkį",male:"Vyriška",female:"Moteriška",empty:"Nėra rezultatų pagal pasirinktus filtrus.",rankHint:"Geriausias rezultatas pirmas. Vienodi rezultatai – vienoda vieta.",worldRankHint:"Geriausia 8 iš eilės pateiktų patvirtintų QR serijų suma. Įskaita nuo 8 serijų; nepateiktų serijų sistema nemato.",recordBlock:"Rekordo 8 serijos",pending:"Dar nėra 200 taikinių rekordo",pendingTime:"Reikia patikimos serijų chronologijos",recordHits:"Rekordo 200 taikinių HIT1 / HIT2 / MISS",total:"dalyviai",close:"Uždaryti",history:"Demonstracinės serijos",noLocation:"Vieta nenurodyta",notSpecified:"Nenurodyta"};
const en={profile:"MY PROFILE · DEMO",demo:"DEMO · All players, results and events are fictional. No live database connection.",events:"Events",managed:"Administrator-created only",filters:"Filters",reset:"Reset filters",country:"Country",city:"City",gender:"Gender",ageGroup:"Age group",clay:"Clay",both:"Both",smallClay:"Smaller",largeClay:"Larger",privacy:"Country, city, gender and age group filters require separate consent. Age divisions use fictional demo data only.",results:"Results",docs:"DOCS",all:"All",world:"NOTFORMAL :) WORLD RECORDS",clubs:"CLUBS",competitions:"COMPETE · WORLD RECORDS",eventNav:"EVENTS",worldSubtitle:"Unofficial QR rankings · 200 targets, best 8 consecutive submitted verified series.",eventsSubtitle:"Event results demo · independent divisions and shared table template.",clubsSubtitle:"Club division demo. Schools are one type of club.",competeSubtitle:"Official world records require live TF COMPETE competition · demo only.",notFound:"Event not found",notFoundHint:"Choose an administrator-created demo event.",series:"Series",table:"Table",chart:"Chart",hits:"HIT1 / HIT2 / MISS",best:"Best",avg:"Average",male:"Male",female:"Female",empty:"No results matching these filters.",rankHint:"Best result first. Equal scores share a rank.",worldRankHint:"Best total of 8 consecutive submitted verified QR series. Ranked from 8 series; unsubmitted series are not visible.",recordBlock:"8 record series",pending:"No 200-target record yet",pendingTime:"Verified chronological order required",recordHits:"HIT1 / HIT2 / MISS of the 200-target record",total:"players",close:"Close",history:"Demo series",noLocation:"Location not specified",notSpecified:"Not specified"};
Object.assign(lt,{teams:"TEAMS",teamSubtitle:"Neoficialus komandų reitingas · narių geriausių 200 taikinių QR rekordų suma.",individual:"INDIVIDUAL",teamFilterPrivacy:"Šalis ir miestas – komandos deklaruota vieta. Narių amžius ir lytis komandų įskaitose nenaudojami.",teamSize:"Komandos dydis",teamName:"Komanda",teamMembers:"NARIAI",teamCount:"komandos",teamRankHint:"Fiksuota komandos sudėtis. Įskaita, kai visi nariai turi tos pačios kategorijos 200 taikinių rekordą. Nauja suma gali tik gerėti.",teamEventHint:"Fiksuota sudėtis. Tik šiam demonstraciniam renginiui priskirtos pirmos chronologinės serijos pagal renginio taisyklę, ne asmeniniai pasaulio rekordai.",seriesPerMember:"serijos kiekvienam nariui",teamPending:"Ne visi nariai turi įskaitytą rezultatą",member:"Narys",teamReady:"Įskaityti nariai",teamHits:"Komandos įskaitytų taikinių HIT1 / HIT2 / MISS"});
Object.assign(en,{teams:"TEAMS",teamSubtitle:"Unofficial team rankings · the sum of members' best 200-target QR records.",individual:"INDIVIDUAL",teamFilterPrivacy:"Country and city are the declared team location. Members' age and gender are not used in team divisions.",teamSize:"Team size",teamName:"Team",teamMembers:"MEMBERS",teamCount:"teams",teamRankHint:"Fixed team roster. Ranked when every member has a 200-target record in the same division. The total can only improve.",teamEventHint:"Fixed roster. Only the first chronological series assigned to this fictional event according to its rule, not personal world records.",seriesPerMember:"series per member",teamPending:"Not all members have a qualifying score",member:"Member",teamReady:"Qualified members",teamHits:"HIT1 / HIT2 / MISS of qualifying team targets"});
Object.assign(lt,{privateTitle:"Mano QR rezultatai",backDemo:"Grįžti į DEMO",privateHelp:"Pasirinkite privatų QR rezultatų JSON eksportą. Failas skaitomas tik šiame lange, nesiunčiamas į serverį.",openPrivate:"Mano QR eksportas (privati peržiūra)",privateNotice:"PRIVATI PERŽIŪRA · vietinis duomenų failas, ne viešas reitingas. Įrašai neperverifikuojami šiame lange.",currentHint:"Paskutinės 8 chronologinės pateiktos QR serijos. Įskaita nuo 8 serijų.",currentBlock:"Paskutinės 8 serijos",privatePrivacy:"Vietiniame faile demografiniai duomenys nenaudojami.",badFile:"Netinkamas failas.",loaded:"Įkelta serijų: "});
Object.assign(en,{privateTitle:"My QR results",backDemo:"Back to DEMO",privateHelp:"Choose a private QR results JSON export. The file stays in this browser window and is not sent to a server.",openPrivate:"My QR export (private view)",privateNotice:"PRIVATE VIEW · local data file, not a public ranking. Receipts are not reverified here.",currentHint:"Latest 8 chronological submitted QR series. Qualified from 8 series.",currentBlock:"Latest 8 series",privatePrivacy:"No demographic data is used in this local file.",badFile:"Invalid file.",loaded:"Series loaded: "});
const t=k=>(lang==="lt"?lt:en)[k]||k;
const element=(tag,cls,txt)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(txt!==undefined)e.textContent=txt;return e};
const btn=(txt,fn,cls="")=>{const b=element("button",cls,txt);b.type="button";b.onclick=fn;return b};
const set=(key,value)=>{f[key]=value;if(key==="mode")f.clay="all";if(key==="country")f.city="all";render();};
const setOptions=(key,values)=>{const s=$(key);s.replaceChildren(...values.map(([value,label])=>new Option(label,value)));if(!values.some(v=>v[0]===f[key]))f[key]=values[0][0];s.value=f[key];};
const withAll=values=>[["all",t("all")],...values];
const countryName=c=>ProfileCountries.name(c,lang)||c;
const flag=c=>ProfileCountries.flag(c);
const fmt=n=>new Intl.NumberFormat(lang==="lt"?"lt-LT":"en-GB").format(n);
const fmtAvg=n=>n.toFixed(1);
const sizeLabel=n=>`Team x${n}`;
const clayLabel=c=>t(c==="C1"?"smallClay":"largeClay");
const divisionLabel=g=>g.mode+(M.hasClayChoice(g.mode)?" · "+clayLabel(M.clayFor(g.hc)):"");
const scopeLabel=s=>s==="world"?"CHARTS":t(s==="events"?"eventNav":s);
const href=(scope,event=null,entry=null)=>event?"/events/"+encodeURIComponent(event.slug)+"?lang="+lang+(entry==="teams"?"&entry=teams":""):"/records?scope="+scope+"&lang="+lang;
function renderHeader(){
 document.documentElement.lang=lang;
 for(const el of document.querySelectorAll("[data-t]"))el.textContent=t(el.dataset.t);
 $("lang").textContent=lang==="lt"?"EN":"LT";$("private-snapshot").hidden=!privateMode;$("private-link-wrap").hidden=privateMode;$("private-link").href="/records?private=1&lang="+lang;$("demo-back").href="/records?lang="+lang;$("scopes").hidden=privateMode;$("data-notice").textContent=t(privateMode?"privateNotice":"demo");$("ranking-switch").hidden=context.scope!=="world";$("ranking-switch").replaceChildren(...[["current","CURRENT"],["best","RECORDS"]].map(([key,label])=>{const b=btn(label,()=>{ranking=key;render();},ranking===key?"active":"");b.setAttribute("aria-pressed",String(ranking===key));return b;}));$("profile-link").href=privateMode?"https://trapfan.com/me?lang="+lang:"/me?demo=1&profile=1&lang="+lang;if(privateMode)$("profile-link").textContent=lang==="lt"?"MANO PROFILIS":"MY PROFILE";$("docs-link").href="/docs/index.html?lang="+lang;
 const max=teamView?f.teamSize*teamConfig.series*25:context.scope==="world"?200:25;$("hero-mark").classList.toggle("team-mark",teamView);$("results-panel").classList.toggle("team-view",teamView);$("hero-mark").replaceChildren(document.createTextNode(String(max)),element("span","","/"+max));
 $("page-title").textContent=privateMode?t("privateTitle"):context.notFound?t("notFound"):context.event?context.event.title[lang]:scopeLabel(context.scope);
 $("subtitle").textContent=privateMode?t(ranking==="current"?"currentHint":"worldRankHint"):context.notFound?t("notFoundHint"):context.event?context.event.place[lang]+" · "+context.event.date+" · "+context.event.description[lang]:t(context.scope==="world"?(ranking==="current"?"currentHint":"worldSubtitle"):context.scope==="teams"?"teamSubtitle":context.scope==="events"?"eventsSubtitle":context.scope==="clubs"?"clubsSubtitle":"competeSubtitle");
 $("scopes").replaceChildren(...M.SCOPES.map(s=>{const a=element("a",context.scope===s?"active":"",scopeLabel(s));a.href=href(s);if(context.scope===s)a.setAttribute("aria-current","page");return a;}));
 $("event-picker").hidden=context.scope==="world"||context.scope==="teams";
 $("entry-switch").hidden=!context.event||!teamConfig;
 $("entry-switch").replaceChildren(...(context.event&&teamConfig?[false,true].map(isTeam=>{const a=element("a",teamView===isTeam?"active":"",isTeam?t("teams"):t("individual"));a.href=href(context.scope,context.event,isTeam?"teams":null);if(teamView===isTeam)a.setAttribute("aria-current","page");return a;}):[]));
 $("event-list").replaceChildren(...M.EVENTS.filter(e=>e.scope===context.scope).map(e=>{const a=element("a","event-card"+(context.event?.slug===e.slug?" active":""));a.href=href(e.scope,e,teamView?"teams":null);a.append(element("strong","",e.title[lang]),element("small","",e.date+" · "+e.place[lang]));return a;}));
}
function renderFilters(){
 $("team-size-buttons").hidden=!teamView;
 $("team-size-buttons").setAttribute("aria-label",t("teamSize"));
 $("team-size-buttons").replaceChildren(...(teamView?T.SIZES.map(size=>{const b=btn(sizeLabel(size),()=>set("teamSize",size),f.teamSize===size?"active":"");b.dataset.size=String(size);b.setAttribute("aria-pressed",String(f.teamSize===size));return b;}):[]));
 $("gender-filter").hidden=teamView;$("age-filter").hidden=teamView;$("filter-privacy").textContent=t(privateMode?"privatePrivacy":teamView?"teamFilterPrivacy":"privacy");$("gender-filter").hidden=teamView||privateMode;$("age-filter").hidden=teamView||privateMode;
 $("mode-buttons").replaceChildren(...["all",...Object.keys(M.MODES)].map(m=>{const b=btn(m==="all"?t("all").toUpperCase():m,()=>set("mode",m),f.mode===m?"active":"");b.dataset.mode=m;b.setAttribute("aria-pressed",String(f.mode===m));return b;}));
 const o=teamView?T.options(teamConfig,f):M.options(source,f);
 $("clay-filter").hidden=o.clays.length===0;
 $("clay-buttons").setAttribute("aria-label",t("clay"));
 if(!o.clays.length){f.clay="all";$("clay-buttons").replaceChildren();}
 else $("clay-buttons").replaceChildren(...[["all",t("both")],...o.clays.map(c=>[c,clayLabel(c)])].map(([c,label])=>{const b=btn(label,()=>set("clay",c),f.clay===c?"active":"");b.setAttribute("aria-pressed",String(f.clay===c));return b;}));
 setOptions("country",withAll(o.countries.map(c=>[c,flag(c)+" "+countryName(c)])));
 setOptions("city",withAll(o.cities.map(c=>{const [code,city]=c.split("|");return[c,flag(code)+" "+city];})));
 setOptions("gender",withAll([["male",t("male")],["female",t("female")]]));
 setOptions("ageGroup",withAll(M.AGE_GROUPS.map(g=>[g.id,g.id+" ("+g.min+(g.max===120?"+":"–"+g.max)+")"])));
 $("view-switch").replaceChildren(...[["table",t("table")],["chart",t("chart")],["hits",t("hits")]].map(([v,label])=>{const b=btn(label,()=>set("view",v),f.view===v?"active":"");b.setAttribute("aria-pressed",String(f.view===v));return b;}));
}
function detail(p,g){
 const panel=$("player-detail");panel.hidden=false;panel.className="detail";
 const head=element("div","section-title");head.append(element("h3","",p.nick+" · "+divisionLabel(g)),btn(t("close"),()=>{panel.hidden=true;panel.replaceChildren();},"text-btn"));
 const world=g.targetCount===200;
 const history=world&&p.record?p.record.series:p.history;
 const title=world?p.record?t(ranking==="current"?"currentBlock":"recordBlock")+" · "+p.best+"/200":(p.series<8?t("pending")+" · "+p.series+"/8":t("pendingTime")):t("history");
 const list=element("div","detail-list");for(const [i,h] of history.entries()){const s=element("span","",(world&&p.record?(i+1)+". ":"")+h.score+"/25 · HIT1 "+h.first+" · HIT2 "+h.second);s.append(element("small","",h.date));list.append(s);}
 panel.replaceChildren(head,element("p","hint",title),list);panel.scrollIntoView({block:"nearest",behavior:"smooth"});
}
function rankCell(p){if(privateMode)return element("td","","—");return element("td","rank-"+p.rank,p.rank===1?"1 🥇":p.rank===2?"2 🥈":p.rank===3?"3 🥉":p.rank===null?"—":String(p.rank));}
function renderTable(g){
 const table=element("table"),thead=element("thead"),tr=element("tr");
 tr.append(element("th","","#"),element("th","","Nick / "+t("city")));
 for(const label of [g.targetCount===200?(ranking==="current"?"LAST 8 /200 ↓":"BEST /200 ↓"):"BEST ↓","AVG","SER."])tr.append(element("th","",label));
 thead.append(tr);const tbody=element("tbody");
 for(const p of g.results){const row=element("tr"),nick=element("td");
 nick.append(btn((p.country?flag(p.country)+" ":"")+p.nick,()=>detail(p,g),"link-btn nick"));
 const loc=element("div","loc-line");
 if(p.country)loc.append(btn(countryName(p.country),()=>set("country",p.country),"link-btn"));
 if(p.city)loc.append(btn(p.city,()=>{f.country=p.country;f.city=p.country+"|"+p.city;render();},"link-btn"));
 nick.append(loc);row.append(rankCell(p),nick,element("td","best",p.best===null?"—":p.best+"/"+g.targetCount),element("td","",fmtAvg(p.avg)),element("td","",p.best===null&&p.series<8?p.series+"/8":fmt(p.series)));tbody.append(row);}
 table.append(thead,tbody);const wrap=element("div","table-wrap");wrap.append(table);return wrap;
}
function progress(value,max,cls,label){const e=element("progress",cls);e.max=Math.max(1,max);e.value=value;e.setAttribute("aria-label",label);return e}
function renderChart(g){
 const list=element("div","chart");
 for(const p of g.results){
 const row=element("div","bar-row");row.append(btn((p.country?flag(p.country)+" ":"")+p.nick,()=>detail(p,g),"link-btn"));
 if(p.best===null){row.append(element("span","hint",p.series<8?t("pending"):t("pendingTime")),element("span","value",p.series<8?p.series+"/8":"—"));}
 else if(f.view==="hits"){
  const hits=g.targetCount===200?p.record:p,total=g.targetCount===200?200:p.series*25;
  const bars=element("div","hit-bars");bars.append(progress(hits.first,total,"hit1","HIT1 "+hits.first),progress(hits.second,total,"hit2","HIT2 "+hits.second),progress(hits.miss,total,"miss","MISS "+hits.miss));row.append(bars,element("span","value",hits.first+"/"+hits.second+"/"+hits.miss));
 }else{row.append(progress(p.best,g.targetCount,"",p.nick+" "+String(p.best)),element("span","value",p.best+"/"+g.targetCount));}
 list.append(row);}
 return list;
}
function teamDetail(team,g){
 const panel=$("player-detail");panel.hidden=false;panel.className="detail";
 const head=element("div","section-title");head.append(element("h3","",team.name+" · "+sizeLabel(team.size)+" · "+divisionLabel(g)),btn(t("close"),()=>{panel.hidden=true;panel.replaceChildren();},"text-btn"));
 const list=element("div","team-member-list");team.members.forEach((m,i)=>{const item=element("div","team-member");item.append(element("strong","",m.nick||t("member")+" "+(i+1)),element("span","",m.best===null?"— · "+Math.min(m.series,g.seriesPerMember)+"/"+g.seriesPerMember:m.best+"/"+g.memberTargetCount));list.append(item);});
 const hint=team.best===null?t("teamPending")+" · "+team.ready+"/"+team.size:team.best+"/"+g.targetCount+" · "+g.seriesPerMember+" "+t("seriesPerMember");
 panel.replaceChildren(head,element("p","hint",hint),list);panel.scrollIntoView({block:"nearest",behavior:"smooth"});
}
function renderTeamTable(g){
 const table=element("table"),thead=element("thead"),tr=element("tr");
 tr.append(...["#",t("teamName")+" / "+t("city"),"BEST /"+g.targetCount+" ↓",t("teamMembers")].map(label=>element("th","",label)));thead.append(tr);const tbody=element("tbody");
 for(const team of g.results){const row=element("tr"),name=element("td");name.append(btn((team.country?flag(team.country)+" ":"")+team.name,()=>teamDetail(team,g),"link-btn nick team-name"));
 const loc=element("div","loc-line");if(team.country)loc.append(btn(countryName(team.country),()=>set("country",team.country),"link-btn"));if(team.city)loc.append(btn(team.city,()=>{f.country=team.country;f.city=team.country+"|"+team.city;render();},"link-btn"));name.append(loc);
 row.append(rankCell(team),name,element("td","best",team.best===null?"—":team.best+"/"+g.targetCount),element("td","",team.ready+"/"+team.size));tbody.append(row);}
 table.append(thead,tbody);const wrap=element("div","table-wrap team-table");wrap.append(table);return wrap;
}
function renderTeamChart(g){
 const list=element("div","chart");for(const team of g.results){const row=element("div","bar-row");row.append(btn((team.country?flag(team.country)+" ":"")+team.name,()=>teamDetail(team,g),"link-btn"));
 if(team.best===null)row.append(element("span","hint",t("teamPending")),element("span","value",team.ready+"/"+team.size));
 else if(f.view==="hits"){const r=team.record,bars=element("div","hit-bars");bars.append(progress(r.first,g.targetCount,"hit1","HIT1 "+r.first),progress(r.second,g.targetCount,"hit2","HIT2 "+r.second),progress(r.miss,g.targetCount,"miss","MISS "+r.miss));row.append(bars,element("span","value",r.first+"/"+r.second+"/"+r.miss));}
 else row.append(progress(team.best,g.targetCount,"",team.name+" "+team.best),element("span","value",team.best+"/"+g.targetCount));list.append(row);}return list;
}
function render(){
 renderFilters();renderHeader();
 const groups=teamView?T.aggregate(source,teamConfig,f):M.aggregate(M.filterRows(source,f),ranking);
 $("result-caption").textContent=teamView?(teamConfig.world?t("teamRankHint"):t("teamEventHint")+" · "+teamConfig.series+" "+t("seriesPerMember"))+(f.view==="hits"?" · "+t("teamHits"):""):context.scope==="world"?t(ranking==="current"?"currentHint":"worldRankHint")+(f.view==="hits"?" · "+t("recordHits"):""):t("rankHint");
 $("player-detail").hidden=true;$("player-detail").replaceChildren();
 const result=$("results");result.replaceChildren();
 if(!groups.length){result.append(element("p","empty",t("empty")));return;}
 for(const g of groups){const group=element("section","group"),head=element("div","group-title"),badge=element("h3","mode-label",g.mode);badge.dataset.mode=g.mode;
 const event=g.event?M.eventBySlug(g.event):null;
 head.append(badge);if(M.hasClayChoice(g.mode))head.append(element("strong","clay-label",clayLabel(M.clayFor(g.hc))+" "+t("clay").toLowerCase()));if(event&&!context.event)head.append(element("strong","",event.title[lang]));head.append(element("small","",g.total+" "+t(teamView?"teamCount":"total")));
 group.append(head,teamView?(f.view==="table"?renderTeamTable(g):renderTeamChart(g)):(f.view==="table"?renderTable(g):renderChart(g)));result.append(group);}
}
for(const key of ["country","city","gender","ageGroup"])$(key).onchange=e=>set(key,e.target.value);
$("reset").onclick=()=>{Object.assign(f,M.defaults(),{teamSize:2});render();};
$("lang").onclick=()=>{lang=lang==="lt"?"en":"lt";render();};
$("snapshot-file").onchange=async e=>{
 const file=e.target.files?.[0];source=[];if(!file){render();return;}
 try{if(file.size>2000000)throw Error("large");source=M.privateRows(JSON.parse(await file.text()));$("snapshot-status").textContent=t("loaded")+source.length;}
 catch{$("snapshot-status").textContent=t("badFile");}render();
};
// One-time private hand-off from the authenticated profile, no network or credentials.
try{
 const key="trapfan.private.charts.once.v1",raw=sessionStorage.getItem(key);sessionStorage.removeItem(key);
 if(privateMode&&params.get("from")==="profile"&&raw){
   const item=JSON.parse(raw);
   if(Number.isFinite(item.expires)&&item.expires>Date.now()&&item.expires<=Date.now()+60000){
      source=M.privateRows(item.snapshot);$("snapshot-status").textContent=t("loaded")+source.length;
   }
 }
}catch{source=privateMode?[]:source;}
render();
})();
