"use strict";
(function(root){
 const copy=x=>JSON.parse(JSON.stringify(x));
 const names=["Kometa","Bitė","Vėjas","Raketa","Žaibas","Lapė"];
 const levels=["JUNIOR","JUNIOR PRO","JUNIOR MASTER"];
 const junior=p=>["2+","5+","10+","15+"].includes(p.age);
 const adult=p=>["18+","22+","60+"].includes(p.age);
 function initial(){return {group:"sport",classCode:"7A",actor:"founder",seq:0,pending:null,selected:"",event:"fan",receipts:[],audit:[],players:[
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
 function switchClub(s,club){const m=memberships(s).find(p=>p.group===club);if(!m)throw Error("Nėra klubo prieigos");s.group=club;if(m.classCode)s.classCode=m.classCode;s.selected="";return s}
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
 function claim(s,id,event="training"){const p=get(s,id),r=s.pending;if(!r||!assignable(s,p)||!eventEligible(p,event))throw Error("Priskyrimas neleidžiamas");if(s.receipts.some(x=>x.id===r.id))throw Error("Serija jau priskirta");const e=events[event];if(!e)throw Error("Nežinomos varžybos");if(event!=="training"){if(!officiates(s))throw Error("Varžybų rezultatą priskiria teisėjas");if(e.discipline!==r.discipline||e.program!==r.program)throw Error("Netinkami varžybų nustatymai");if(s.receipts.filter(x=>x.group===s.group&&x.player===id&&x.event===event).length>=e.series)throw Error("Visos serijos jau įskaitytos")}
 const receiptClub=event==="training"&&id===s.actor?(primary(s)?.group||s.group):s.group;
 s.receipts.push({...r,player:id,group:receiptClub,event,operator:s.actor});s.audit.push({id:r.id,player:id,operator:s.actor,group:receiptClub});s.pending=null;s.selected="";return s}
 function board(s,event){const e=events[event];if(!e||!e.series)return [];const rows=s.players.filter(p=>inClass(s,p)&&eventEligible(p,event)).map(p=>{const scores=s.receipts.filter(r=>r.group===s.group&&r.player===p.id&&r.event===event).map(r=>r.score);return {id:p.id,alias:p.alias,scores,total:scores.length?scores.reduce((a,b)=>a+b,0):null,complete:scores.length===e.series}});rows.sort((a,b)=>Number(b.complete)-Number(a.complete)||(b.total??-1)-(a.total??-1)||a.alias.localeCompare(b.alias));let rank=0,prev=null;return rows.map((r,i)=>{if(r.complete){if(prev!==r.total)rank=i+1;prev=r.total}return {...r,rank:r.complete?rank:null}})}
 const api={initial,inClass,get,memberships,primary,accounts,clubs,switchClub,switchActor,operator,officiates,founder,allowed,selfAccess,targets,eventEligible,authorizeDemo,setReferee,createJunior,setAccess,promote,invite,scan,claim,board,events,levels,junior,adult,copy};
 if(typeof module==="object"&&module.exports)module.exports=api;else root.SharedQRModel=api;
})(typeof globalThis!=="undefined"?globalThis:this);