"use strict";
(()=>{
 const $=id=>document.getElementById(id),faces={robot:"🤖",alien:"👽",fox:"🦊",owl:"🦉",rocket:"🚀",star:"⭐",grandpa:"🧔",punk:"🤘"};
 const ages=["2+","5+","10+","15+","18+","22+","60+"];
 let state=null,ref=null,cred=null,generation=0,pending=null,available=false,loadFailed=false,busy=false,selected="",savedAlias="",members=[],demoCreated=0;
 const T=(lt,en)=>state?.lang==="lt"?lt:en;
 const el=(tag,text,cls)=>{const e=document.createElement(tag);if(text!=null)e.textContent=text;if(cls)e.className=cls;return e;};
 const button=(label,fn)=>{const b=el("button",label,"secondary family-button");b.type="button";b.onclick=fn;return b;};
 const msg=(lt,en)=>{$("family-status").textContent=T(lt,en);};
 const demoMembers=()=>[{id:"demo-robot",alias:"Robotas",ageGroup:"10+",avatar:"robot",series:2,best:[{h:3,c:2,score:24}],history:[{h:3,c:2,score:24},{h:3,c:2,score:21}],sunsTest:{balance:2,qrIntro:2}},{id:"demo-fox",alias:"Kosmoso lapė",ageGroup:"5+",avatar:"fox",series:1,best:[{h:3,c:1,score:22}],history:[{h:3,c:1,score:22}],sunsTest:{balance:1,qrIntro:1}}];
 async function request(b){const r=await fetch("/api/family",{method:"POST",headers:{"Content-Type":"application/json"},cache:"no-store",body:JSON.stringify({...b,recoveryToken:state.credential})});const d=await r.json();if(!r.ok)throw Error(d.error||"unavailable");return d;}
 function refreshChooser(){
  const box=$("family-choose"),opts=$("family-options");const show=available&&members.length>0&&state?.data&&(!state.demo||state.familyDemo)&&!state.saved&&!state.profileDemo&&!state.data.school&&(state.demo||state.data.verified===true);
  box.hidden=!show;opts.replaceChildren();if(loadFailed&&state?.data&&!state.saved&&!state.profileDemo&&!state.data.school){box.hidden=false;$("family-question").textContent="FAMILY";$("owner").hidden=true;$("record-celebration").hidden=true;return;}if(!show){if(savedAlias&&state?.saved){$("owner").hidden=false;$("owner").textContent=T("Išsaugota: ","Saved for: ")+savedAlias;}return;}
  if(selected!=="self"&&!members.some(m=>m.id===selected))selected="";
  $("family-question").textContent=T("Kas žaidė?","Who played?");
  for(const m of [{id:"self",alias:T("Aš","Me"),avatar:"grandpa"},...members]){
   const b=button("",()=>{selected=m.id;$("family-choose-status").textContent="";refreshChooser();});b.classList.add("family-choice");b.setAttribute("aria-pressed",String(selected===m.id));b.dataset.member=m.id;b.append(el("span",faces[m.avatar]||"👤","family-face"),el("span",m.alias));opts.append(b);
  }
  $("owner").hidden=selected!=="self";
  if(selected!=="self")$("record-celebration").hidden=true;
 }
 function draw(){
  $("family-panel").hidden=!available;if(!available){refreshChooser();return;}
  $("family-title").textContent="FAMILY";
  $("family-note").textContent=T("Privatūs šeimos profiliai. Be telefono, viešo @nick ar susirašinėjimo.","Private family profiles. No phone, public handle or chat.")+(state.demo?" · DEMO":" · QA");
  $("family-add").textContent=T("+ Šeimos narys","+ Family member");$("family-add").disabled=busy||members.length>=6;
  const list=$("family-list");list.replaceChildren();
  for(const m of members){
   const card=el("article",null,"family-card"),head=el("div",null,"family-card-head"),info=el("div");
   info.append(el("strong",m.alias),el("small",m.ageGroup+" · "+m.series+" "+T("ser.","series")));head.append(el("span",faces[m.avatar]||"👤","family-face"),info);
   if(m.sunsTest)head.append(el("strong",m.sunsTest.balance+" ☀️","family-suns"));
   const controls=el("div",null,"family-controls");controls.append(button(T("Keisti","Edit"),()=>editor(m)),button(T("Archyvuoti","Archive"),()=>{if(confirm(T("Archyvuoti profilį? Istorija išsaugoma, nauji QR nebepriskiriami.","Archive profile? History remains, new QR cannot be assigned.")))mutate({action:"archive",memberId:m.id});}));
   const details=el("details"),summary=el("summary",T("Rezultatai","Results"));details.append(summary);
   for(const a of m.history||[])details.append(el("p","H"+a.h+"C"+a.c+" · "+a.score+"/25","family-result"));
   if(!m.history?.length)details.append(el("p",T("Dar nėra serijų.","No series yet."),"small"));
   card.append(head,controls,details);list.append(card);
  }
  refreshChooser();
 }
 function editor(m){
  if(busy)return;const f=$("family-editor");f.hidden=false;f.dataset.id=m?.id||"";$("family-alias").value=m?.alias||"";
  $("family-age").value=m?.ageGroup||"10+";$("family-age").disabled=!!m;$("family-avatar").value=m?.avatar||"robot";
  $("family-confirm").hidden=!!m;$("family-consent").required=!m;$("family-consent").checked=false;
  $("family-alias-label").textContent=T("Slapyvardis","Nickname");$("family-age-label").textContent=T("Amžiaus grupė","Age group");
  $("family-avatar-label").textContent=T("Avataras","Avatar");$("family-consent-label").textContent=T("Tai mano valdomas privatus šeimos profilis; turiu teisę jį sukurti.","I am authorized to create this private family profile.");
  $("family-editor-save").textContent=T("Išsaugoti","Save");$("family-editor-cancel").textContent=T("Atšaukti","Cancel");$("family-alias").focus();
 }
 function demoAction(b){
  if(b.action==="create"){if(demoCreated>=4||members.length>=6)throw Error("family_capacity");demoCreated++;members.push({id:"demo-"+demoCreated,alias:b.alias,ageGroup:b.ageGroup,avatar:b.avatar,series:0,history:[],best:[],sunsTest:{balance:0,qrIntro:0}});}
  else if(b.action==="edit"){Object.assign(members.find(m=>m.id===b.memberId),{alias:b.alias,avatar:b.avatar});}
  else if(b.action==="archive"){members=members.filter(m=>m.id!==b.memberId);}
  return {members};
 }
 async function mutate(b){
  if(busy)return;busy=true;const g=generation;
  try{const r=state.demo?demoAction(b):await request(b);if(g!==generation)return;members=r.members;$("family-editor").hidden=true;msg("Išsaugota.","Saved.");}
  catch(e){if(g===generation)msg(e.message==="alias_taken"?"Toks slapyvardis jau yra.":e.message==="family_capacity"?"Pasiekta profilių riba.":"Nepavyko išsaugoti.",e.message==="alias_taken"?"Nickname already used.":e.message==="family_capacity"?"Profile limit reached.":"Could not save.");}
  finally{busy=false;if(g===generation)draw();}
 }
 async function sync(next){
  state=next;
  const eligible=!!next.profile&&!next.publicView&&!next.profile.restrictedPilot&&(next.demo||/^[a-f0-9]{64}$/.test(next.credential||""));
  if(!eligible){generation++;ref=null;cred=null;available=false;loadFailed=false;members=[];selected="";savedAlias="";pending=null;draw();return;}
  if(ref===next.profile&&cred===next.credential){draw();return;}
  const changed=cred!==next.credential;ref=next.profile;cred=next.credential;const g=++generation;
  if(changed){selected="";savedAlias="";members=[];available=false;loadFailed=false;}
  if(next.demo){if(!available)members=demoMembers();available=true;draw();return;}
  pending=(async()=>{try{
   const cap=await fetch("/api/family",{cache:"no-store"}).then(r=>r.ok?r.json():null);if(g!==generation)return;
   if(!cap){throw Error("family_unavailable");}if(!cap.enabled){if(available&&members.length)throw Error("family_unavailable");available=false;loadFailed=false;members=[];draw();return;}
   const d=await request({action:"load"});if(g!==generation)return;members=d.members;available=true;loadFailed=false;draw();
  }catch(e){if(g===generation){if(e.message==="family_forbidden"&&!available){members=[];loadFailed=false;}else{loadFailed=true;msg("FAMILY nepasiekiama. Atnaujink puslapį.","FAMILY unavailable. Reload the page.");}draw();}}})();
  await pending;if(g===generation)pending=null;
 }
 async function choose(){
  if(pending)await pending;
  if(state?.demo&&!state.familyDemo||state?.data?.school)return null;
  if(loadFailed){$("family-choose").hidden=false;$("family-choose-status").textContent=T("Nepavyko patikrinti FAMILY. Atnaujink puslapį.","Could not check FAMILY. Reload the page.");throw Error("family_choose");}
  if(!available||!members.length||state?.data?.school)return null;
  if(selected==="self")return null;
  const m=members.find(x=>x.id===selected);if(!m){$("family-choose-status").textContent=T("Pirmiausia pasirink, kas žaidė.","Select who played first.");throw Error("family_choose");}
  return {id:m.id,alias:m.alias};
 }
 async function claimSelected(m,proof,result){
  if(state.demo){
   const x=members.find(v=>v.id===m.id);if(!x)throw Error("family_not_found");
   x.history.unshift({...result});x.series++;
   const w=x.sunsTest;if(w&&w.qrIntro<10){w.qrIntro++;w.balance++;}
   if(w&&result.score===25)w.balance+=({"3:2":1,"3:1":2,"2:2":3,"2:1":4,"1:2":10,"1:1":15})[result.h+":"+result.c]||0;
   if(w&&result.score===24&&result.h===1)w.balance+=result.c===1?5:3;
   savedAlias=m.alias;draw();return {created:true,alias:m.alias};
  }
  const d=await request({action:"claim",memberId:m.id,token:proof});members=d.members;savedAlias=d.saved.alias;draw();return d.saved;
 }
 for(const age of ages){const o=el("option",age);o.value=age;$("family-age").append(o);}
 for(const [key,face] of Object.entries(faces)){const o=el("option",face+" "+key);o.value=key;$("family-avatar").append(o);}
 $("family-add").onclick=()=>editor(null);$("family-editor-cancel").onclick=()=>$("family-editor").hidden=true;
 $("family-editor").onsubmit=e=>{e.preventDefault();const id=e.target.dataset.id,alias=$("family-alias").value.trim(),avatar=$("family-avatar").value;
  mutate(id?{action:"edit",memberId:id,alias,avatar}:{action:"create",alias,avatar,ageGroup:$("family-age").value,guardianConsent:$("family-consent").checked});};
 window.TrapFamilyProfile={sync,choose,claimSelected};
})();
