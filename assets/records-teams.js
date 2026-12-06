"use strict";
(function(root,factory){const node=typeof module==="object"&&module.exports;const api=factory(node?require("./records-model.js"):root.TrapfanRecords);if(node)module.exports=api;else root.TrapfanTeams=api;})(typeof globalThis!=="undefined"?globalThis:this,function(R){
  const SIZES=Object.freeze([2,3,5]);
  // Administrator/developer-owned fictional rosters. A changed roster must get a new ID.
  // Location is the declared team location, not an inference from members' private data.
  const worldTeams=[
    [2,"BALTIC","LT","Vilnius",[2,7]],[2,"EUROPE","IT","Roma",[4,10]],[2,"PALANGA","LT","Palanga",[3,9]],[2,"FALCONS","PL","Warszawa",[1,6]],[2,"STARS","LT","Kaunas",[5,8]],
    [3,"BALTIC","LT","Vilnius",[2,3,7]],[3,"EUROPE","IT","Roma",[4,9,10]],[3,"FALCONS","PL","Warszawa",[1,5,6]],
    [5,"BALTIC FIVE","LT","Vilnius",[2,3,4,7,10]],[5,"PALANGA FIVE","LT","Palanga",[1,5,6,8,9]]
  ];
  const poolTeams=[
    [2,"WAVES","LT","Palanga",[1,3]],[2,"DOLPHINS","LT","Palanga",[2,7]],[2,"SEAGULLS","LT","Palanga",[4,9]],[2,"STARS","LT","Palanga",[5,8]],
    [3,"WAVES","LT","Palanga",[1,3,9]],[3,"DOLPHINS","LT","Palanga",[2,4,7]],[3,"SEAGULLS","LT","Palanga",[5,6,8]],
    [5,"WAVES","LT","Palanga",[1,2,3,4,7]],[5,"DOLPHINS","LT","Palanga",[5,6,8,9,10]]
  ];
  const schoolTeams=[
    [2,"CLASS A",null,null,[5,6]],[2,"CLASS B",null,null,[7,9]],
    [3,"CLASS A",null,null,[5,7,9]],
    [5,"SCHOOL FIVE",null,null,[5,6,7,8,9]]
  ];
  const registry=(scope,event,items)=>items.map(([size,name,country,city,ids],i)=>Object.freeze({id:`demo-team-${event||scope}-${i+1}`,scope,event,size,name:"DEMO "+name,country,city,members:Object.freeze(ids.map(n=>"demo-"+n)),publicRoster:true}));
  const TEAMS=Object.freeze([...registry("world",null,worldTeams),...registry("events","palanga-pool-demo",poolTeams),...registry("schools","school-cup-demo",schoolTeams)]);
  // Only these administrator-configured DEMO events offer team divisions.
  // One predetermined chronological series per member, not the best of repeated attempts.
  const EVENT_RULES=Object.freeze({"palanga-pool-demo":Object.freeze({scope:"events",series:1}),"school-cup-demo":Object.freeze({scope:"schools",series:1})});
  function config(context){
    if(context.notFound)return null;
    if(context.scope==="teams"&&!context.event)return {scope:"world",event:null,series:R.RECORD_SERIES,world:true};
    const event=context.event?.slug,rule=event&&Object.hasOwn(EVENT_RULES,event)?EVENT_RULES[event]:null;
    return rule&&rule.scope===context.scope?{scope:rule.scope,event,series:rule.series,world:false}:null;
  }
  function validateRegistry(teams){
    const ids=new Set(),used=new Set();
    for(const t of teams){
      if(!t.id||ids.has(t.id)||!SIZES.includes(t.size)||!t.name||!Array.isArray(t.members)||t.members.length!==t.size||new Set(t.members).size!==t.size||!t.members.every(m=>typeof m==="string"&&m.length)||t.publicRoster!==true)throw new Error("Invalid locked public demo roster");
      if(t.scope==="world"?t.event!==null:(!Object.hasOwn(EVENT_RULES,t.event)||EVENT_RULES[t.event].scope!==t.scope))throw new Error("Invalid team context");
      ids.add(t.id);
      for(const m of t.members){const key=[t.scope,t.event,t.size,m].join("|");if(used.has(key))throw new Error("Player belongs to two teams in the same context and size");used.add(key);}
    }
    return true;
  }
  validateRegistry(TEAMS);
  const matches=(a,c)=>a.scope===c.scope&&a.event===c.event;
  const cityValue=t=>t.country&&t.city?t.country+"|"+t.city:null;
  const teamsFor=(cfg,size,teams=TEAMS)=>cfg?teams.filter(t=>matches(t,cfg)&&t.size===size&&t.publicRoster===true):[];
  function options(cfg,f,teams=TEAMS){
    const source=teamsFor(cfg,f.teamSize,teams);
    return {countries:[...new Set(source.map(t=>t.country).filter(Boolean))].sort(),cities:[...new Set(source.filter(t=>f.country==="all"||t.country===f.country).map(cityValue).filter(Boolean))].sort(),clays:R.hasClayChoice(f.mode)?["C1","C2"]:[]};
  }
  const validSeries=r=>typeof r.id==="string"&&r.id.length>0&&[r.score,r.first,r.second,r.miss].every(n=>Number.isInteger(n)&&n>=0&&n<=25)&&r.first+r.second===r.score&&r.score+r.miss===25;
  function eventBlock(history,count){
    if(history.length<count)return null;
    const ordered=history.map(r=>({...r,time:typeof r.playedAt==="string"?Date.parse(r.playedAt):NaN})).sort((a,b)=>a.time-b.time);
    if(ordered.some((r,i)=>!Number.isFinite(r.time)||(i>0&&r.time===ordered[i-1].time)))return null;
    const series=ordered.slice(0,count).map(({time,...r})=>r);
    return {series,score:series.reduce((s,r)=>s+r.score,0),first:series.reduce((s,r)=>s+r.first,0),second:series.reduce((s,r)=>s+r.second,0),miss:series.reduce((s,r)=>s+r.miss,0)};
  }
  // Input is the existing consented demo result projection. Never filter member rows by location,
  // gender or age to get a partial-team score. A missing member/record makes the whole team pending.
  function aggregate(source,cfg,f,teams=TEAMS){
    if(!cfg||!SIZES.includes(f.teamSize))return [];
    validateRegistry(teams);
    const selected=teamsFor(cfg,f.teamSize,teams).filter(t=>(f.country==="all"||t.country===f.country)&&(f.city==="all"||cityValue(t)===f.city));
    if(!selected.length)return [];
    const histories=new Map(),names=new Map(),seen=new Set();
    for(const r of source){
      if(!matches(r,cfg)||r.source!=="qr"||!R.modeFor(r.hc)||!validSeries(r)||seen.has(r.id))continue;
      seen.add(r.id);names.set(r.playerId,r.nick);
      const key=r.hc+"|"+r.playerId;if(!histories.has(key))histories.set(key,[]);
      histories.get(key).push({id:r.id,date:r.date,playedAt:r.playedAt,score:r.score,first:r.first,second:r.second,miss:r.miss});
    }
    return Object.entries(R.MODES).flatMap(([mode,divisions])=>{
      if(f.mode!=="all"&&f.mode!==mode)return [];
      return divisions.filter(hc=>!R.hasClayChoice(f.mode)||f.clay==="all"||R.clayFor(hc)===f.clay).map(hc=>{
        const results=selected.map(t=>{
          const members=t.members.map(id=>{
            const history=histories.get(hc+"|"+id)||[];
            const record=cfg.world?R.bestEight(history):eventBlock(history,cfg.series);
            return {nick:names.get(id)||null,series:history.length,record,best:record?.score??null};
          });
          const ready=members.filter(m=>m.record!==null).length;
          const record=ready===t.size?{score:members.reduce((n,m)=>n+m.record.score,0),first:members.reduce((n,m)=>n+m.record.first,0),second:members.reduce((n,m)=>n+m.record.second,0),miss:members.reduce((n,m)=>n+m.record.miss,0)}:null;
          return {name:t.name,id:t.id,country:t.country,city:t.city,size:t.size,members,ready,record,best:record?.score??null,rank:null};
        });
        const ranked=results.filter(t=>t.best!==null).sort((a,b)=>b.best-a.best||a.name.localeCompare(b.name));
        const pending=results.filter(t=>t.best===null).sort((a,b)=>b.ready-a.ready||a.name.localeCompare(b.name));
        let rank=0;ranked.forEach((t,i)=>{if(i===0||t.best!==ranked[i-1].best)rank=i+1;t.rank=rank;});
        return {key:[hc,cfg.event||"world",f.teamSize].join("|"),mode,hc,event:cfg.event,targetCount:f.teamSize*cfg.series*25,memberTargetCount:cfg.series*25,seriesPerMember:cfg.series,total:results.length,results:[...ranked,...pending]};
      });
    });
  }
  return {SIZES,TEAMS,EVENT_RULES,config,validateRegistry,teamsFor,aggregate,options,eventBlock,cityValue};
});
