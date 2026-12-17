"use strict";
(function(root,factory){const node=typeof module==="object"&&module.exports;const api=factory(node?require("./profile-age-groups.js"):root.ProfileAgeGroups);if(node)module.exports=api;else root.TrapfanRecords=api;})(typeof globalThis!=="undefined"?globalThis:this,function(ages){
  const MODES=Object.freeze({MASTER:["H1C1"],PRO:["H1C2"],FAN:["H2C1","H2C2"],FUNNY:["H3C1","H3C2"]});
  const AGE_GROUPS=ages.groups,ageGroup=ages.fromAge;
  const modeFor=hc=>Object.keys(MODES).find(k=>MODES[k].includes(hc))||null;
  const RECORD_SERIES=8;
  const SCOPES=Object.freeze(["world","teams","events","clubs","competitions"]);
  const EVENTS=Object.freeze([
    {slug:"palanga-pool-demo",scope:"events",title:{lt:"PALANGOS BASEINAS · DEMO",en:"PALANGA SWIMMING POOL · DEMO"},place:{lt:"Palanga, Lietuva",en:"Palanga, Lithuania"},date:"2026-12-06",description:{lt:"Išgalvotas renginio scenarijus, ne tikras paskelbtas renginys.",en:"Fictional event scenario, not an announced real event."}},
    {slug:"school-cup-demo",scope:"clubs",title:{lt:"MOKYKLŲ TAURĖ · DEMO",en:"SCHOOL CUP · DEMO"},place:{lt:"Demo mokykla",en:"Demo school"},date:"2026-12-05",description:{lt:"Išgalvotos mokyklos įskaita. Tikrų mokinių duomenys nenaudojami.",en:"Fictional school division. No real student data."}},
    {slug:"compete-demo",scope:"competitions",title:{lt:"TF COMPETE · DEMO",en:"TF COMPETE · DEMO"},place:{lt:"Demo varžybos",en:"Demo competition"},date:"2026-12-04",description:{lt:"Gyvų TF COMPETE pasaulio rekordų įskaitos demonstracija. Ne tikri oficialūs rezultatai ir ne asmeniniai QR.",en:"Live TF COMPETE world-record division demo. Not actual official results or personal QR."}}
  ]);
  const eventBySlug=slug=>EVENTS.find(e=>e.slug===slug)||null;
  function route(path,params){
    const m=/^\/events\/([^/]+)\/?$/.exec(path);
    const slug=m?m[1]:params.get("event");
    if(slug){const event=eventBySlug(slug);return event?{scope:event.scope,event,notFound:false}:{scope:"events",event:null,notFound:true};}
    const scope=params.get("scope");return {scope:scope==="schools"?"clubs":SCOPES.includes(scope)?scope:"world",event:null,notFound:false};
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
          const count=ci===0?[12,10,9,8,7,12,10,6,8,9,12,7][pi]:4;
          for(let si=0;si<count;si++){
            const program=si%4===3?1:3;
            const score=Math.min(25,12+((pi*7+mi*5+si*(3+(ci===0?pi%3:0))+ci*2)%14));
            const second=hc.endsWith("C1")?0:Math.min(score,(pi+mi+si)%6);
            const date=ctx.slug?EVENTS.find(e=>e.slug===ctx.slug).date:si===0?"2025-11-18":"2026-12-"+String(1+Math.floor((si-1)/2)).padStart(2,"0");
            const playedAt=date+"T"+String(8+mi).padStart(2,"0")+":"+String(si*4).padStart(2,"0")+":00Z";
            out.push({id:"demo-series-"+out.length,player:p,hc,program,first:score-second,second,score,date,playedAt,event:ctx.slug,scope:ctx.scope,source:ctx.source,verified:true,synthetic:true});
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
    return {id:row.id,playerId:p.id,nick:p.nick,country,city:country&&p.cityPublic?p.city:null,gender:p.genderPublic&&["male","female"].includes(p.gender)?p.gender:null,ageGroup:p.agePublic?ageGroup(p.age):null,hc:row.hc,mode:modeFor(row.hc),program:row.program,first:row.first,second:row.second,score:row.score,miss:25-row.score,date:row.date,playedAt:row.playedAt,event:row.event,scope:row.scope,source:row.source};
  }
  const rows=fixtureRows.map(project).filter(Boolean);
  function contextRows(context){
    if(context.notFound)return [];
    return rows.filter(r=>context.event?r.event===context.event.slug:(context.scope==="world"||context.scope==="teams")?r.scope==="world"&&r.event===null:r.scope===context.scope);
  }
  const hasClayChoice=mode=>(MODES[mode]?.length??0)>1;
  const clayFor=hc=>hc.endsWith("C1")?"C1":"C2";
  const defaults=()=>({mode:"all",clay:"all",country:"all",city:"all",gender:"all",ageGroup:"all",view:"table"});
  const cityValue=r=>r.country&&r.city?r.country+"|"+r.city:null;
  function filterRows(source,f){
    return source.filter(r=>(f.mode==="all"||r.mode===f.mode)&&(!hasClayChoice(f.mode)||f.clay==="all"||clayFor(r.hc)===f.clay)&&(f.country==="all"||r.country===f.country)&&(f.city==="all"||cityValue(r)===f.city)&&(f.gender==="all"||r.gender===f.gender)&&(f.ageGroup==="all"||r.ageGroup===f.ageGroup));
  }
  function options(source,f){
    const countries=[...new Set(source.map(r=>r.country).filter(Boolean))].sort();
    const cities=[...new Set(source.filter(r=>f.country==="all"||r.country===f.country).map(cityValue).filter(Boolean))].sort();
    return {countries,cities,clays:hasClayChoice(f.mode)?["C1","C2"]:[]};
  }
  // The history is the chronological sequence of submitted and verified series
  // in one exact H/C division. A missing physical attempt cannot be detected
  // from voluntarily uploaded standalone QR receipts. Do not select top 8.
  function bestEight(history,latest=false){
    if(history.length<RECORD_SERIES)return null;
    const series=history.map(r=>({...r,time:typeof r.playedAt==="string"?Date.parse(r.playedAt):NaN})).sort((a,b)=>a.time-b.time);
    // Do not guess order or rank unknown/tied timestamps.
    if(series.some((r,i)=>!Number.isFinite(r.time)||(i>0&&r.time===series[i-1].time)))return null;
    let sum=0,best=-1,start=0;
    for(let i=0;i<series.length;i++){
      sum+=series[i].score;
      if(i>=RECORD_SERIES)sum-=series[i-RECORD_SERIES].score;
      if(i>=RECORD_SERIES-1&&sum>best){best=sum;start=i-RECORD_SERIES+1;}
    }
    const block=(latest?series.slice(-RECORD_SERIES):series.slice(start,start+RECORD_SERIES)).map(({time,...r})=>r);if(latest)best=block.reduce((n,r)=>n+r.score,0);
    return {score:best,series:block,first:block.reduce((n,r)=>n+r.first,0),second:block.reduce((n,r)=>n+r.second,0),miss:block.reduce((n,r)=>n+r.miss,0)};
  }
  function aggregate(source,ranking="best"){
    const byGroup=new Map(),seen=new Set();
    for(const r of source){
      if(seen.has(r.id))continue;seen.add(r.id);
      const key=[r.hc,r.scope,r.event||"world"].join("|");let group=byGroup.get(key);
      if(!group){group={key,mode:r.mode,hc:r.hc,event:r.event,scope:r.scope,targetCount:r.scope==="world"?200:25,players:new Map()};byGroup.set(key,group);}
      let p=group.players.get(r.playerId);
      if(!p){p={playerId:r.playerId,nick:r.nick,country:r.country,city:r.city,gender:r.gender,ageGroup:r.ageGroup,best:0,sum:0,series:0,first:0,second:0,miss:0,history:[]};group.players.set(r.playerId,p);}
      p.best=Math.max(p.best,r.score);p.sum+=r.score;p.series++;p.first+=r.first;p.second+=r.second;p.miss+=r.miss;p.history.push({id:r.id,date:r.date,playedAt:r.playedAt,score:r.score,first:r.first,second:r.second,miss:r.miss});
    }
    return [...byGroup.values()].sort((a,b)=>a.hc.localeCompare(b.hc)||String(a.event).localeCompare(String(b.event))).map(g=>{
      const world=g.targetCount===200;
      const players=[...g.players.values()].map(p=>{
        const record=world?bestEight(p.history,ranking==="current"):null;
        return {...p,best:world?(record?.score??null):p.best,record,avg:p.sum/p.series,history:p.history.sort((a,b)=>String(b.playedAt??b.date).localeCompare(String(a.playedAt??a.date)))};
      });
      const ranked=players.filter(p=>p.best!==null).sort((a,b)=>b.best-a.best||a.nick.localeCompare(b.nick));
      const pending=players.filter(p=>p.best===null).sort((a,b)=>b.series-a.series||a.nick.localeCompare(b.nick));
      let rank=0;
      const results=ranked.map((p,i)=>{if(i===0||ranked[i-1].best!==p.best)rank=i+1;return {...p,rank};});
      const {players:_,...rest}=g;
      return {...rest,results:[...results,...pending.map(p=>({...p,rank:null}))].slice(0,100),total:players.length,ranked:ranked.length,pending:pending.length};
    });
  }
  // Private local snapshot viewer: imported data is not a public verified claim.
  function privateRows(snapshot){
    if(!snapshot||snapshot.format!=="trapfan-private-qr-snapshot-v1"||typeof snapshot.nick!=="string"||!snapshot.nick.trim()||snapshot.nick.length>48||!Array.isArray(snapshot.series)||snapshot.series.length>5000)throw Error("Invalid snapshot");
    const seen=new Set();
    return snapshot.series.map((s,i)=>{
      if(!s||![s.h,s.c,s.program,s.first,s.second,s.score,s.ended].every(Number.isInteger)||s.h<1||s.h>3||s.c<1||s.c>2||s.program<1||s.program>10||s.first<0||s.second<0||s.score<0||s.score>25||s.first+s.second!==s.score||s.ended<1||s.ended>4294967295)throw Error("Invalid series");
      const hc="H"+s.h+"C"+s.c,playedAt=new Date(s.ended*1000).toISOString(),key=[hc,s.program,s.first,s.second,s.ended].join("|");
      if(seen.has(key))throw Error("Duplicate series");seen.add(key);
      return {id:"local-"+i,playerId:"local-owner",nick:snapshot.nick.trim(),country:null,city:null,gender:null,ageGroup:null,hc,mode:modeFor(hc),program:s.program,first:s.first,second:s.second,score:s.score,miss:25-s.score,date:playedAt.slice(0,10),playedAt,event:null,scope:"world",source:"qr"};
    });
  }
  const totals=source=>({players:new Set(source.map(r=>r.playerId)).size,series:source.length,targets:25*source.length,first:source.reduce((n,r)=>n+r.first,0),second:source.reduce((n,r)=>n+r.second,0),miss:source.reduce((n,r)=>n+r.miss,0)});
  return {MODES,RECORD_SERIES,AGE_GROUPS,ageGroup,modeFor,hasClayChoice,clayFor,EVENTS,SCOPES,eventBySlug,route,contextRows,defaults,filterRows,options,bestEight,aggregate,totals,project,cityValue,privateRows};
});
