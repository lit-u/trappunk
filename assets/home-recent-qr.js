(()=>{"use strict";
const list=document.getElementById("home-qr-list"),status=document.getElementById("home-qr-status");const more=document.getElementById("home-qr-more"),extra=document.getElementById("home-qr-extra"),label=document.getElementById("home-qr-more-label");if(!list||!status||!more||!extra||!label)return;
const lang=window.tfLang==="lt"?"lt":"en",lt=lang==="lt";
document.getElementById("home-qr-title").textContent=lt?"NAUJAUSIOS QR SERIJOS":"LATEST QR SERIES";
document.getElementById("home-qr-note").textContent=lt?"Patvirtintos · vieši profiliai":"Verified · public profiles";
const valid=r=>r&&typeof r.handle==="string"&&/^[a-z0-9][a-z0-9_-]{2,23}$/.test(r.handle)&&[1,2,3].includes(r.h)&&[1,2].includes(r.c)&&Number.isInteger(r.program)&&r.program>=1&&r.program<=15&&Array.isArray(r.outcomes)&&r.outcomes.length===25&&r.outcomes.every(x=>[1,2,3].includes(x))&&r.score===r.outcomes.filter(x=>x!==3).length;
const el=(tag,cls,value)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(value!==undefined)e.textContent=value;return e};
function row(r){const e=el("article","home-qr-row"),info=el("div","home-qr-info"),a=el("a","","@"+r.handle);
const identity=el("div","home-qr-identity");a.href="/@"+encodeURIComponent(r.handle)+"?lang="+lang;identity.append(a);info.append(identity,el("span","",(r.h===1?(r.c===1?"MASTER":"PRO"):r.h===2?"FAN":"FUNNY")+" · H"+r.h+"C"+r.c+" · ISSF "+r.program));
const seriesLabel=globalThis.TrapResultView?.seriesLabel(r);if(seriesLabel){const tag=el("small","home-qr-series-label",seriesLabel);tag.title=seriesLabel;identity.append(tag);}
const score=el("strong","home-qr-score",String(r.score));score.setAttribute("aria-label",r.score+" / 25");
const strip=el("div","home-qr-strip");strip.setAttribute("role","img");strip.setAttribute("aria-label",r.outcomes.map(x=>x===1?"HIT1":x===2?"HIT2":"MISS").join(", "));
for(const x of r.outcomes)strip.append(el("span",x===1?"hit1":x===2?"hit2":"miss"));e.append(info,score,strip);return e}
function render(rows){list.replaceChildren(...rows.slice(0,5).map(row));const rest=rows.slice(5,25);extra.replaceChildren(...rest.map(row));more.hidden=!rest.length;if(!rest.length)more.open=false;label.textContent=(lt?(more.open?"MAŽIAU":"DAUGIAU"):(more.open?"LESS":"MORE"))+(more.open?"":" ("+rest.length+")");}
more.addEventListener("toggle",()=>{const n=extra.children.length;label.textContent=(lt?(more.open?"MAŽIAU":"DAUGIAU"):(more.open?"LESS":"MORE"))+(more.open?"":" ("+n+")");});
let pending=false;
async function refresh(){if(pending||document.hidden)return;pending=true;try{const res=await fetch("/api/result-receipt?recent=1",{cache:"no-store",credentials:"omit"});if(!res.ok)throw Error("unavailable");const data=await res.json();if(!Array.isArray(data.series))throw Error("invalid");const rows=data.series.filter(valid).slice(0,25);render(rows);status.textContent=rows.length?"":lt?"Viešų QR serijų dar nėra.":"No public QR series yet.";status.hidden=rows.length>0;}catch{render([]);status.hidden=false;status.textContent=lt?"Rezultatai laikinai nepasiekiami.":"Results temporarily unavailable."}finally{pending=false}}
refresh();setInterval(refresh,60000);document.addEventListener("visibilitychange",()=>{if(!document.hidden)refresh()});
})();