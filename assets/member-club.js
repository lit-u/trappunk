"use strict";
(()=>{
 const $=id=>document.getElementById(id);let token=null,epoch=0,rows=null,lang="lt";
 function render(){const visible=!!token;$("member-club-panel").hidden=!visible;if(!visible)return;$("owner-club-tab-status").hidden=true;const list=$("member-club-list");list.replaceChildren();for(const c of rows||[]){const e=document.createElement("article");e.className="owner-club-display";e.dataset.theme=c.theme;const n=document.createElement("strong");n.textContent=c.name;const d=document.createElement("p");d.textContent=[c.city,c.country].filter(Boolean).join(" · ");e.append(n,d);list.append(e);}$("member-club-status").textContent=rows?rows.length?"":lang==="lt"?"Klubų nėra.":"No clubs.":lang==="lt"?"Kraunama arba nepasiekiama.":"Loading or unavailable.";$("member-club-world").href="/challenge.html?section=clubs&lang="+lang;}
 window.TrapMemberClub={async sync(c){lang=c.lang;const next=c.profile?.clubMemberPilot&&!c.publicView&&!c.demo?c.credential:null;if(next===token){render();return;}token=next;rows=null;const g=++epoch;render();if(!next)return;
 try{const r=await fetch("/api/club-access",{method:"POST",headers:{"Content-Type":"application/json"},cache:"no-store",body:JSON.stringify({action:"memberships",recoveryToken:next})});if(!r.ok)throw Error();const d=await r.json();if(g===epoch&&Array.isArray(d.memberships)){rows=d.memberships;render();}}catch{} }};
})();
