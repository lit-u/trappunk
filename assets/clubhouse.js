"use strict";
(()=>{
 function mount(root=document,options=null){
 const embedded=!!options,$=id=>root.querySelector("#"+id),params=new URLSearchParams(location.search),demo=!embedded&&params.get("demo")==="1",ownerMode=embedded||!demo&&params.get("owner")==="1",endpoint=ownerMode?"/api/clubhome":"/api/clubhouse";
 let lang=(embedded?options.lang:params.get("lang"))==="en"?"en":"lt",token=embedded?options.credential:null,state={canCreate:false,clubs:[]},busy=false,editor=null;
 const emblems={clay:"🎯",fox:"🦊",owl:"🦉",rocket:"🚀",wave:"🌊",bolt:"⚡",crown:"👑",star:"⭐"};
 const avatars={silhouette:"👤",punk:"🤘",goth:"🦇",emo:"🎧",ghost:"👻",neon:"💜",diva:"✨",witch:"🧙",rockabilly:"🎸",grandpa:"🧔",professor:"🧪",alien:"👽",robot:"🤖",vampire:"🧛",fox:"🦊",owl:"🦉"};
 const themes=["violet","ocean","forest","sunset"],formats={"x2":2,"x1+1":2,"x3":3,"x5":5};
 const T=(lt,en)=>lang==="lt"?lt:en,el=(tag,txt,cls)=>{const e=document.createElement(tag);if(txt!=null)e.textContent=txt;if(cls)e.className=cls;return e;};
 const btn=(txt,fn,cls)=>{const e=el("button",txt,cls);e.type="button";e.disabled=busy;e.onclick=fn;return e;};
 const accent=theme=>themes.includes(theme)?theme:"violet";
 const status=msg=>$("status").textContent=msg;
 const err=e=>({verified_device_required:T("Klubui įkurti reikia vieno patvirtinto TFGUN.","A verified TFGUN is required to start a club."),primary_required:T("Atverk pagrindinį profilį.","Open your primary profile."),already_member:T("Jau yra toks kvietimas, narystė arba pavadinimas.","That invitation, membership or name already exists."),club_membership_required:T("Pirma prisijunk prie klubo.","Join the club first."),mixed_category_conflict:T("Mišriai komandai reikia vieno vyro ir vienos moters.","Mixed teams need one male and one female."),mixed_category_required:T("Mišriai komandai reikia nurodytos kategorijos profilyje.","A declared category is needed for mixed teams."),capacity:T("Visos vietos užimtos.","All slots are taken."),not_available:T("Šis veiksmas nepasiekiamas.","This action is unavailable."),invalid_request:T("Patikrink pavadinimą arba slapyvardį.","Check the name or handle.")}[e.message]||T("Nepavyko. Bandyk dar kartą.","Could not save. Try again."));
 function sample(){return {canCreate:true,clubs:[{id:"demo-family",name:"ŠEIMOS SAKALAI",city:"Šventoji",country:"LT",emblem:"fox",theme:"violet",owner:true,membership:"accepted",charts:false,members:[{id:"dad",self:true,handle:"Tėtis",avatar:"grandpa",state:"accepted"},{id:"kid-a",handle:"Lėkštelių karalius",avatar:"robot",state:"accepted"},{id:"kid-b",handle:"Kosmoso lapė",avatar:"alien",state:"accepted"}],teams:[{id:"demo-x2",name:"Žaibai",size:2,format:"x2",emblem:"bolt",theme:"ocean",state:"active",ready:2,membership:"accepted",charts:false,demoMembers:["dad","kid-a"]},{id:"demo-x3",name:"Kosmoso patrulis",size:3,format:"x3",emblem:"rocket",theme:"sunset",state:"draft",ready:1,membership:"accepted",charts:false,demoMembers:["dad"]}]}]};}
 function identity(){if(embedded){$("new-club").hidden=true;return;}document.documentElement.lang=lang;$("lang").textContent=T("EN","LT");$("profile-link").href="/me?lang="+lang;$("charts-link").href="/community-charts-preview.html?lang="+lang;$("charts-link").hidden=ownerMode;$("demo-link").href="?demo=1&lang="+lang;$("demo-link").textContent=T("IŠBANDYTI DEMO","TRY DEMO");$("demo-link").hidden=demo;$("subtitle").textContent=ownerMode?T("Tavo tikras klubas. Naujų narių registracija dar uždaryta.","Your real club. New member registration is not open yet."):T("Sukurk savo klubą. Surink komandą. Žaiskite kartu.","Start a club. Build your team. Play together.");$("new-club").textContent=T("+ NAUJAS KLUBAS","+ NEW CLUB");$("demo-note").hidden=!demo;$("demo-note").textContent=T("DEMO · išgalvota šeima, viskas tik šiame lange. Pakeisk vardus, avatarus, kurk komandas. Duomenys nesiunčiami.","DEMO · fictional family, this tab only. Change names and avatars, create teams. Nothing is submitted.");}
 function section(title,action){const d=el("div",null,"section-head");d.append(el("h3",title));if(action)d.append(action);return d;}
 function memberCard(c,m){const d=el("div",null,"member"),face=el("span",avatars[m.avatar]||"👤","face");if(demo){const b=btn("",()=>edit("demoAvatar",c,null,m));b.append(face);d.append(b);}else d.append(face);d.append(el("strong",m.self?T("Aš","Me"):m.handle?(demo?m.handle:"@"+m.handle):T("Narys","Member")));if(m.state==="invited")d.append(el("small",T("Pakviestas","Invited")));return d;}
 function teamCard(c,t){
  const d=el("article",null,"team theme-"+accent(t.theme)),head=el("div",null,"team-head"),info=el("div");
  info.append(el("h4",t.name),el("span",t.format+" · "+t.ready+"/"+t.size,"format"));head.append(el("span",emblems[t.emblem]||"⚡","team-icon"),info);d.append(head);
  const slots=el("div",null,"slots");slots.setAttribute("aria-label",t.ready+"/"+t.size);for(let i=0;i<t.size;i++)slots.append(el("span",i<t.ready?"✓":"+","slot"+(i<t.ready?" filled":"")));d.append(slots,el("p",t.state==="active"?T("Komanda pasiruošusi!","Team ready!"):T("Renkam komandą…","Building the team…"),"small"));
  const actions=el("div",null,"actions");
  if(t.membership==="invited")actions.append(btn(T("Prisijungti","Join"),()=>run({action:"respondTeam",teamId:t.id,accept:true}),"primary"),btn(T("Ne dabar","Not now"),()=>run({action:"respondTeam",teamId:t.id,accept:false})));
  if(c.owner&&t.state==="draft"){if(!ownerMode)actions.append(btn(T("+ Narys","+ Member"),()=>edit("inviteTeam",c,t)));if(!demo&&!t.membership)actions.append(btn(T("+ Aš","+ Me"),()=>run({action:"inviteTeam",teamId:t.id,self:true})));}
  if(!ownerMode&&c.owner&&t.state==="active")actions.append(btn(t.charts?T("CHARTS: ON","CHARTS: ON"):T("CHARTS: OFF","CHARTS: OFF"),()=>run({action:"setTeamCharts",teamId:t.id,enabled:!t.charts})));
  if(demo&&c.owner)actions.append(btn(T("Stilius","Style"),()=>edit("demoTeamStyle",c,t)));
  if(c.owner||t.membership==="accepted")actions.append(btn(c.owner?T("Archyvuoti","Archive"):T("Palikti komandą","Leave team"),()=>{if(confirm(c.owner?T("Archyvuoti šią komandą?","Archive this team?"):T("Palikus komandą, ji bus archyvuota. Tęsti?","Leaving archives the team. Continue?")))run({action:c.owner?"archiveTeam":"leaveTeam",teamId:t.id});}));
  if(actions.children.length)d.append(actions);return d;
 }
 function render(){identity();$("new-club").hidden=embedded||!state.canCreate;$("new-club").disabled=busy;$("clubs").replaceChildren();
  if(!state.clubs.length){const d=el("div",null,"empty");d.append(el("h2",T("Tavo klubas dar negimė.","Your club is waiting.")),el("p",state.canCreate?T("Pradėk nuo vardo ir ženklo.","Start with a name and emblem."):T("Priimk kvietimą arba susiek patvirtintą TFGUN.","Accept an invitation or link a verified TFGUN.")));if(!embedded&&state.canCreate)d.append(btn(T("Sukurti klubą","Create club"),()=>edit("createClub"),"primary"));$("clubs").append(d);}
  for(const c of state.clubs){const d=el("section",null,"club theme-"+accent(c.theme)+(c.membership==="invited"?" invite":"")),head=el("div",null,"club-head"),info=el("div",null,"club-title");
   info.append(el("span",c.owner?T("MANO KLUBAS","MY CLUB"):c.membership==="invited"?T("KVIETIMAS","INVITATION"):"CLUB","tag"),el("h2",c.name),el("p",[c.city,c.country].filter(Boolean).join(" · "),"location"));const face=el("div",emblems[c.emblem]||"🎯","club-emblem");head.append(face,info);if(!embedded&&ownerMode&&typeof c.image==="string"&&c.image.length<=53336){void (async()=>{let bitmap;try{bitmap=await createImageBitmap(new Blob([Uint8Array.from(atob(c.image),x=>x.charCodeAt(0))],{type:"image/jpeg"}));if(bitmap.width!==bitmap.height||bitmap.width>320||!face.isConnected)return;const canvas=el("canvas",null,"club-photo");canvas.width=bitmap.width;canvas.height=bitmap.height;canvas.setAttribute("role","img");canvas.setAttribute("aria-label",T("Klubo nuotrauka","Club photo"));canvas.getContext("2d").drawImage(bitmap,0,0);face.replaceChildren(canvas);}catch{}finally{bitmap?.close();}})();}if(!embedded)d.append(head);
   if(c.membership==="invited"){const a=el("div",null,"actions");a.append(btn(T("Prisijungti!","Join!"),()=>run({action:"respondClub",clubId:c.id,accept:true}),"primary"),btn(T("Ne dabar","Not now"),()=>run({action:"respondClub",clubId:c.id,accept:false})));d.append(a);$("clubs").append(d);continue;}
   if(c.owner&&!ownerMode){const a=el("div",null,"club-actions");a.append(btn(T("Keisti stilių","Edit style"),()=>edit("editClub",c)),btn(c.charts?"CHARTS: ON":"CHARTS: OFF",()=>run({action:"setClubCharts",clubId:c.id,enabled:!c.charts})));d.append(a);}
   d.append(section(T("Mūsų žmonės","Our people")));const roster=el("div",null,"roster");for(const m of c.members||[])roster.append(memberCard(c,m));if(c.owner&&!ownerMode){const add=el("div",null,"member"),b=btn("",()=>edit(demo?"demoMember":"inviteClub",c));b.append(el("span","+","face plus-face"),el("strong",T("Pakviesti","Invite")));add.append(b);roster.append(add);}d.append(roster);
   d.append(section(T("Komandos","Teams"),c.owner?btn(T("+ Komanda","+ Team"),()=>edit("createTeam",c),"primary"):null));const grid=el("div",null,"teams");for(const t of c.teams||[])grid.append(teamCard(c,t));if(!grid.children.length)grid.append(el("div",T("Dar nėra komandų. Sugalvokit vardą!","No teams yet. Pick a name!"),"empty"));d.append(grid);window.TrapClubhouseLife?.mount(d,{club:c,demo,lang,token,ownerMode});$("clubs").append(d);
  }
 }
 function field(parent,label,key,value="",options=null){const l=el("label",null,"field");l.append(el("span",label));let e;if(options){e=el("select");for(const [v,s] of options){const o=el("option",s);o.value=v;o.selected=v===value;e.append(o);}}else{e=el("input");e.type="text";e.value=value;e.maxLength=40;}e.name=key;l.append(e);parent.append(l);return e;}
 function choices(parent,label,key,values,selected,kind="icon"){parent.append(el("p",label,"pick-label"));const row=el("div",null,"choices");editor.values[key]=selected;for(const [v,s] of values){const b=btn(s,()=>{editor.values[key]=v;for(const x of row.children)x.setAttribute("aria-pressed",String(x.dataset.value===v));},"choice "+(kind==="theme"?"swatch theme-"+v:kind==="format"?"choice-format":""));b.dataset.value=v;b.setAttribute("aria-label",v);b.setAttribute("aria-pressed",String(v===selected));row.append(b);}parent.append(row);}
 function edit(action,c=null,t=null,m=null){if(busy)return;editor={action,c,t,m,values:{}};const f=$("fields");f.replaceChildren();$("editor-status").textContent="";$("save").textContent=T("Išsaugoti","Save");
  if(["createClub","editClub","createTeam","demoTeamStyle"].includes(action)){
   const isClub=action==="createClub"||action==="editClub",v=isClub?(c||{}):(t||{});$("editor-title").textContent=isClub?T("Tavo klubo stilius","Your club style"):T("Komandos stilius","Team style");field(f,T("Pavadinimas","Name"),"name",v.name||"").required=true;
   if(isClub){field(f,T("Miestas (nebūtina)","City (optional)"),"city",v.city||"");const country=field(f,T("Šalies kodas (pvz. LT)","Country code (e.g. LT)"),"country",v.country||"");country.maxLength=2;}
   if(action==="createTeam")choices(f,T("Komandos formatas","Team format"),"format",Object.keys(formats).map(x=>[x,x]),"x2","format");
   choices(f,T("Ženklas","Emblem"),"emblem",Object.entries(emblems),v.emblem||(isClub?"fox":"bolt"));choices(f,T("Spalva","Color"),"theme",themes.map(x=>[x,"●"]),v.theme||"violet","theme");
  }else if(action==="demoAvatar"||action==="demoMember"){
   $("editor-title").textContent=T("Išsirink avatarą","Pick an avatar");field(f,T("Slapyvardis","Nickname"),"name",m?.handle||"").required=true;choices(f,T("Avataras","Avatar"),"avatar",Object.entries(avatars),m?.avatar||"robot");
  }else{
   $("editor-title").textContent=T("Pakviesk narį","Invite a member");$("save").textContent=T("Pakviesti","Invite");
   if(demo&&action==="inviteTeam"){const options=(c.members||[]).filter(m=>!(t.demoMembers||[]).includes(m.id)).map(m=>[m.id,m.handle]);field(f,T("Narys","Member"),"member",options[0]?.[0]||"",options);}
   else{const h=field(f,"@nick","handle","");h.placeholder="@nick";h.required=true;f.append(el("p",T("Kvietimą žmogus patvirtins savo CLUBHOUSE ekrane.","They accept the invitation in their own CLUBHOUSE."),"inline-note"));}
  }
  $("editor").showModal();
 }
 async function request(b){if(embedded&&!root.isConnected)throw Error("not_available");const r=await fetch(endpoint,{method:"POST",headers:{"Content-Type":"application/json"},cache:"no-store",body:JSON.stringify({...b,recoveryToken:token})});const d=await r.json();if(!r.ok)throw Error(d.error||"unavailable");return d;}
 function demoRun(b){const c=state.clubs.find(x=>x.id===b.clubId)||state.clubs.find(x=>x.teams.some(t=>t.id===b.teamId)),t=c?.teams.find(x=>x.id===b.teamId),id=()=>String(Math.random()).slice(2);
  if(b.action==="createClub"){state.clubs.push({id:id(),name:b.name,city:b.city,country:b.country,emblem:b.emblem,theme:b.theme,owner:true,membership:"accepted",charts:false,members:[{id:"dad",self:true,handle:"Tėtis",avatar:"grandpa",state:"accepted"}],teams:[]});}
  else if(b.action==="editClub")Object.assign(c,{name:b.name,city:b.city,country:b.country,emblem:b.emblem,theme:b.theme});
  else if(b.action==="demoAvatar"){const m=c.members.find(x=>x.id===b.memberId);Object.assign(m,{handle:b.name,avatar:b.avatar});}
  else if(b.action==="demoMember")c.members.push({id:id(),handle:b.name,avatar:b.avatar,state:"accepted"});
  else if(b.action==="createTeam")c.teams.push({id:id(),name:b.name,format:b.format,size:formats[b.format],emblem:b.emblem,theme:b.theme,ready:0,state:"draft",charts:false,demoMembers:[]});
  else if(b.action==="demoTeamStyle")Object.assign(t,{name:b.name,emblem:b.emblem,theme:b.theme});
  else if(b.action==="inviteTeam"){if(!b.member||t.ready>=t.size)throw Error("capacity");if(c.teams.some(x=>x.id!==t.id&&x.format===t.format&&x.demoMembers?.includes(b.member)))throw Error("already_member");t.demoMembers.push(b.member);t.ready=t.demoMembers.length;t.state=t.ready===t.size?"active":"draft";}
  else if(b.action==="setClubCharts")c.charts=b.enabled;
  else if(b.action==="setTeamCharts")t.charts=b.enabled;
  else if(b.action==="archiveTeam"||b.action==="leaveTeam")c.teams=c.teams.filter(x=>x.id!==t.id);
 }
 async function run(b,fromEditor=false){if(busy)return;busy=true;render();$("save").disabled=true;
  try{if(demo)demoRun(b);else state=await request(b);if(fromEditor)$("editor").close();status(T("Išsaugota!","Saved!"));}
  catch(e){if(fromEditor)$("editor-status").textContent=err(e);else status(err(e));}
  finally{busy=false;$("save").disabled=false;render();}
 }
 $("edit-form").onsubmit=e=>{e.preventDefault();if(!editor)return;const data=Object.fromEntries(new FormData(e.target));if("country" in data)data.country=data.country.trim().toUpperCase();const {action,c,t,m,values}=editor;run({action,...data,...values,...(c?{clubId:c.id}:{}),...(t?{teamId:t.id}:{}),...(m?{memberId:m.id}:{})},true);};
 $("new-club").onclick=()=>edit("createClub");$("close").onclick=()=>$("editor").close();if(!embedded)$("lang").onclick=()=>{lang=lang==="lt"?"en":"lt";render();};
 async function boot(){identity();if(demo){state=sample();render();return;}if(embedded)status(T("Kraunamas klubas…","Loading club…"));try{const cap=await fetch(endpoint,{cache:"no-store"}).then(r=>r.json());if(!cap.enabled){status(embedded?T("Klubas šiuo metu nepasiekiamas.","Club is currently unavailable."):T("Tikras CLUBHOUSE dar uždarytas. Išbandyk DEMO.","Live CLUBHOUSE is not open yet. Try DEMO."));return;}if(!embedded){try{token=localStorage.getItem("trapfan-participant-recovery-v1");}catch{token=null;}}if(!/^[a-f0-9]{64}$/.test(token||"")){status(T("Pirmiausia atverk pagrindinį PROFILE.","Open your primary PROFILE first."));return;}state=await request({action:"load"});status("");render();}catch(e){status(err(e));}}
 boot();
 }
 const mounted=new WeakMap();
 window.TrapClubhouseInline=Object.freeze({sync(host,opts){
  if(!host)return;
  if(!opts?.club||!opts.credential){host.shadowRoot?.replaceChildren();mounted.delete(host);return;}
  const key=JSON.stringify([opts.club.name,opts.club.city,opts.club.country,opts.club.theme,opts.club.emblem,opts.lang]);
  const old=mounted.get(host);if(old?.key===key&&old.credential===opts.credential)return;
  const shadow=host.shadowRoot||host.attachShadow({mode:"open"}),style=document.createElement("link"),root=document.createElement("main");
  style.rel="stylesheet";style.href="/assets/clubhouse.css";root.className="embedded-clubhome";
  root.innerHTML='<button type="button" class="primary" id="new-club" hidden></button><p id="status" role="status"></p><div id="clubs"></div><dialog id="editor"><form id="edit-form"><div class="dialog-head"><h2 id="editor-title"></h2><button type="button" id="close" class="quiet" aria-label="Close">×</button></div><div id="fields"></div><p id="editor-status" role="status"></p><button class="primary wide" type="submit" id="save"></button></form></dialog>';
  shadow.replaceChildren(style,root);mounted.set(host,{key,credential:opts.credential});mount(root,opts);
 }});
 if(document.getElementById("clubs")&&document.getElementById("edit-form"))mount();
})();
