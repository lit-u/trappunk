"use strict";
(()=>{
 const demoStates=new Map();
 const el=(tag,text,cls)=>{const e=document.createElement(tag);if(text!=null)e.textContent=text;if(cls)e.className=cls;return e;};
 function initial(c){return {owner:c.owner,rights:{chat:true,events:true,pm:false},posts:[{id:"d1",kind:"announcement",text:"Šeštadienį – šeimos FUNNY iššūkis!",handle:"Tėtis",avatar:"grandpa",self:true},{id:"d2",kind:"chat",text:"Šiandien 24/25!",handle:"Robotas",avatar:"robot",self:false},{id:"d3",kind:"chat",text:"Rytoj bus 25!",handle:"Ateivis",avatar:"alien",self:false}],events:[{id:"d4",title:"FUNNY šeimos taurė",kind:"match",occurrence:"2027-01-09",response:null}],honors:[{id:"d5",kind:"team_spirit",handle:"Kosmoso lapė",note:"Už gerą nuotaiką"}],birthdays:[{handle:"Robotas",date:"2027-01-18"}],perfect:[{handle:"Ateivis",h:3,c:2}],prefs:{share:false,birthday:""}};}
 function mount(root,opts){
  const {club,demo,lang,token,ownerMode=false}=opts,T=(lt,en)=>lang==="lt"?lt:en;
  const validTabs=opts.chatOnly?(club.peerPm?["chat","pm"]:["chat"]):opts.eventsOnly?["events"]:opts.embedded?["chat","honors"]:["chat","events","honors"];let tab=null,data=null,working=false,generation=0;const section=el("section",null,"life-area"),nav=el("div",null,"life-nav"),body=el("div",null,"life-body");body.hidden=true;
  const tabs={chat:"💬 CHAT",pm:"PM",events:"📅 EVENTS",honors:"🏅 HONORS"};
  const labels={founder:T("Steigėjas","Founder"),contribution:T("Indėlis","Contribution"),progress:T("Pažanga","Progress"),fair_play:"Fair play",team_spirit:T("Komandos dvasia","Team spirit")};
  const faces={grandpa:"🧔",robot:"🤖",alien:"👽",fox:"🦊",owl:"🦉",punk:"🤘"};
  const button=(txt,fn,cls)=>{const b=el("button",txt,cls);b.type="button";b.onclick=fn;return b;};
  const status=el("p","","small");status.setAttribute("role","status");
  function demoAction(b){
   if(!demoStates.has(club.id))demoStates.set(club.id,club.id==="demo-family"?initial(club):{owner:club.owner,rights:{chat:true,events:true,pm:false},posts:[],events:[],honors:[],birthdays:[],perfect:[],prefs:{share:false,birthday:""}});const d=demoStates.get(club.id);
   if(b.action==="post")d.posts.push({id:String(Math.random()),kind:b.kind,text:b.text,handle:"Tėtis",avatar:"grandpa",self:true});
   if(b.action==="calendarAdd")d.events.push({id:String(Math.random()),title:b.title,kind:b.kind,occurrence:b.date,response:null});
   if(b.action==="calendarCancel")d.events=d.events.filter(e=>e.id!==b.eventId);
   if(b.action==="rsvp")d.events.find(e=>e.id===b.eventId).response=b.response;
   if(b.action==="prefs")d.prefs={share:b.share,birthday:b.share?b.birthday:""};
   if(b.action==="honor")d.honors.push({id:String(Math.random()),handle:b.handle,kind:b.kind,note:b.note});
   if(b.action==="honorRevoke")d.honors=d.honors.filter(h=>h.id!==b.honorId);
   return d;
  }
  async function request(b){
   if(demo)return demoAction(b);
   if(!root.isConnected)throw Error("closed");
   const endpoint=ownerMode?"/api/clubhome":"/api/clubhouse-life";const cap=await fetch(endpoint,{cache:"no-store"}).then(r=>r.json());if(!cap.enabled)throw Error("closed");
   const r=await fetch(endpoint,{method:"POST",headers:{"Content-Type":"application/json"},cache:"no-store",body:JSON.stringify({...b,action:ownerMode&&b.action==="load"?"lifeLoad":b.action,clubId:club.id,recoveryToken:token})});const d=await r.json();if(!r.ok){if(r.status===403){data=null;body.replaceChildren(status);}throw Error(d.error||"unavailable");}return d;
  }
  async function send(b){
   if(working)return;working=true;const g=++generation;status.textContent=T("Atnaujinama…","Loading…");try{data=await request(b);if(g===generation){render();status.textContent=b.action==="pmReport"?T("Pranešimas išsaugotas, kontaktas užblokuotas.","Report saved, contact blocked."):b.action==="report"?T("Pranešimas pateiktas.","Report submitted."):"";}}catch(e){if(g===generation)status.textContent=e.message==="closed"?T("Klubo gyvenimo pilotas dar uždarytas.","Club life pilot is not open yet."):e.message==="contact_details"?T("Kontaktų duomenų siųsti negalima.","Contact details are not allowed."):T("Veiksmas nepavyko.","Could not complete the action.");}finally{working=false;}
  }
  function input(form,label,name,type="text"){const l=el("label",null,"field"),i=el("input");i.type=type;i.name=name;i.required=true;l.append(el("span",label),i);form.append(l);return i;}
  function select(form,label,name,items){const l=el("label",null,"field"),s=el("select");s.name=name;for(const [v,t] of items){const o=el("option",t);o.value=v;s.append(o);}l.append(el("span",label),s);form.append(l);return s;}
  function formButton(form,label){const b=el("button",label,"primary");b.type="submit";form.append(b);}
  function render(){
   const content=el("div");body.replaceChildren(content,status);if(!data)return;
   if(tab==="pm"){
    content.append(el("p",T("Privačios žinutės tik tos pačios deklaruotos amžiaus grupės klubo nariams, abiem sutikus. Neskelbk asmeninių duomenų. Pranešus apie žinutę, jos kopija perduodama svetainės administratoriui, o kontaktas užblokuojamas.","Private messages only between club members in the same declared age group, with mutual consent. Do not share personal details. Reporting copies a message to the site administrator and blocks the contact."),"small"));
    content.append(button(T("Atnaujinti","Refresh"),()=>send({action:"pmLoad"}),"quiet"));
    for(const peer of data.peers||[]){const card=el("article",null,"life-post"),area=el("div");area.append(el("strong","@"+peer.handle));const action=(a,label)=>button(label,()=>send({action:a,handle:peer.handle}),"quiet");
     if(peer.state==="none")area.append(action("pmRequest",T("Kviesti susirašinėti","Request chat")));
     if(peer.state==="outgoing")area.append(el("p",T("Laukiama sutikimo","Awaiting consent")),action("pmDecline",T("Atšaukti","Cancel")));
     if(peer.state==="incoming")area.append(action("pmAccept",T("Sutinku","Accept")),action("pmDecline",T("Atmesti","Decline")));
     if(peer.state==="blocked")area.append(action("pmUnblock",T("Atblokuoti","Unblock")));
     if(peer.state!=="blocked")area.append(action("pmBlock",T("Blokuoti","Block")));
     if(peer.state==="accepted"){for(const m of peer.messages||[]){const line=el("p",(m.self?T("Aš","Me"):"@"+peer.handle)+": "+m.text);area.append(line);if(!m.self)area.append(button(T("Pranešti ir blokuoti","Report and block"),()=>{if(confirm(T("Pranešti administratoriui ir užblokuoti?","Report to administrator and block?")))send({action:"pmReport",handle:peer.handle,messageId:m.id});},"quiet"));}
      const form=el("form",null,"life-form"),input=el("textarea");input.required=true;input.maxLength=500;form.append(input);formButton(form,T("Siųsti","Send"));form.onsubmit=ev=>{ev.preventDefault();send({action:"pmSend",handle:peer.handle,text:input.value});};area.append(form);}
     card.append(area);content.append(card);}
   }else if(tab==="chat"){
    const list=el("div",null,"life-posts");for(const p of data.posts){const item=el("div",null,"life-post"+(p.kind==="announcement"?" announcement":"")),head=el("div",null,"life-post-head"),text=el("div");head.append(el("span",faces[p.avatar]||"👤","life-face"),el("strong",p.self?T("Aš","Me"):p.handle||T("Narys","Member")));if(p.kind==="announcement")head.append(el("small",T("PRANEŠIMAS","ANNOUNCEMENT")));text.append(head,el("p",p.text));item.append(text);if(!p.self&&!demo&&(!ownerMode||data.moderation))item.append(button(T("Pranešti","Report"),()=>{if(confirm(T("Pranešti apie netinkamą žinutę?","Report this message?")))send({action:"report",postId:p.id,reason:"unsafe"});},"quiet"));if(data.owner&&data.moderation)item.append(button(T("Paslėpti","Hide")+(p.reports?" ("+p.reports+")":""),()=>{if(confirm(T("Paslėpti šią žinutę?","Hide this message?")))send({action:"hidePost",postId:p.id});},"quiet"));list.append(item);}content.append(list);
    if(data.rights.chat){if(opts.chatOnly)content.append(el("p",T("Klubo pokalbis. Neskelbk kontaktų ar asmeninių duomenų. Netinkamas žinutes galima pranešti.","Club chat. Do not share contact or personal details. Report inappropriate messages."),"small"));const form=el("form",null,"life-form");const text=el("textarea");text.name="text";text.required=true;text.maxLength=1000;text.placeholder=T("Parašyk savo klubui…","Write to your club…");form.append(text);const kind=data.owner?select(form,T("Tipas","Type"),"kind",[["chat",T("Žinutė","Chat")],["announcement",T("Pranešimas","Announcement")]]):null;formButton(form,T("Siųsti","Send"));form.onsubmit=e=>{e.preventDefault();send({action:"post",text:text.value,kind:kind?.value||"chat"});};content.append(form);}
   }else if(tab==="events"){
    for(const b of data.birthdays||[]){const card=el("article",null,"life-event");card.append(el("small",b.date),el("h4","🎂 "+b.handle));content.append(card);}
    for(const e of data.events){const card=el("article",null,"life-event");card.append(el("small",e.occurrence),el("h4",e.title));const a=el("div",null,"actions");if(data.rights.events)for(const [v,label] of [["yes",T("Dalyvausiu","Going")],["maybe",T("Galbūt","Maybe")],["no",T("Negaliu","Can't")]]){const b=button(label,()=>send({action:"rsvp",eventId:e.id,occurrence:e.occurrence,response:v}),e.response===v?"primary":null);b.setAttribute("aria-pressed",String(e.response===v));a.append(b);}if(data.owner)a.append(button(T("Atšaukti","Cancel"),()=>{if(confirm(T("Atšaukti renginį?","Cancel this event?")))send({action:"calendarCancel",eventId:e.id});}));card.append(a);content.append(card);}
    if(!data.events.length)content.append(el("p",T("Kol kas renginių nėra.","No events yet."),"small"));
    if(data.owner){const f=el("form",null,"life-form"),title=input(f,T("Renginio pavadinimas","Event name"),"title"),date=input(f,T("Data","Date"),"date","date"),kind=select(f,T("Tipas","Type"),"kind",[["training",T("Treniruotė","Training")],["match",T("Varžybos","Match")],["meeting",T("Susitikimas","Meeting")],["celebration",T("Šventė","Celebration")]]);title.maxLength=100;formButton(f,T("+ Renginys","+ Event"));f.onsubmit=e=>{e.preventDefault();send({action:"calendarAdd",title:title.value,date:date.value,kind:kind.value,annual:false});};content.append(f);}
   }else if(tab==="honors"){
    for(const p of data.perfect||[]){const card=el("article",null,"life-event");card.append(el("small","🎯 25/25 · H"+p.h+"C"+p.c),el("h4",p.handle));content.append(card);}
    for(const h of data.honors){const card=el("article",null,"life-event");card.append(el("small","🏅 "+(labels[h.kind]||h.kind)),el("h4",h.handle),el("p",h.note||"","small"));if(data.owner)card.append(button(T("Atšaukti","Revoke"),()=>{if(confirm(T("Atšaukti apdovanojimą?","Revoke this honor?")))send({action:"honorRevoke",honorId:h.id});}));content.append(card);}
    if(data.owner){const f=el("form",null,"life-form"),handle=input(f,"@nick","handle"),kind=select(f,T("Apdovanojimas","Honor"),"kind",Object.entries(labels)),note=input(f,T("Už ką?","For what?"),"note");note.required=false;note.maxLength=160;formButton(f,T("Apdovanoti","Award"));f.onsubmit=e=>{e.preventDefault();send({action:"honor",handle:handle.value,kind:kind.value,note:note.value});};content.append(f);}
    const f=el("form",null,"life-form"),share=el("input");share.type="checkbox";share.checked=data.prefs.share;const l=el("label",null,"life-check");l.append(share,el("span",T("Sutinku rodyti klubo apdovanojimus","Share club honors")));f.append(l);const bd=input(f,T("Gimtadienis (MM-DD, neprivaloma)","Birthday (MM-DD, optional)"),"birthday");bd.required=false;bd.value=data.prefs.birthday||"";bd.maxLength=5;formButton(f,T("Išsaugoti","Save"));f.onsubmit=e=>{e.preventDefault();send({action:"prefs",share:share.checked,birthday:bd.value});};content.append(f);
   }
  }
  for(const key of validTabs){const b=button(tabs[key],()=>{if(working)return;tab=key;body.hidden=false;for(const x of nav.children)x.setAttribute("aria-pressed",String(x.dataset.tab===tab));body.replaceChildren(status);send({action:key==="pm"?"pmLoad":"load"});});b.dataset.tab=key;b.setAttribute("aria-pressed","false");nav.append(b);}
  section.append(nav,body);root.append(section);if(opts.eventsOnly){nav.hidden=true;nav.firstElementChild.click();}
 }
 window.TrapClubhouseLife=Object.freeze({mount});
})();
