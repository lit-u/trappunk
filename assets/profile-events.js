"use strict";
(()=>{
 const $=id=>document.getElementById(id);let current=null,generation=0;
 const T=(c,a,b)=>c.lang==="lt"?a:b;
 function clear(){const host=$("profile-event-calendars");host.replaceChildren();$("profile-event-status").textContent="";}
 async function post(url,b){const r=await fetch(url,{method:"POST",headers:{"Content-Type":"application/json"},cache:"no-store",body:JSON.stringify(b)});if(!r.ok)throw Error("unavailable");return r.json();}
 function mount(c,club){const host=document.createElement("section");host.className="profile-calendar-host";$("profile-event-calendars").append(host);const shadow=host.attachShadow({mode:"open"}),css=document.createElement("link"),root=document.createElement("main"),title=document.createElement("h3");css.rel="stylesheet";css.href="/assets/clubhouse.css";root.className="embedded-clubhome";title.textContent=club.name;root.append(title);shadow.append(css,root);window.TrapClubhouseLife.mount(root,{club,lang:c.lang,token:c.credential,ownerMode:true,demo:false,eventsOnly:true});}
 async function sync(c){if(!c.active||!c.profile||!c.credential||c.publicView||c.demo){generation++;current=null;clear();return;}const key=[c.profile.id,c.credential,c.lang].join("|");if(current===key)return;current=key;const g=++generation;clear();const status=$("profile-event-status");status.textContent=T(c,"Kraunama…","Loading…");
 try{const cap=await fetch("/api/clubhome",{cache:"no-store"}).then(r=>r.json());if(g!==generation)return;if(!cap.enabled)throw Error("closed");let clubs;
 if(c.profile.clubMemberPilot){if(!cap.multi)throw Error("closed");const data=await post("/api/club-membership",{action:"load",recoveryToken:c.credential});clubs=data.clubs;}
 else{const data=await post("/api/clubhome",{action:"load",recoveryToken:c.credential});clubs=data.clubs;}
 if(g!==generation)return;if(!Array.isArray(clubs))throw Error("unavailable");status.textContent=clubs.length?"":T(c,"Dar nepriklausai klubui.","You do not belong to a club yet.");for(const club of clubs)mount(c,club);
 }catch{if(g===generation){status.textContent=T(c,"Klubo kalendorius šiuo metu nepasiekiamas.","Club calendar is currently unavailable.");current=null;}}
 }
 window.TrapProfileEvents={sync};
})();