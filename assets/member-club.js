"use strict";
(()=>{
 const $=id=>document.getElementById(id);let token=null,epoch=0,rows=null,lang="lt",multi=false;const hosts=new Map();
 function clear(){for(const h of hosts.values())window.TrapClubhouseInline?.sync(h,null);hosts.clear();$("member-club-list").replaceChildren();}
 function render(){const visible=!!token;$("member-club-panel").hidden=!visible;if(!visible){clear();return;}$("owner-club-tab-status").hidden=true;const list=$("member-club-list"),T=(a,b)=>lang==="lt"?a:b;
 for(const [id,h] of hosts){if(!(rows||[]).some(c=>c.id===id)){window.TrapClubhouseInline?.sync(h,null);h.remove();hosts.delete(id);}}
 if(multi){for(const c of rows||[]){let host=hosts.get(c.id);if(!host){host=document.createElement("div");hosts.set(c.id,host);list.append(host);}window.TrapClubhouseInline?.sync(host,{club:c,credential:token,lang,member:true,onLeave:id=>{rows=(rows||[]).filter(x=>x.id!==id);render();}});}}
 else{list.replaceChildren();for(const c of rows||[]){const e=document.createElement("article");e.className="owner-club-display";e.dataset.theme=c.theme;const n=document.createElement("strong");n.textContent=c.name;const d=document.createElement("p");d.textContent=[c.city,c.country].filter(Boolean).join(" · ");e.append(n,d);list.append(e);}}
 $("member-club-status").textContent=rows?rows.length?"":T("Klubų nėra.","No clubs."):T("Kraunama arba nepasiekiama.","Loading or unavailable.");$("member-club-world").href="/challenge.html?section=clubs&lang="+lang;
 }
 async function refresh(){if(!token)return;const g=++epoch,credential=token;try{const cap=await fetch("/api/clubhome",{cache:"no-store"}).then(r=>r.json());if(g!==epoch)return;const enabled=cap.enabled&&cap.multi===true;const r=await fetch(enabled?"/api/club-membership":"/api/club-access",{method:"POST",headers:{"Content-Type":"application/json"},cache:"no-store",body:JSON.stringify({action:enabled?"load":"memberships",recoveryToken:credential})});if(!r.ok)throw Error();const d=await r.json();if(g!==epoch)return;const next=enabled?d.clubs:d.memberships;if(!Array.isArray(next))throw Error();if(multi!==enabled)clear();multi=enabled;rows=next;render();}catch{if(g===epoch){rows=null;clear();render();}}}
 window.TrapMemberClub={async sync(c){lang=c.lang;const next=c.profile?.clubMemberPilot&&!c.publicView&&!c.demo?c.credential:null;if(next===token){render();return;}epoch++;clear();token=next;rows=null;multi=false;render();if(next)await refresh();}};
 window.addEventListener("focus",()=>{if(token)void refresh();});
})();
