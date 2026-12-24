"use strict";
(function(root){
 const copy=x=>JSON.parse(JSON.stringify(x));
 const names=["Kometa","Bitė","Vėjas","Raketa","Žaibas","Lapė"];
 const levels=["JUNIOR","JUNIOR PRO","JUNIOR MASTER"];
 const junior=p=>["2+","5+","10+","15+"].includes(p.age);
 const adult=p=>["18+","22+","60+"].includes(p.age);
 function initial(){return {group:"sport",classCode:"7A",actor:"founder",seq:0,competitions:[],selectedEvents:{},pending:null,selected:"",event:"fan",receipts:[],audit:[],players:[
 {id:"founder",alias:"Oldboy",age:"60+",group:"sport",role:"MEMBER",primary:true,access:true},
 {id:"sportfounder",alias:"Sporto klubo vadovas",age:"60+",group:"sport",role:"FOUNDER",primary:true,access:true},
 {id:"founder",alias:"Oldboy",age:"60+",group:"school",role:"FOUNDER",access:true},
 {id:"teacher",alias:"Mokytojas",age:"22+",group:"school",role:"REFEREE",access:true},
 {id:"founder",alias:"Oldboy",age:"60+",group:"family",role:"FOUNDER",access:true},
 {id:"familyref",alias:"Mama",age:"22+",group:"family",role:"REFEREE",access:true},
 {id:"a",alias:"Robotas",age:"10+",group:"school",classCode:"7A",role:"MEMBER",status:"JUNIOR",authorized:true,access:true,evidence:[],invite:false},
 {id:"b",alias:"Vėjas",age:"10+",group:"school",classCode:"7A",role:"MEMBER",status:"JUNIOR PRO",authorized:true,access:true,evidence:["PRO"],invite:false},
 {id:"c",alias:"Kometa",age:"10+",group:"school",classCode:"7A",role:"MEMBER",status:"JUNIOR",authorized:true,access:true,evidence:["PRO","MASTER"],invite:false},
 {id:"d",alias:"Lapė",age:"15+",group:"school",classCode:"7A",role:"MEMBER",status:"JUNIOR MASTER",authorized:true,access:true,evidence:["MASTER"],invite:true},
 {id:"h",alias:"Žaibas",age:"10+",group:"school",classCode:"7B",role:"MEMBER",status:"JUNIOR",authorized:true,access:true,evidence:[],invite:false},
 {id:"i",alias:"Žvaigždė",age:"10+",group:"school",classCode:"7B",role:"MEMBER",status:"JUNIOR PRO",authorized:true,access:true,evidence:["PRO"],invite:false},
 {id:"e",alias:"Pupa",age:"2+",group:"family",role:"MEMBER",status:"JUNIOR",authorized:true,access:false,evidence:[],invite:false},
 {id:"f",alias:"Bitė",age:"5+",group:"family",role:"MEMBER",status:"JUNIOR",authorized:true,access:false,evidence:[],invite:false},
 {id:"g",alias:"Raketa",age:"10+",group:"family",role:"MEMBER",status:"JUNIOR",authorized:true,access:true,evidence:[],invite:false}
 ]}}
 // group is the existing demo club ID, not a separate entity. Class is a school-only roster filter.
 const inClass=(s,p)=>p.group===s.group&&(s.group!=="school"||!p.classCode||p.classCode===s.classCode);
 const get=(s,id)=>s.players.find(p=>p.id===id&&inClass(s,p));
 const operator=s=>get(s,s.actor);
 const officiates=s=>{const p=operator(s);return !!p&&adult(p)&&p.access&&["FOUNDER","REFEREE"].includes(p.role)};
 const founder=s=>officiates(s)&&operator(s).role==="FOUNDER";
 const allowed=p=>adult(p)?p.access:junior(p)&&p.authorized;
 const selfAccess=p=>allowed(p)&&p.access&&(!junior(p)||["10+","15+"].includes(p.age));
 const memberships=(s,id=s.actor)=>s.players.filter(p=>p.id===id&&selfAccess(p));
 const primary=(s,id=s.actor)=>memberships(s,id).find(p=>p.primary)||null;
 const accounts=s=>Array.from(new Map(s.players.filter(selfAccess).map(p=>[p.id,p])).values());
 const clubs={sport:"Sporto klubas",family:"Šeimos klubas",school:"Mokykla · SUPERCLUB"};
 function switchClub(s,club){if(s.pending?.eventId&&club!==s.group)throw Error("Pirmiausia išsaugok arba atšauk nuskenuotą seriją");const m=memberships(s).find(p=>p.group===club);if(!m)throw Error("Nėra klubo prieigos");s.group=club;if(m.classCode)s.classCode=m.classCode;s.selected="";return s}
 function switchActor(s,id){const m=memberships(s,id);if(!m.length)throw Error("Nėra prieigos");s.actor=id;s.pending=null;s.selected="";return switchClub(s,(m.find(p=>p.primary)||m[0]).group)}
 const targets=s=>s.players.filter(p=>inClass(s,p)&&allowed(p)&&(officiates(s)||p.id===s.actor&&selfAccess(p)));
 function assignable(s,p){return !!p&&targets(s).some(x=>x.id===p.id)}
 const events={fan:{name:"JUNIOR CUP",discipline:"FAN",program:5,series:2},pro:{name:"JUNIOR PRO CUP",discipline:"PRO",program:5,series:2},open:{name:"OPEN CUP",discipline:"MASTER",program:5,series:2},training:{name:"Treniruotė",series:0}};
 function eventEligible(p,key){if(!allowed(p))return false;if(key==="training")return true;if(key==="fan")return junior(p)&&["10+","15+"].includes(p.age);if(key==="pro")return junior(p)&&["10+","15+"].includes(p.age)&&(p.age==="15+"||["JUNIOR PRO","JUNIOR MASTER"].includes(p.status));if(key==="open")return adult(p)||junior(p)&&["10+","15+"].includes(p.age)&&p.status==="JUNIOR MASTER"&&p.invite;return false}
 function authorizeDemo(s,id,value){if(!founder(s))throw Error("Tik Founder");const p=get(s,id);if(!p||!junior(p))throw Error("Netinkamas dalyvis");p.authorized=value===true;if(!p.authorized){p.access=false;p.invite=false}return s}
 function setReferee(s,id,value){if(!founder(s))throw Error("Tik Founder");const p=get(s,id);if(!p||!adult(p)||p.role==="FOUNDER"||!p.access)throw Error("Netinkamas teisėjas");p.role=value?"REFEREE":"MEMBER";return s}
 function createJunior(s,age){if(!officiates(s)||!["2+","5+","10+","15+"].includes(age))throw Error("Nėra teisės");const id="new-"+(++s.seq);s.players.push({id,alias:"Demo "+names[s.seq%names.length]+" "+s.seq,age,group:s.group,...(s.group==="school"?{classCode:s.classCode}:{}),role:"MEMBER",status:"JUNIOR",authorized:false,access:false,evidence:[],invite:false});return s}
 function setAccess(s,id,value){if(!founder(s))throw Error("Tik Founder");const p=get(s,id);if(!p||!junior(p)||!p.authorized||!["10+","15+"].includes(p.age))throw Error("Nėra autorizacijos");p.access=value===true;return s}
 function promote(s,id,status){if(!founder(s))throw Error("Tik Founder");const p=get(s,id);if(!p||!p.authorized||!["10+","15+"].includes(p.age)||!levels.includes(status))throw Error("Netinkamas dalyvis");if(status==="JUNIOR PRO"&&!p.evidence.includes("PRO")||status==="JUNIOR MASTER"&&!p.evidence.includes("MASTER"))throw Error("Trūksta demonstracinės kvalifikacijos");p.status=status;if(status!=="JUNIOR MASTER")p.invite=false;return s}
 function invite(s,id,value){if(!founder(s))throw Error("Tik Founder");const p=get(s,id);if(!p||!p.authorized||p.status!=="JUNIOR MASTER"||!["10+","15+"].includes(p.age))throw Error("Reikia JUNIOR MASTER ir autorizacijos");p.invite=value===true;return s}
 function scan(s,discipline,score,program=5){if(!operator(s)||!selfAccess(operator(s)))throw Error("Nėra prieigos");if(!["FUNNY","FAN","PRO","MASTER"].includes(discipline)||!Number.isInteger(score)||score<0||score>25||!Number.isInteger(program)||program<1||program>15)throw Error("Netinkama serija");s.pending={id:"DEMO-"+(++s.seq),discipline,score,program};s.selected="";return s}
 function claim(s,id,event="training"){const p=get(s,id),r=s.pending;if(!r||r.eventId||!assignable(s,p)||!eventEligible(p,event))throw Error("Priskyrimas neleidžiamas");if(s.receipts.some(x=>x.id===r.id))throw Error("Serija jau priskirta");const e=events[event];if(!e)throw Error("Nežinomos varžybos");if(event!=="training"){if(!officiates(s))throw Error("Varžybų rezultatą priskiria teisėjas");if(e.discipline!==r.discipline||e.program!==r.program)throw Error("Netinkami varžybų nustatymai");if(s.receipts.filter(x=>x.group===s.group&&x.player===id&&x.event===event).length>=e.series)throw Error("Visos serijos jau įskaitytos")}
 const receiptClub=event==="training"&&id===s.actor?(primary(s)?.group||s.group):s.group;
 s.receipts.push({...r,player:id,group:receiptClub,event,operator:s.actor});s.audit.push({id:r.id,player:id,operator:s.actor,group:receiptClub});s.pending=null;s.selected="";return s}
 function board(s,event){const e=events[event];if(!e||!e.series)return [];const rows=s.players.filter(p=>inClass(s,p)&&eventEligible(p,event)).map(p=>{const scores=s.receipts.filter(r=>r.group===s.group&&r.player===p.id&&r.event===event).map(r=>r.score);return {id:p.id,alias:p.alias,scores,total:scores.length?scores.reduce((a,b)=>a+b,0):null,complete:scores.length===e.series}});rows.sort((a,b)=>Number(b.complete)-Number(a.complete)||(b.total??-1)-(a.total??-1)||a.alias.localeCompare(b.alias));let rank=0,prev=null;return rows.map((r,i)=>{if(r.complete){if(prev!==r.total)rank=i+1;prev=r.total}return {...r,rank:r.complete?rank:null}})}
 
 const scope=s=>s.group+(s.group==="school"?":"+s.classCode:"");
 const hc={"1:1":"MASTER","1:2":"PRO","2:1":"FAN","2:2":"FAN","3:1":"FUNNY","3:2":"FUNNY"};
 const categoryOk=(p,category,division)=>{if(!allowed(p))return false;if(category==="open")return adult(p)||junior(p)&&["10+","15+"].includes(p.age)&&p.status==="JUNIOR MASTER"&&p.invite;if(category!=="all"&&p.age!==category)return false;if(adult(p))return true;if(["2+","5+"].includes(p.age))return division==="FUNNY";if(p.age==="10+")return division==="FAN"||division==="PRO"&&["JUNIOR PRO","JUNIOR MASTER"].includes(p.status)||division==="MASTER"&&p.status==="JUNIOR MASTER";return ["FAN","PRO","MASTER"].includes(division)};
 const candidates=(s,category,hcKey)=>targets(s).filter(p=>categoryOk(p,category,hc[hcKey]));
 const scopedEvents=s=>s.competitions.filter(e=>e.scope===scope(s));
 const selectedEvent=s=>scopedEvents(s).find(e=>e.id===s.selectedEvents[scope(s)])||null;
 function chooseEvent(s,id){if(s.pending?.eventId&&id!==s.pending.eventId)throw Error("Pirmiausia išsaugok arba atšauk nuskenuotą seriją");if(id&&!scopedEvents(s).some(e=>e.id===id))throw Error("Nėra varžybų");s.selectedEvents[scope(s)]=id||"";s.selected="";return s}
 function prepare(s,input){if(s.pending?.eventId)throw Error("Pirmiausia išsaugok arba atšauk nuskenuotą seriją");if(!officiates(s))throw Error("Tik Founder arba Referee");const name=String(input.name||"").trim(),date=String(input.date||""),division=hc[input.hc],category=input.category,programs=input.programs,roster=input.roster;
 if(!name||name.length>60||!/^\d{4}-\d{2}-\d{2}$/.test(date)||!division||!["all","2+","5+","10+","15+","18+","22+","60+","open"].includes(category)||!Array.isArray(programs)||programs.length<1||programs.length>8||programs.some(n=>!Number.isInteger(n)||n<1||n>15)||!Array.isArray(roster)||!roster.length||new Set(roster).size!==roster.length)throw Error("Patikrink varžybų nustatymus");
 const valid=candidates(s,category,input.hc);if(roster.some(id=>!valid.some(p=>p.id===id)))throw Error("Netinkamas dalyvis");const e={id:"EVENT-"+(++s.seq),scope:scope(s),group:s.group,classCode:s.group==="school"?s.classCode:null,name,date,hc:input.hc,discipline:division,category,programs:[...programs],roster:[...roster],status:"draft",slots:[]};s.competitions.push(e);chooseEvent(s,e.id);return e}
 function start(s){const e=selectedEvent(s);if(!officiates(s)||!e||e.status!=="draft")throw Error("Negalima pradėti");const valid=candidates(s,e.category,e.hc);if(e.roster.some(id=>!valid.some(p=>p.id===id)))throw Error("Dalyvių teisės pasikeitė");e.status="running";s.pending=null;s.selected="";return e}
 function copyEvent(s,date){const e=selectedEvent(s);if(!officiates(s)||!e)throw Error("Nėra varžybų");return prepare(s,{name:e.name,date:date||e.date,hc:e.hc,category:e.category,programs:e.programs,roster:e.roster})}
 const eligibleNow=(s,e,id)=>{const p=get(s,id);return !!p&&categoryOk(p,e.category,e.discipline)&&e.roster.includes(id)};
 function next(s,e=selectedEvent(s)){if(!e||e.status!=="running")return null;for(let round=0;round<e.programs.length;round++)for(const id of e.roster)if(eligibleNow(s,e,id)&&!e.slots.some(x=>x.player===id&&x.round===round))return {id,round,program:e.programs[round],hc:e.hc};return null}
 function nextFor(s,e,id){if(!eligibleNow(s,e,id))return null;for(let round=0;round<e.programs.length;round++)if(!e.slots.some(x=>x.player===id&&x.round===round))return {id,round,program:e.programs[round],hc:e.hc};return null}
 function demoScan(s){const e=selectedEvent(s),n=next(s,e);if(e?.status==="running"&&(!officiates(s)||!n))throw Error("Nėra kito dalyvio");const key=n?.hc||"2:2";scan(s,hc[key], [23,21,24,20,25,22][s.seq%6],n?.program||5);s.pending.hc=key;s.pending.eventId=n?e.id:null;s.selected=n?.id|| (officiates(s)?"":s.actor);return s}
 function saveCompetition(s,id){const e=selectedEvent(s),r=s.pending;if(!officiates(s)||!e||e.status!=="running"||!r||r.eventId!==e.id||!eligibleNow(s,e,id))throw Error("Priskyrimas neleidžiamas");const n=nextFor(s,e,id);if(!n||r.hc!==e.hc||r.discipline!==e.discipline||r.program!==n.program)throw Error("QR neatitinka dalyvio serijos H/C arba ISSF");if(s.receipts.some(x=>x.id===r.id))throw Error("Serija jau priskirta");
 s.receipts.push({...r,player:id,group:s.group,event:e.id,operator:s.actor,round:n.round});s.audit.push({id:r.id,player:id,operator:s.actor,group:s.group});e.slots.push({player:id,round:n.round,receipt:r.id,score:r.score});s.pending=null;s.selected="";if(e.roster.every(p=>e.programs.every((_,i)=>e.slots.some(x=>x.player===p&&x.round===i))))e.status="finished";return e}
 function competitionBoard(s,e=selectedEvent(s)){if(!e||e.scope!==scope(s))return [];const rows=e.roster.map((id,i)=>{const p=get(s,id);if(!p||!eligibleNow(s,e,id)||(!officiates(s)&&id!==s.actor))return null;const scores=e.programs.map((_,round)=>e.slots.find(x=>x.player===id&&x.round===round)?.score??null);return {id,number:i+1,alias:p.alias,scores,total:scores.some(x=>x!==null)?scores.reduce((a,b)=>a+(b??0),0):null,complete:scores.every(x=>x!==null)}}).filter(Boolean);const sorted=rows.filter(r=>r.complete).sort((a,b)=>b.total-a.total);return rows.map(r=>({...r,rank:r.complete?sorted.findIndex(x=>x.total===r.total)+1:null}))}
 const eventName=(s,id)=>s.competitions.find(e=>e.id===id)?.name||events[id]?.name||id;

 const api={scope,hc,candidates,scopedEvents,selectedEvent,chooseEvent,prepare,start,copyEvent,next,demoScan,saveCompetition,competitionBoard,eventName,initial,inClass,get,memberships,primary,accounts,clubs,switchClub,switchActor,operator,officiates,founder,allowed,selfAccess,targets,eventEligible,authorizeDemo,setReferee,createJunior,setAccess,promote,invite,scan,claim,board,events,levels,junior,adult,copy};
 if(typeof module==="object"&&module.exports)module.exports=api;else root.SharedQRModel=api;
})(typeof globalThis!=="undefined"?globalThis:this);