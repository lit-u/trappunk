"use strict";
(()=>{
 const $=id=>document.getElementById(id),emblems={"clay":"🎯","fox":"🦊","owl":"🦉","rocket":"🚀","wave":"🌊","bolt":"⚡","crown":"👑","star":"⭐","alien":"👽","stone":"🗿","chili":"🌶️","skull":"💀","tooth":"🦷","cockroach":"🪳","mushroom":"🍄","shrimp":"🦐","ufo":"🛸","lobster":"🦞","underpants":"🩲","troll":"🧌"},newEmblems={"alien":"👽","stone":"🗿","chili":"🌶️","skull":"💀","tooth":"🦷","cockroach":"🪳","mushroom":"🍄","shrimp":"🦐","ufo":"🛸","lobster":"🦞","underpants":"🩲","troll":"🧌"},themes={"violet":"#634c9a","ocean":"#185b78","forest":"#276949","sunset":"#a95d39","pink":"#d42887","lime":"#a7db28","black":"#171717"},labels={"alien":["Ateivis","Alien"],"stone":["Akmeninis veidas","Stone Face"],"chili":["Aštrus pipiras","Hot Chili"],"skull":["Kaukolė","Skull"],"tooth":["Pašėlęs dantis","Crazy Tooth"],"cockroach":["Tarakonas","Cockroach"],"mushroom":["Pašėlęs grybas","Mad Mushroom"],"shrimp":["Pašėlusi krevetė","Crazy Shrimp"],"ufo":["Skraidanti lėkštė","UFO"],"lobster":["Pašėlęs omaras","Mad Lobster"],"underpants":["Apatiniai","Underpants"],"troll":["Trolis","Troll"],"violet":["Violetinė","Violet"],"ocean":["Mėlyna","Blue"],"forest":["Žalia","Green"],"sunset":["Oranžinė","Orange"],"pink":["Rožinė","Pink"],"lime":["Salotinė","Lime"],"black":["Juoda","Black"]};
 let state=null,ref=null,token=null,generation=0,data=null,busy=false,loading=false,service=false,emblem="clay",theme="violet";
 const T=(a,b)=>state?.lang==="lt"?a:b;
 const node=(tag,text,cls)=>{const e=document.createElement(tag);if(text!=null)e.textContent=text;if(cls)e.className=cls;return e;};
 async function request(b){const r=await fetch("/api/owner-club",{method:"POST",headers:{"Content-Type":"application/json"},cache:"no-store",body:JSON.stringify({...b,recoveryToken:token})});if(!r.ok)throw Error("unavailable");return r.json();}
 function status(a,b){$("owner-club-status").textContent=T(a,b);}
 function picks(){
  for(const [id,items,selected,change] of [["owner-club-emblems",Object.hasOwn(newEmblems,emblem)?newEmblems:{...newEmblems,[emblem]:emblems[emblem]||"🎯"},emblem,k=>emblem=k],["owner-club-themes",themes,theme,k=>theme=k]]){const box=$(id);box.replaceChildren();for(const [k,v] of Object.entries(items)){const b=node("button",id.endsWith("emblems")?v:"●","club-option");b.type="button";const label=labels[k]?T(...labels[k]):k;b.setAttribute("aria-label",label);b.title=label;b.setAttribute("aria-pressed",String(k===selected));b.dataset.value=k;if(id.endsWith("themes"))b.style.color=v;b.onclick=()=>{change(k);picks();};box.append(b);}}
  const preview=$("club-avatar-preview");preview.dataset.theme=theme;$("club-avatar-preview-fallback").textContent=emblems[emblem]||"🎯";
 }
 function render(){
  const panel=$("owner-club-panel"),notice=$("owner-club-tab-status");panel.hidden=!data||(!data.club&&data.hasMembership===true&&!!state?.profile?.clubMemberPilot);notice.hidden=!!data||!!state?.profile?.clubMemberPilot&&!service;notice.dataset.msg=loading?"clubLoading":"clubUnavailable";notice.textContent=loading?T("Kraunamas klubas…","Loading club…"):T("Klubas šiuo metu nepasiekiamas.","Club is currently unavailable.");$("club-public-settings").classList.toggle("has-club",!!data?.club);window.TrapClubStats?.setOwnerClub(!!data?.club);window.TrapClubAccess?.sync({club:data?.club,credential:token,lang:state?.lang});if(!data){$("owner-club-home").hidden=true;window.TrapClubhouseInline?.sync($("owner-club-home"),null);window.TrapClubAvatar?.sync({club:false,credential:null,lang:state?.lang});return;}
  const club=data.club,card=$("owner-club-card");card.replaceChildren();
  if(club){const box=node("div",null,"owner-club-display");box.dataset.theme=club.theme;const face=node("span",emblems[club.emblem]||"🎯","owner-club-emblem"),info=node("div",null,"owner-club-info");face.id="club-avatar-fallback";const canvas=node("canvas",null,"club-avatar-square");canvas.id="club-avatar-canvas";canvas.hidden=true;canvas.setAttribute("role","img");canvas.setAttribute("aria-label",T("Klubo avataras","Club avatar"));info.append(node("strong",club.name),node("p",club.city||""),node("small",club.members+" "+T("narys / nariai","member(s)")+" · "+club.mySeries+" "+T("mano QR serijų","my QR series")));box.append(face,canvas,info);card.append(box);}
  else {const a=node("a",T("RASTI KLUBĄ","FIND A CLUB"));a.href="/club?lang="+(state?.lang||"lt");card.append(a);}
  $("owner-club-home").hidden=!club;window.TrapClubhouseInline?.sync($("owner-club-home"),club?{club,credential:token,lang:state?.lang}:null);$("owner-club-note").textContent=club?"":data.hasVerifiedSeries===false?T("Klubui įkurti išsaugok bent vieną patvirtintą QR seriją savo profilyje.","Save at least one verified QR series in your profile to create a club."):data.hasMembership===true?T("Jau priklausai klubui.","You already belong to a club."):T("Sukurk savo klubą.","Create your club.");
  window.TrapClubAvatar?.sync({club:!!club,credential:token,lang:state?.lang});
  $("owner-club-open").classList.toggle("club-edit-quiet",!!club);$("owner-club-open").hidden=!club&&!data.canCreate;$("owner-club-open").textContent=club?T("Redaguoti klubą","Edit club"):T("+ Sukurti klubą","+ Create club");
  $("owner-club-name-label").textContent=T("Klubo pavadinimas","Club name");$("owner-club-city-label").textContent=T("Miestas (neprivalomas)","City (optional)");$("owner-club-emblem-label").textContent=T("Emblema","Emblem");$("owner-club-theme-label").textContent=T("Spalva","Color");$("owner-club-consent-label").textContent=T("Kuriu privatų klubą. Nenaudoju asmens kontaktų ar adreso.","I am creating a private club. No personal contact details or addresses.");$("owner-club-save").textContent=T("Išsaugoti","Save");$("owner-club-cancel").textContent=T("Atšaukti","Cancel");
 }
 $("owner-club-open").onclick=()=>{if(busy||!data)return;const c=data.club;$("owner-club-name").value=c?.name||"TrapFan Club";$("owner-club-city").value=c?.city||"";emblem=c?.emblem||"alien";theme=c?.theme||"violet";$("owner-club-consent-row").hidden=!!c;$("owner-club-consent").required=!c;$("owner-club-consent").checked=false;$("owner-club-form").hidden=false;window.TrapClubAvatar?.reset();picks();};
 $("owner-club-cancel").onclick=()=>{$("owner-club-form").hidden=true;window.TrapClubAvatar?.reset();};
 $("owner-club-form").onsubmit=async e=>{e.preventDefault();if(busy||!data||!token)return;busy=true;$("owner-club-save").disabled=true;const g=generation;
  try{const b={action:data.club?"edit":"create",name:$("owner-club-name").value,city:$("owner-club-city").value,country:data.club?.country||"",emblem,theme};if(b.action==="create")b[state?.profile?.youthPilot?"consent":"adult"]=$("owner-club-consent").checked;const r=await request(b);if(g!==generation)return;data=r;$("owner-club-form").hidden=true;window.TrapClubAvatar?.reset();status("Išsaugota.","Saved.");render();void window.TrapClubStats?.refresh();}
  catch{if(g===generation)status("Nepavyko išsaugoti. Bandyk dar kartą.","Could not save. Try again.");}
  finally{busy=false;$("owner-club-save").disabled=false;}
 };
 async function sync(next){
  state=next;
  if(!next.profile?.restrictedPilot||next.profile.youthPilot&&!next.profile.youthClubsEnabled||!next.credential||next.publicView||next.demo){generation++;ref=null;token=null;data=null;service=false;$("owner-club-form").hidden=true;render();return;}
  if(ref===next.profile&&token===next.credential){render();return;}
  if(token!==next.credential){data=null;service=false;$("owner-club-form").hidden=true;render();}
  ref=next.profile;token=next.credential;const g=++generation;loading=true;render();
  try{const cap=await fetch("/api/owner-club",{cache:"no-store"}).then(r=>r.ok?r.json():null);if(g!==generation)return;service=cap?.selfService===true;if(!cap?.enabled||next.profile?.clubMemberPilot&&!service){data=null;render();return;}const r=await request({action:"load"});if(g!==generation)return;data=r;render();}
  catch{if(g===generation){data=null;render();}}
  finally{if(g===generation){loading=false;render();}}
 }
 window.TrapOwnerClub={sync};
})();
