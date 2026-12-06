"use strict";
(function(root,factory){const node=typeof module==="object"&&module.exports;const api=factory(node?require("./profile-age-groups.js"):root.ProfileAgeGroups);if(node)module.exports=api;else root.TrapfanRecords=api;})(typeof globalThis!=="undefined"?globalThis:this,function(ages){
  const MODES=Object.freeze({MASTER:["H1C1"],PRO:["H1C2"],FAN:["H2C1","H2C2"],FUNNY:["H3C1","H3C2"]});
  const AGE_GROUPS=ages.groups,ageGroup=ages.fromAge;
  const modeFor=hc=>Object.keys(MODES).find(k=>MODES[k].includes(hc))||null;
  const SCOPES=Object.freeze(["world","events","schools","competitions"]);
  const EVENTS=Object.freeze([
    {slug:"palanga-pool-demo",scope:"events",title:{lt:"PALANGOS BASEINAS · DEMO",en:"PALANGA SWIMMING POOL · DEMO"},place:{lt:"Palanga, Lietuva",en:"Palanga, Lithuania"},date:"2026-12-06",description:{lt:"Išgalvotas renginio scenarijus, ne tikras paskelbtas renginys.",en:"Fictional event scenario, not an announced real event."}},
    {slug:"school-cup-demo",scope:"schools",title:{lt:"MOKYKLŲ TAURĖ · DEMO",en:"SCHOOL CUP · DEMO"},place:{lt:"Demo mokykla",en:"Demo school"},date:"2026-12-05",description:{lt:"Išgalvotos mokyklos įskaita. Tikrų mokinių duomenys nenaudojami.",en:"Fictional school division. No real student data."}},
    {slug:"compete-demo",scope:"competitions",title:{lt:"TF COMPETE · DEMO",en:"TF COMPETE · DEMO"},place:{lt:"Demo varžybos",en:"Demo competition"},date:"2026-12-04",description:{lt:"Sintetinis TF COMPETE vaizdas. Tai ne oficialios varžybos ir ne asmeniniai QR.",en:"Synthetic TF COMPETE view. Not an official competition and not personal QR."}}
  ]);
  const eventBySlug=slug=>EVENTS.find(e=>e.slug===slug)||null;
  function route(path,params){
    const m=/^\/events\/([^/]+)\/?$/.exec(path);
    const slug=m?m[1]:params.get("event");
    if(slug){const event=eventBySlug(slug);return event?{scope:event.scope,event,notFound:false}:{scope:"events",event:null,notFound:true};}
    const scope=params.get("scope");return {scope:SCOPES.includes(scope)?scope:"world",event:null,notFound:false};
  }
  // All fixtures are fictional and never come from participant or receipt tables.
  const players=[
    ["DEMO ALPHA","LT","Palanga","male",34,true,true,true,true,true],
    ["DEMO TAURAS","LT","Vilnius","male",62,true,true,true,true,true],
    ["DEMO FOX","LT","Palanga","female",27,true,true,true,true,true],
    ["DEMO MARCO","IT","Roma","male",21,true,true,true,true,true],
    ["DEMO LUNA","IT","Palermo","female",17,true,true,true,true,true],
    ["DEMO FALCON","PL","Warszawa","male",12,true,true,true,true,true],
    ["DEMO NORTH","EE","Tallinn","female",8,true,true,true,true,true],
    ["DEMO WOLF","LT","Kaunas","male",5,true,true,true,true,true],
    ["DEMO STAR","LT","Palanga","female",3,true,true,true,true,true],
    ["DEMO MIRA","LV","Rīga","female",45,true,true,false,false,false],
    ["DEMO PRIVATE","LT","Palanga","male",43,false,true,true,true,true],
    ["DEMO UNKNOWN",null,null,null,null,true,false,false,false,false]
  ].map(([nick,country,city,gender,age,publicProfile,countryPublic,cityPublic,genderPublic,agePublic],i)=>({id:"demo-"+(i+1),nick,country,city,gender,age,publicProfile,countryPublic,cityPublic,genderPublic,agePublic}));
  function fixtures(){
    const out=[];
    const contexts=[{slug:null,scope:"world",source:"qr"},...EVENTS.map(e=>({slug:e.slug,scope:e.scope,source:e.scope==="competitions"?"compete":"qr"}))];
    for(const [ci,ctx] of contexts.entries()){
      for(const [pi,p] of players.entries()){
        if(ci===2&&!(p.age>=2&&p.age<18))continue; // demo school only
        if(ci===3&&p.age<18)continue;
        for(const [mi,hc] of Object.values(MODES).flat().entries()){
          if(ci===3&&hc!=="H1C1"&&hc!=="H1C2")continue;
          if((pi+mi+ci)%5===0)continue;
          for(let si=0;si<4;si++){
            const program=si===3?1:3;
            const score=Math.min(25,12+((pi*7+mi*5+si*3+ci*2)%14));
            const second=hc.endsWith("C1")?0:Math.min(score,(pi+mi+si)%6);
            const day=String(3+(pi+si)%4).padStart(2,"0");
            const date=ctx.slug?EVENTS.find(e=>e.slug===ctx.slug).date:(si===3?"2025-11-18":"2026-12-"+day);
            out.push({id:"demo-series-"+out.length,player:p,hc,program,first:score-second,second,score,date,event:ctx.slug,scope:ctx.scope,source:ctx.source,verified:true,synthetic:true});
          }
        }
      }
    }
    out.push({...out[0],id:"demo-unverified",verified:false});
    return out;
  }
  const fixtureRows=fixtures();
  // Only consented, explicitly projected public demo fields may enter filtering.
  function project(row){
    const p=row.player;
    if(!row.verified||!row.synthetic||!p.publicProfile)return null;
    const country=p.countryPublic?p.country:null;
    return {id:row.id,playerId:p.id,nick:p.nick,country,city:country&&p.cityPublic?p.city:null,gender:p.genderPublic&&["male","female"].includes(p.gender)?p.gender:null,ageGroup:p.agePublic?ageGroup(p.age):null,hc:row.hc,mode:modeFor(row.hc),program:row.program,first:row.first,second:row.second,score:row.score,miss:25-row.score,date:row.date,event:row.event,scope:row.scope,source:row.source};
  }
  const rows=fixtureRows.map(project).filter(Boolean);
  function contextRows(context){
    if(context.notFound)return [];
    return rows.filter(r=>context.event?r.event===context.event.slug:context.scope==="world"?r.scope==="world"&&r.event===null:r.scope===context.scope);
  }
  const defaults=()=>({mode:"all",hc:"all",program:"all",country:"all",city:"all",gender:"all",ageGroup:"all",year:"all",metric:"best",view:"table"});
  const cityValue=r=>r.country&&r.city?r.country+"|"+r.city:null;
  function filterRows(source,f){
    return source.filter(r=>(f.mode==="all"||r.mode===f.mode)&&(f.hc==="all"||r.hc===f.hc)&&(f.program==="all"||String(r.program)===f.program)&&(f.country==="all"||r.country===f.country)&&(f.city==="all"||cityValue(r)===f.city)&&(f.gender==="all"||r.gender===f.gender)&&(f.ageGroup==="all"||r.ageGroup===f.ageGroup)&&(f.year==="all"||r.date.slice(0,4)===f.year));
  }
  function options(source,f){
    const countries=[...new Set(source.map(r=>r.country).filter(Boolean))].sort();
    const cities=[...new Set(source.filter(r=>f.country==="all"||r.country===f.country).map(cityValue).filter(Boolean))].sort();
    return {countries,cities,years:[...new Set(source.map(r=>r.date.slice(0,4)))].sort().reverse(),hc:f.mode==="all"?Object.values(MODES).flat():MODES[f.mode]||[]};
  }
  function aggregate(source,metric="best"){
    const byGroup=new Map();
    for(const r of source){
      const key=[r.hc,r.program,r.scope,r.event||"world"].join("|");let group=byGroup.get(key);
      if(!group){group={key,mode:r.mode,hc:r.hc,program:r.program,event:r.event,scope:r.scope,players:new Map()};byGroup.set(key,group);}
      let p=group.players.get(r.playerId);
      if(!p){p={playerId:r.playerId,nick:r.nick,country:r.country,city:r.city,gender:r.gender,ageGroup:r.ageGroup,best:0,sum:0,series:0,first:0,second:0,miss:0,history:[]};group.players.set(r.playerId,p);}
      p.best=Math.max(p.best,r.score);p.sum+=r.score;p.series++;p.first+=r.first;p.second+=r.second;p.miss+=r.miss;p.history.push({date:r.date,score:r.score,first:r.first,second:r.second,miss:r.miss});
    }
    const compare=(a,b)=>metric==="avg"?b.sum*a.series-a.sum*b.series:metric==="series"?b.series-a.series:b.best-a.best;
    return [...byGroup.values()].sort((a,b)=>a.hc.localeCompare(b.hc)||a.program-b.program||String(a.event).localeCompare(String(b.event))).map(g=>{
      const sorted=[...g.players.values()].sort((a,b)=>compare(a,b)||a.nick.localeCompare(b.nick));let rank=0;
      const results=sorted.map((p,i)=>{if(i===0||compare(sorted[i-1],p)!==0)rank=i+1;return {...p,rank,avg:p.sum/p.series,history:p.history.sort((a,b)=>b.date.localeCompare(a.date))};});
      const {players,...rest}=g;return {...rest,results:results.slice(0,100),total:results.length};
    });
  }
  const totals=source=>({players:new Set(source.map(r=>r.playerId)).size,series:source.length,targets:25*source.length,first:source.reduce((n,r)=>n+r.first,0),second:source.reduce((n,r)=>n+r.second,0),miss:source.reduce((n,r)=>n+r.miss,0)});
  return {MODES,AGE_GROUPS,ageGroup,modeFor,EVENTS,SCOPES,eventBySlug,route,contextRows,defaults,filterRows,options,aggregate,totals,project,cityValue};
});
