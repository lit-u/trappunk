/* Private profile extension. All real decisions are server-side. No credential
 * is sent in a URL, persisted by this module, logged or used on a public profile. */
(()=>{"use strict";
const $=id=>document.getElementById(id);
const words={
 lt:{messages:"ŽINUTĖS",teams:"KOMANDOS",myTeams:"Mano komandos",noTeams:"Dar nepriklausai komandai.",noMessages:"Žinučių nėra.",demo:"DEMO · išgalvoti dalyviai, duomenys neišsaugomi",role:"Demonstracijos dalyvis",admin:"TRAPFAN ADMIN",self:"Tu",inbox:"Gautos ir siųstos žinutės",support:"Susisiekti su administratoriumi",broadcast:"Pranešimas visiems",event:"Kvietimas į renginį (15+)",team:"Komandos pokalbis",pm:"Asmeninė žinutė",recipient:"Dalyvio ID (TF-100002)",text:"Žinutė",send:"Siųsti",refresh:"Atnaujinti",markRead:"Perskaityta",readAll:"Pažymėti rodomas perskaitytomis",new:"Nauja",create:"Sukurti komandą · ADMIN",name:"Komandos pavadinimas",size:"Komandos dydis",invite:"Kviesti narį",accept:"Priimti",decline:"Atmesti",leave:"Palikti komandą",archive:"Užbaigti komandą",leaveConfirm:"Pasikeitus sudėčiai, ši komandos versija uždaroma. Individualūs rezultatai liks. Tęsti?",requestTeam:"Prašyti sukurti komandą",teamRequest:"Norėčiau sukurti komandą: ",draft:"Renkama sudėtis",active:"Aktyvi",archived:"Archyvas",invited:"Kvietimas",accepted:"Narys",former:"Buvęs narys",declined:"Atmesta",pending:"Laukiama sutikimo",teamChatRule:"Komandos pokalbis nuo 10+. Moderuojamas; nesiųsk asmeninių kontaktų.",teamChatLocked:"Komandos pokalbis neprieinamas pagal privataus profilio nustatymus.",eventRule:"Kvietimai į renginius nuo 15+.",pmRule:"PM nuo 18+, tik abiem sutikus. Amžiaus grupė deklaruojama, ne patvirtinta.",pmEnable:"Leisti asmenines žinutes",pmDisable:"Išjungti asmenines žinutes",pmUnavailable:"PM neprieinamos. Su administratoriumi gali susisiekti visada.",contacts:"Kontaktai",contactRequest:"Siųsti bendravimo kvietimą",block:"Blokuoti",unblock:"Atblokuoti",blocked:"Blokuojami dalyviai",report:"Pranešti",reportReason:"Pranešimo priežastis",abuse:"Netinkamas elgesys",spam:"Šlamštas",unsafe:"Nesaugus turinys",other:"Kita",reports:"Pranešimai apie pažeidimus",review:"Peržiūrėta",suspend:"Sustabdyti pokalbius",unsuspend:"Atkurti pokalbius",suspendHint:"Sustabdo TEAM ir PM, bet palieka pagalbos kanalą.",confirmSendAll:"Siųsti šį pranešimą visiems esamiems dalyviams?",ok:"Atlikta.",forbidden:"Šis veiksmas neleidžiamas.",not_available:"Nepasiekiama.",invalid_request:"Patikrink įvestus duomenis.",already_member:"Dalyvis jau yra tokio dydžio komandoje.",team_full:"Komandoje nėra laisvų vietų.",already_invited:"Kvietimas jau pateiktas.",team_exists:"Tokia komanda jau yra.",contact_details:"Komandos ir PM pokalbiuose nesidalyk privačiais kontaktais ar nuorodomis.",rate_limit:"Per daug veiksmų. Bandyk vėliau.",unavailable:"Nepavyko pasiekti žinučių. Bandyk vėliau.",profile_required:"Prisijunk prie savo profilio.",community_closed:"Žinutės dar neįjungtos.",confirmBlock:"Blokuoti šį dalyvį?",unknown:"Nežinoma",newInvites:"Nauji kvietimai",all:"Visos",safety:"Žinutės privačios; komandos pokalbius prižiūri administratorius. Pažeidimus galima pranešti. Nenaudok asmeninių kontaktų.",moderate:"Administravimas"},
 en:{messages:"MESSAGES",teams:"TEAMS",myTeams:"My teams",noTeams:"You are not in a team yet.",noMessages:"No messages.",demo:"DEMO · fictional players; nothing is saved",role:"Demo participant",admin:"TRAPFAN ADMIN",self:"You",inbox:"Inbox and sent messages",support:"Contact administrator",broadcast:"Message everyone",event:"Event invitation (15+)",team:"Team chat",pm:"Private message",recipient:"Participant ID (TF-100002)",text:"Message",send:"Send",refresh:"Refresh",markRead:"Mark read",readAll:"Mark displayed messages read",new:"New",create:"Create team · ADMIN",name:"Team name",size:"Team size",invite:"Invite member",accept:"Accept",decline:"Decline",leave:"Leave team",archive:"Archive team",leaveConfirm:"Changing the roster archives this team version. Individual results are preserved. Continue?",requestTeam:"Request a team",teamRequest:"I'd like to create a team: ",draft:"Forming roster",active:"Active",archived:"Archived",invited:"Invitation",accepted:"Member",former:"Former member",declined:"Declined",pending:"Awaiting consent",teamChatRule:"Team chat from 10+. Moderated; don't share private contacts.",teamChatLocked:"Team chat unavailable under your private profile settings.",eventRule:"Event invitations from 15+.",pmRule:"PM from 18+, with mutual consent. Age groups are self-declared, not verified.",pmEnable:"Allow private messages",pmDisable:"Disable private messages",pmUnavailable:"PM unavailable. You can always contact admin.",contacts:"Contacts",contactRequest:"Send contact invitation",block:"Block",unblock:"Unblock",blocked:"Blocked participants",report:"Report",reportReason:"Reason",abuse:"Abusive behaviour",spam:"Spam",unsafe:"Unsafe content",other:"Other",reports:"Safety reports",review:"Reviewed",suspend:"Suspend chat",unsuspend:"Restore chat",suspendHint:"Stops TEAM and PM, but keeps support available.",confirmSendAll:"Send this message to all current participants?",ok:"Done.",forbidden:"This action is not permitted.",not_available:"Unavailable.",invalid_request:"Check your input.",already_member:"Already in a team of this size.",team_full:"No slots available.",already_invited:"Invitation already exists.",team_exists:"This team already exists.",contact_details:"Do not share private contact details or links in member chat.",rate_limit:"Too many actions. Try again later.",unavailable:"Could not load messages. Try again later.",profile_required:"Sign in to your profile.",community_closed:"Messaging is not enabled yet.",confirmBlock:"Block this participant?",unknown:"Unknown",newInvites:"New invitations",all:"All",safety:"Messages are private; team chat is moderated by admin. Report abuse. Don't share personal contact information.",moderate:"Administration"}};
Object.assign(words.lt,{club:"ETC pranešimas",clubAdmin:"Klubo administratorius",verified_tfgun_required:"Klubui steigti reikia patvirtinto TFGUN ir suaugusiojo profilio.",club_exists:"Toks klubo adresas jau užimtas.",founder_transfer_required:"Pirmiausia reikia perduoti klubo administravimą."});
Object.assign(words.en,{club:"ETC announcement",clubAdmin:"Club administrator",verified_tfgun_required:"A verified TFGUN and adult profile are required to create a club.",club_exists:"This club address is already taken.",founder_transfer_required:"Transfer club administration first."});
let ctx={},feature=false,checked=false,checking=false,loaded=null,mode="messages",busy=false,open=false,status="",epoch=0,who=100002,selectedFilter="all",supportPrefill="";
let lastLoad=0,lastTrigger=null;
const fixture=TrapCommunityDemo.create(),tr=k=>(words[ctx.lang]||words.lt)[k]||k;
const own=()=>!!ctx.profile&&!ctx.publicView&&(ctx.demo||!!ctx.credential);
const allowed=()=>own()&&(ctx.demo||feature);
const node=(tag,text,cls)=>{const e=document.createElement(tag);if(text!=null)e.textContent=String(text);if(cls)e.className=cls;return e;};
const button=(text,action,cls="secondary")=>{const e=node("button",text,cls);e.type="button";e.disabled=busy;e.onclick=action;return e;};
const hint=text=>node("p",text,"small");
const heading=text=>node("h4",text);
const item=()=>node("div",null,"community-item");
const actions=()=>node("div",null,"community-actions");
const idLabel=id=>"TF-"+String(id).padStart(6,"0");
const selfId=()=>Number(loaded?.id?.slice(3));
function input(label,field,kind="text",opts={}){
 const row=node("label",label),i=document.createElement(kind==="textarea"?"textarea":kind==="select"?"select":"input");
 i.name=field;i.autocomplete="off";i.required=opts.required!==false;
 if(kind==="select"){for(const [v,t] of opts.options||[]){const o=node("option",t);o.value=v;i.append(o);}}
 else{if(kind!=="textarea")i.type=kind;i.maxLength=opts.max||1000;i.placeholder=opts.placeholder||"";if(opts.value)i.value=opts.value;}
 if(opts.value&&kind==="select")i.value=opts.value;
 row.append(i);return row;
}
function form(fields,label,submit){
 const f=node("form");f.append(...fields);const b=node("button",label,"primary");b.type="submit";b.disabled=busy;f.append(b);
 f.onsubmit=e=>{e.preventDefault();if(busy)return;const d=Object.fromEntries(new FormData(f));submit(d);};return f;
}
function details(label,content){const d=node("details");d.append(node("summary",label),content);return d;}
async function req(b){if(ctx.demo)return fixture.run(who,b);const r=await fetch("/api/community",{method:"POST",cache:"no-store",headers:{"Content-Type":"application/json"},body:JSON.stringify({...b,recoveryToken:ctx.credential})});const result=await r.json();if(!r.ok)throw Error(result.error||"unavailable");return result;}
async function run(b,{quiet=false}={}){
 if(!allowed()||busy)return;busy=true;const e=epoch; if(!quiet)status=""; // do not destroy typed text while waiting
 for(const x of $("community-content").querySelectorAll("button"))x.disabled=true;
 try{const x=await req(b);if(e!==epoch)return;loaded=x;lastLoad=Date.now();if(typeof drawCompetitionQR==="function")drawCompetitionQR();if(!quiet)status="ok";}
 catch(e2){if(e!==epoch)return;status=Object.hasOwn(words.lt,e2.message)?e2.message:"unavailable";if(b.action==="load")loaded=null;}
 finally{if(e===epoch){busy=false;render();}}
}
async function check(){if(!own()||ctx.demo||checked||checking)return;checking=true;const e=epoch;try{const r=await fetch("/api/community",{cache:"no-store"});if(e!==epoch)return;feature=r.ok&&(await r.json()).enabled===true;}catch{}finally{if(e===epoch){checking=false;checked=true;render();if(feature)run({action:"load"},{quiet:true});}}}
function show(m,trigger){mode=m;open=true;lastTrigger=trigger;status="";render();if(!loaded)run({action:"load"},{quiet:true});$("community-panel").scrollIntoView({block:"start",behavior:"auto"});$("community-title").focus({preventScroll:true});}
function compose(kind,{participantId,teamId,clubId,placeholder,value,adminTarget=false}={}){
 const fields=[];if(adminTarget)fields.push(input(tr("recipient"),"participantId","text",{max:9,placeholder:"TF-100002"}));
 fields.push(input(tr("text"),"text","textarea",{max:1000,placeholder,value}));
 return form(fields,tr("send"),d=>{
  if(kind==="broadcast"&&!confirm(tr("confirmSendAll")))return;
  run({action:"send",kind,participantId:d.participantId||participantId,teamId,clubId,text:d.text});
 });
}
function safety(row,message){if(message.sender===selfId())return;
 const controls=actions(), reportForm=form([input(tr("reportReason"),"reason","select",{options:["abuse","spam","unsafe","other"].map(x=>[x,tr(x)])})],tr("report"),d=>run({action:"report",messageId:message.id,reason:d.reason}));
 controls.append(details(tr("report"),reportForm));
 if(["pm","team"].includes(message.kind))controls.append(button(tr("block"),()=>{if(confirm(tr("confirmBlock")))run({action:"block",participantId:message.sender});},"text-action"));
 row.append(controls);
}
function displayMessages(parent){
 const filter=node("label",tr("inbox")),sel=node("select");for(const v of ["all","broadcast","support","event","team","pm",...(loaded.etc?["club"]:[])]){const o=node("option",tr(v));o.value=v;sel.append(o);}sel.value=selectedFilter;sel.onchange=()=>{selectedFilter=sel.value;render();};filter.append(sel);parent.append(filter);
 const shown=loaded.messages.filter(m=>selectedFilter==="all"||m.kind===selectedFilter);
 const unread=shown.filter(m=>!m.read);if(unread.length)parent.append(button(tr("readAll"),()=>run({action:"read",messageIds:unread.map(m=>m.id)}),"text-action"));
 if(!shown.length)parent.append(hint(tr("noMessages")));
 for(const m of shown){const row=item();if(!m.read)row.classList.add("community-new");
  const name=m.senderName==="admin"?tr("admin"):m.senderName==="self"?tr("self"):m.senderName==="clubAdmin"?tr("clubAdmin"):m.senderName;
  const type=m.kind==="team"?loaded.teams.find(t=>t.id===m.teamId)?.name||tr("team"):m.kind==="club"?"ETC "+(loaded.clubs.find(c=>c.id===m.clubId)?.name||""):tr(m.kind);
  row.append(node("strong",type+" · "+name));
  const when=new Date(m.createdAt);row.append(hint((Number.isFinite(when.getTime())?when.toLocaleString(ctx.lang==="lt"?"lt-LT":"en-GB"):"")+(m.read?"":" · "+tr("new"))));
  if(loaded.admin&&(m.kind==="support"||m.kind==="event"))row.append(hint(idLabel(m.recipient)));
  row.append(node("p",m.text,"community-message"));
  if(!m.read)row.append(button(tr("markRead"),()=>run({action:"read",messageIds:[m.id]}),"text-action"));
  if(loaded.admin&&m.kind==="support"&&m.recipient!==selfId())row.append(details(tr("support")+" · "+idLabel(m.recipient),compose("support",{participantId:m.recipient})));
  safety(row,m);parent.append(row);
 }
}
function pmSection(parent){
 parent.append(heading("PM"),hint(tr("pmRule")));
 if(!loaded.rights.pm){parent.append(hint(tr("pmUnavailable")));return;}
 parent.append(button(tr(loaded.pmOptIn?"pmDisable":"pmEnable"),()=>run({action:"pmOptIn",enabled:!loaded.pmOptIn})));
 if(!loaded.pmOptIn)return;
 parent.append(form([input(tr("recipient"),"participantId","text",{max:9,placeholder:"TF-100003"})],tr("contactRequest"),d=>run({action:"requestContact",participantId:d.participantId})));
 for(const c of loaded.contacts){const row=item();row.append(node("strong",c.name+" · "+idLabel(c.id)),hint(tr(c.state)));
  const buttons=actions();if(c.state==="pending"&&c.requestedBy!==selfId()){buttons.append(button(tr("accept"),()=>run({action:"respondContact",participantId:c.id,accept:true})),button(tr("decline"),()=>run({action:"respondContact",participantId:c.id,accept:false})));}else if(c.state==="accepted")row.append(compose("pm",{participantId:c.id}));
  buttons.append(button(tr("block"),()=>{if(confirm(tr("confirmBlock")))run({action:"block",participantId:c.id});},"text-action"));row.append(buttons);parent.append(row);
 }
}
function messageView(parent){
 if(loaded.admin){parent.append(heading(tr("moderate")),details(tr("broadcast"),compose("broadcast")),details(tr("support"),compose("support",{adminTarget:true})),details(tr("event"),compose("event",{adminTarget:true})));
  const moderation=node("div");moderation.append(hint(tr("suspendHint")),form([input(tr("recipient"),"participantId","text",{max:9})],tr("suspend"),d=>run({action:"suspend",participantId:d.participantId})),form([input(tr("recipient"),"participantId","text",{max:9})],tr("unsuspend"),d=>run({action:"unsuspend",participantId:d.participantId})));
  parent.append(details(tr("moderate"),moderation));
  for(const r of loaded.reports){const row=item();row.append(node("strong",tr("reports")+" · "+tr(r.reason)),hint(idLabel(r.sender)+" · "+tr(r.kind)),node("p",r.text,"community-message"),button(tr("review"),()=>run({action:"reviewReport",reportId:r.id})));parent.append(row);}
 }else {const support=compose("support",{value:supportPrefill});const d=details(tr("support"),support);if(supportPrefill){d.open=true;supportPrefill="";}parent.append(d,hint(tr("eventRule")));}
 displayMessages(parent);pmSection(parent);
 if(loaded.blocks.length){parent.append(heading(tr("blocked")));for(const b of loaded.blocks){const row=node("div",null,"community-row");row.append(node("span",idLabel(b.id)),button(tr("unblock"),()=>run({action:"unblock",participantId:b.id})));parent.append(row);}}
}
function clubLife(row,c){
 const l=c.life,lt=ctx.lang==="lt",T=(a,b)=>lt?a:b,day=v=>String(v||"").slice(0,10);
 const awards={founder:T("Steigėjas","Founder"),contribution:T("Nuopelnai klubui","Club contribution"),progress:T("Pažanga","Progress"),fair_play:T("Garbingas žaidimas","Fair play"),team_spirit:T("Komandos dvasia","Team spirit")};
 const kinds={celebration:T("Šventė","Celebration"),training:T("Treniruotė","Training"),meeting:T("Susitikimas","Meeting"),match:T("Varžybų planas","Match plan")};
 const feed=node("div",null,"etc-life-feed");
 feed.append(heading(T("Klubo gyvenimas","Club life")));
 const activity=[];
 for(const a of l.awards)activity.push({at:a.at,text:"🏅 "+a.name+" · "+awards[a.kind]});
 for(const p of l.perfect)activity.push({at:p.at,text:"🎯 "+p.name+" · 25/25 · H"+p.h+"C"+p.c+" · "+T("QR pasiekimas","QR achievement")});
 for(const p of l.joins)activity.push({at:p.at,text:"+"+" "+p.name+" · "+T("Prisijungė prie ETC","Joined ETC")});
 for(const p of l.birthdays.filter(b=>b.date===l.today))feed.append(node("strong","🎂 "+T("Su gimtadieniu, ","Happy birthday, ")+p.name+"!"));
 for(const p of activity.sort((a,b)=>new Date(b.at)-new Date(a.at)).slice(0,12)){
  const line=node("div",null,"etc-life-line");line.append(node("strong",p.text),hint(new Date(p.at).toLocaleDateString(lt?"lt-LT":"en-GB")));feed.append(line);
 }
 row.append(feed);
 const cal=node("div",null,"etc-life-feed");cal.append(heading("CALENDAR"));
 for(const b of l.birthdays.slice(0,10))cal.append(hint(b.date+" · 🎂 "+b.name));
 for(const e of l.calendar.slice(0,30)){
  const line=item();line.append(node("strong",e.occurrence+" · "+e.title),hint(kinds[e.kind]+" · "+e.going+" "+T("dalyvaus","going")+(e.annual?" · "+T("kasmet","yearly"):"")));
  if(l.canAct){const a=actions();for(const [v,label] of [["yes",T("Dalyvausiu","Going")],["maybe",T("Galbūt","Maybe")],["no",T("Nedalyvausiu","Not going")]])a.append(button((e.myResponse===v?"✓ ":"")+label,()=>run({action:"clubRsvp",clubId:c.id,eventId:e.id,occurrence:e.occurrence,response:v})));line.append(a);}
  if(c.canManage)line.append(button(T("Atšaukti","Cancel"),()=>{if(confirm(T("Atšaukti renginį?","Cancel this event?")))run({action:"clubCalendarCancel",clubId:c.id,eventId:e.id});},"text-action"));cal.append(line);
 }
 if(c.canManage)cal.append(details(T("Naujas įvykis","New event"),form([
  input(T("Pavadinimas","Title"),"title","text",{max:100}),input(T("Data","Date"),"date","date",{value:l.today}),
  input(T("Tipas","Type"),"kind","select",{options:Object.entries(kinds)}),
  input(T("Kartoti","Repeat"),"annual","select",{options:[["no",T("Vieną kartą","Once")],["yes",T("Kasmet (tik šventės)","Yearly (celebrations only)")]]})
 ],T("Įrašyti","Save"),d=>run({action:"clubCalendarAdd",clubId:c.id,...d,annual:d.annual==="yes"}))));
 row.append(cal);
 const trophy=node("div",null,"etc-life-feed");trophy.append(heading("TROPHIES"),hint(T("Klubo garbės apdovanojimai. Ne oficialios sportinės žvaigždės.","Club honors, not official sporting stars.")));
 for(const a of l.awards){const line=item();line.append(node("strong","🏅 "+a.name+" · "+awards[a.kind]));if(a.note)line.append(node("p",a.note));if(c.canManage)line.append(button(T("Atšaukti","Revoke"),()=>{if(confirm(T("Atšaukti apdovanojimą?","Revoke honor?")))run({action:"clubHonorRevoke",clubId:c.id,honorId:a.id});},"text-action"));trophy.append(line);}
 if(c.canManage&&l.awardCandidates.length)trophy.append(details(T("Suteikti apdovanojimą","Grant honor"),form([
  input(T("Narys","Member"),"participantId","select",{options:l.awardCandidates.map(p=>[String(p.id),p.name])}),
  input(T("Apdovanojimas","Honor"),"kind","select",{options:Object.entries(awards)}),
  input(T("Už ką","Note"),"note","text",{max:160,required:false})
 ],T("Suteikti","Grant"),d=>run({action:"clubHonor",clubId:c.id,...d,participantId:Number(d.participantId)}))));
 row.append(trophy);
 if(l.canAct)row.append(details(T("Mano privatumas klube","My club privacy"),form([
  input(T("Rodyti klube mano prisijungimą, naujus 25/25 QR ir klubo apdovanojimus","Share my membership, new 25/25 QR and club honors"),"share","select",{options:[["no",T("Ne","No")],["yes",T("Taip","Yes")]],value:l.pref.share?"yes":"no"}),
  input(T("Gimtadienis MM-DD (nebūtina, mato klubo nariai)","Birthday MM-DD (optional, visible to club members)"),"birthday","text",{max:5,required:false,value:l.pref.birthday,placeholder:"06-15"})
 ],T("Išsaugoti","Save"),d=>run({action:"clubLifePrefs",clubId:c.id,share:d.share==="yes",birthday:d.birthday}))));
}

function clubView(parent){
 const lt=ctx.lang==="lt",clubs=loaded.clubs||[];
 if(loaded.canCreateClub??loaded.admin)parent.append(details("NEW CLUB",form([
  input(lt?"Pavadinimas":"Name","name","text",{max:40}),
  input(lt?"Trumpas pavadinimas QR":"Short QR name","label","text",{max:20,required:false}),
  input(lt?"Miestas":"City","city","text",{max:40,required:false}),
  input(lt?"Šalis (LT)":"Country (LT)","country","text",{max:2,required:false})
 ],lt?"Įsteigti ETC":"Create ETC",d=>run({action:"createClub",name:d.name,label:d.label||undefined,city:d.city,country:(d.country||"").toUpperCase()}))));
 if(loaded.etc&&!loaded.canCreateClub)parent.append(hint(tr("verified_tfgun_required")));
 if(!clubs.length)parent.append(hint(lt?"Dar nepriklausai klubui.":"You are not in a club yet."));
 for(const c of clubs){
  const row=item();
  const hero=node("div",null,"etc-hero etc-"+(["ocean","forest","amber","violet"].includes(c.theme)?c.theme:"ocean"));
  hero.append(node("span","ETC · ETRAP CLUB","etc-kicker"),node("h3",c.name),node("p",[c.city,c.country].filter(Boolean).join(" · ")));
  if(c.motto)hero.append(node("p",c.motto,"etc-motto"));
  hero.append(node("strong",c.accepted+" "+(lt?"narių":"members")));
  row.append(hero);
  if(c.intro)row.append(node("p",c.intro,"community-message"));
  if(c.life)clubLife(row,c);
  if(loaded.etc&&c.myState==="accepted"){
   row.append(heading(lt?"Klubo pranešimai":"Club announcements"));
   const news=loaded.messages.filter(m=>m.kind==="club"&&m.clubId===c.id);
   if(!news.length)row.append(hint(tr("noMessages")));
   for(const m of news){const n=item();n.append(hint(new Date(m.createdAt).toLocaleDateString(lt?"lt-LT":"en-GB")),node("p",m.text,"community-message"));if(!m.read)n.append(button(tr("markRead"),()=>run({action:"read",messageIds:[m.id]}),"text-action"));safety(n,m);row.append(n);}
   if(c.canManage)row.append(compose("club",{clubId:c.id}));
   const ts=loaded.teams.filter(t=>t.clubId===c.id&&t.state!=="archived");
   row.append(heading(tr("teams")));for(const t of ts)row.append(hint(t.format+" · "+t.name+" · "+t.accepted+"/"+t.size));
  }
  if(loaded.etc&&c.canManage)row.append(details(lt?"Redaguoti klubo namus":"Edit club home",form([
   input(lt?"Šūkis":"Motto","motto","text",{max:100,required:false,value:c.motto}),
   input(lt?"Apie klubą":"About","intro","textarea",{max:500,required:false,value:c.intro}),
   input(lt?"Stilius":"Theme","theme","select",{options:[["ocean","Ocean"],["forest","Forest"],["amber","Amber"],["violet","Violet"]],value:c.theme||"ocean"})
  ],lt?"Išsaugoti":"Save",d=>run({action:"updateClubHome",clubId:c.id,...d}))));
  if(c.members?.length)row.append(hint(c.members.map(m=>m.name+" ("+tr(m.state)+")").join(" · ")));
  if(c.myState==="invited"){const a=actions();a.append(button(tr("accept"),()=>run({action:"respondClub",clubId:c.id,accept:true})),button(tr("decline"),()=>run({action:"respondClub",clubId:c.id,accept:false})));row.append(a);}
  if((c.canManage??loaded.admin)&&c.state==="active")row.append(form([input(tr("recipient"),"participantId","text",{max:9,placeholder:"TF-100002"})],tr("invite"),d=>run({action:"inviteClub",clubId:c.id,participantId:d.participantId})));
  if(c.myState==="accepted"&&!c.isFounder)row.append(button(tr("leave"),()=>{if(confirm(tr("leaveConfirm")))run({action:"leaveClub",clubId:c.id});},"text-action"));
  parent.append(row);
 }
}
function teamView(parent){
 parent.append(hint(tr("teamChatRule")));
 if(loaded.admin||(loaded.clubs||[]).some(c=>c.canManage))parent.append(details(loaded.admin?tr("create"):(ctx.lang==="lt"?"Sukurti klubo komandą":"Create club team"),form([input(tr("name"),"name","text",{max:40}),input(tr("size"),"format","select",{options:[["x1+1","x1+1"],["x2","x2"],["x3","x3"],["x5","x5"]]}),input(ctx.lang==="lt"?"Klubas":"Club","clubId","select",{options:[...(loaded.admin?[["","—"]]:[]),...(loaded.clubs||[]).filter(c=>c.state==="active"&&(c.canManage??loaded.admin)).map(c=>[c.id,c.name])]})],tr("create"),d=>run({action:"createTeam",name:d.name,format:d.format,clubId:d.clubId||null}))));
 else parent.append(button(tr("requestTeam"),()=>{mode="messages";supportPrefill=tr("teamRequest");render();}));
 if(!loaded.teams.length)parent.append(hint(tr("noTeams")));
 for(const t of loaded.teams){const row=item();row.append(node("strong",(t.format||("x"+t.size))+" "+t.name),hint(tr(t.state)+" · "+(t.state==="archived"?"—":t.accepted+"/"+t.size)+(t.myState?" · "+tr(t.myState):"")));
  if(t.members.length){row.append(hint(t.members.map(m=>m.name+" ("+tr(m.state)+")"+(loaded.admin?" "+idLabel(m.id):"")).join(" · ")));}
  if(t.myState==="invited"&&t.state==="draft"){const a=actions();a.append(button(tr("accept"),()=>run({action:"respondTeam",teamId:t.id,accept:true})),button(tr("decline"),()=>run({action:"respondTeam",teamId:t.id,accept:false})));row.append(a);}
  if((t.canManage??loaded.admin)&&t.state==="draft"&&t.accepted+t.invited<t.size)row.append(form([input(tr("recipient"),"participantId","text",{max:9,placeholder:"TF-100002"})],tr("invite"),d=>run({action:"inviteTeam",teamId:t.id,participantId:d.participantId})));
  if(t.state==="active"&&(loaded.admin||t.myState==="accepted"&&loaded.rights.teamChat)){
   const chat=node("div");const messages=loaded.messages.filter(m=>m.kind==="team"&&m.teamId===t.id).slice(0,20);
   for(const m of messages){const message=node("div",null,"community-item");message.append(node("strong",m.senderName==="self"?tr("self"):m.senderName==="admin"?tr("admin"):m.senderName),node("p",m.text,"community-message"));if(!m.read)message.append(button(tr("markRead"),()=>run({action:"read",messageIds:[m.id]}),"text-action"));safety(message,m);chat.append(message);}
   chat.append(compose("team",{teamId:t.id}));row.append(details(tr("team"),chat));
  }else if(t.state==="active"&&t.myState==="accepted")row.append(hint(tr("teamChatLocked")));
  if(t.state!=="archived"&&((t.canManage??loaded.admin)||t.myState==="accepted"))row.append(button(tr((t.canManage??loaded.admin)?"archive":"leave"),()=>{if(confirm(tr("leaveConfirm")))run({action:(t.canManage??loaded.admin)?"archiveTeam":"leaveTeam",teamId:t.id});},"text-action"));
  parent.append(row);
 }
}
function render(){
 const showEntry=allowed();$("community-entry").hidden=!showEntry;$("community-panel").hidden=!showEntry||!open;
 const count=$("community-count"),alert=$("community-alert");
 $("community-messages").textContent="✉ "+tr("messages");
 $("community-teams").textContent=tr("teams");
 $("community-clubs").textContent=ctx.lang==="lt"?"KLUBAI":"CLUBS";
 $("community-clubs").setAttribute("aria-expanded",String(open&&mode==="clubs"));
 $("community-messages").setAttribute("aria-expanded",String(open&&mode==="messages"));
 $("community-teams").setAttribute("aria-expanded",String(open&&mode==="teams"));
 const invitations=(loaded?.teams||[]).filter(t=>t.myState==="invited"&&t.state==="draft").length+(loaded?.contacts||[]).filter(c=>c.state==="pending"&&c.requestedBy!==selfId()).length;
 const n=(loaded?.unread||0)+invitations+(loaded?.clubs||[]).filter(c=>c.myState==="invited").length;alert.hidden=!showEntry||!n;count.hidden=!n;count.textContent=n>99?"99+":String(n);
 alert.setAttribute("aria-label",tr("messages")+" · "+String(n));alert.setAttribute("aria-expanded",String(open&&mode==="messages"));
 if(!showEntry||!open)return;
 $("community-title").textContent=mode==="clubs"?(ctx.lang==="lt"?"KLUBAI":"CLUBS"):tr(mode);$("community-close").setAttribute("aria-label",ctx.lang==="lt"?"Uždaryti":"Close");
 const demoRole=$("community-demo-role");demoRole.hidden=!ctx.demo;demoRole.replaceChildren();
 if(ctx.demo){const label=input(tr("role"),"demo-id","select",{options:fixture.actors.map(p=>[String(p.id),p.name+" · "+p.group+" · "+idLabel(p.id)]),value:String(who)});label.querySelector("select").onchange=e=>{who=Number(e.target.value);loaded=null;selectedFilter="all";epoch++;busy=false;run({action:"load"},{quiet:true});};demoRole.className="community-demo-role";demoRole.append(hint(tr("demo")),label);}
 const parent=$("community-content");parent.replaceChildren();
 parent.append(button(tr("refresh"),()=>run({action:"load"},{quiet:true}),"text-action"),hint(tr("safety")));
 if(loaded){if(mode==="clubs")clubView(parent);else if(mode==="teams")teamView(parent);else messageView(parent);}
 $("community-status").textContent=status?tr(status):"";
}
function sync(next){
 const changed=ctx.profile?.id!==next.profile?.id||ctx.credential!==next.credential||ctx.demo!==next.demo||ctx.publicView!==next.publicView;
 const languageChanged=ctx.lang!==next.lang;ctx=next;
 if(changed){epoch++;loaded=null;feature=false;checking=false;checked=false;busy=false;open=false;status="";lastLoad=0;}
 if(!own()){render();return;}
 if(changed||languageChanged)render();
 if(ctx.demo){if(!loaded&&!busy)run({action:"load"},{quiet:true});}else check();
}
$("community-messages").onclick=()=>show("messages",$("community-messages"));$("community-teams").onclick=()=>show("teams",$("community-teams"));$("community-clubs").onclick=()=>show("clubs",$("community-clubs"));$("community-alert").onclick=()=>show("messages",$("community-alert"));$("community-close").onclick=()=>{open=false;render();(lastTrigger&&!lastTrigger.hidden?lastTrigger:$("community-messages")).focus();};
window.addEventListener("focus",()=>{if(allowed()&&!ctx.demo&&Date.now()-lastLoad>20000)run({action:"load"},{quiet:true});});
setInterval(()=>{if(allowed()&&!ctx.demo&&!open&&!document.hidden)run({action:"load"},{quiet:true});},60000);
globalThis.TrapCommunityProfile={sync,competitionClubs:()=>((loaded?.clubs||[]).filter(c=>c.state==="active"&&c.myState==="accepted").map(c=>({id:c.code,name:c.label,displayName:c.name})))};sync({profile,credential,publicView,demo:profileDemo,lang});
})();
