"use strict";
const {test}=require("node:test");
const assert=require("node:assert/strict");
const {projectQrCharts,readQrCharts}=require("../lib/qr-charts-preview.cjs");
function cases(projectQrCharts,readQrCharts,check) {
  const row=(i,score=20,patch={})=>({handle:"pilot-one",is_public:true,charts_public:true,age_group:"22+",age:null,country_public:false,country_code:"LT",school_id:null,ended_utc:String(1000+i),score,first_hits:score-2,second_hits:2,...patch});
  const series=(n,patch={},score=20)=>Array.from({length:n},(_,i)=>row(i,score,patch));
  const history=[...series(8),...Array.from({length:8},(_,i)=>row(i+8,15))];
  const tests=[
    ["latest 8",()=>projectQrCharts(history,"current")[0].score===120],
    ["best contiguous 8",()=>projectQrCharts(history,"records")[0].score===160],
    ["no top eight cherry pick",()=>projectQrCharts(Array.from({length:16},(_,i)=>row(i,i%2?25:10)),"records")[0].score===140],
    ["insufficient series",()=>projectQrCharts(series(7),"current").length===0],
    ["private profile",()=>projectQrCharts(series(8,{is_public:false}),"records").length===0],
    ["no explicit consent",()=>projectQrCharts(series(8,{charts_public:false}),"records").length===0],
    ["unknown age",()=>projectQrCharts(series(8,{age_group:null}),"records").length===0],
    ["minor group",()=>projectQrCharts(series(8,{age_group:"15+"}),"records").length===0],
    ["conflicting exact age",()=>projectQrCharts(series(8,{age:16}),"records").length===0],
    ["school excluded",()=>projectQrCharts(series(8,{school_id:2}),"records").length===0],
    ["duplicate time excluded",()=>projectQrCharts([...series(8),row(7)],"records").length===0],
    ["invalid score excluded",()=>projectQrCharts([...series(8),row(9,26)],"records").length===0],
    ["invalid time excluded",()=>projectQrCharts([...series(8),row(9,20,{ended_utc:0})],"records").length===0],
    ["privacy minimal fields",()=>{const r=projectQrCharts(series(8,{device:"secret",recovery_hash:"secret",name:"secret",city:"secret"}),"records")[0];return r.country===null&&Object.keys(r).sort().join(",")==="country,first,handle,miss,rank,score,second,series";}],
    ["country opt-in",()=>projectQrCharts(series(8,{country_public:true}),"records")[0].country==="LT"],
    ["ties share rank",()=>{const r=projectQrCharts([...series(8),...series(8,{handle:"pilot-two"}),...series(8,{handle:"pilot-three"},19)],"records");return r.map(x=>x.rank).join(",")==="1,1,3";}],
    ["hit totals",()=>{const r=projectQrCharts(series(8),"records")[0];return r.first+r.second+r.miss===200;}],
    ["closed outside Preview",async()=>{let called=false;try{await readQrCharts({query:()=>{called=true;}},{h:1,c:2,ranking:"current"},{VERCEL_ENV:"production",TF_QR_CHARTS_ENABLED:"1",TF_QR_CHARTS_ISOLATED_DB:"1"});}catch(e){return e.message==="charts_closed"&&!called;}return false;}],
    ["closed without isolation flag",async()=>{try{await readQrCharts({query:()=>{throw Error("unexpected query");}},{h:1,c:2,ranking:"current"},{VERCEL_ENV:"preview",TF_QR_CHARTS_ENABLED:"1"});}catch(e){return e.message==="charts_closed";}return false;}],
    ["exact H/C and parameterized ledger query",async()=>{const r=await readQrCharts({query:async(sql,params)=>{if(params.join(",")!=="1,2"||!sql.includes("a.h=$1 AND a.c=$2")||!sql.includes("p.charts_public")||!sql.includes("a.school_id IS NULL"))throw Error("bad query");return {rows:series(8)};}},{h:1,c:2,ranking:"current"},{VERCEL_ENV:"preview",TF_QR_CHARTS_ENABLED:"1",TF_QR_CHARTS_ISOLATED_DB:"1"});return r.source==="verified_qr"&&r.official===false&&r.results[0].score===160;}]
  ];
  return Promise.all(tests.map(async ([name,fn])=>{check(await fn(),name);return name;}));
}
test("QR charts projection, privacy and preview gates",async()=>{await cases(projectQrCharts,readQrCharts,(ok,name)=>assert.ok(ok,name));});

const {setChartsConsent}=require("../lib/qr-charts-preview.cjs");
const {hashToken}=require("../lib/participant-registration.cjs");
test("consent uses authenticated identity and never request participant ID",async()=>{
 const token="ab".repeat(32),env={VERCEL_ENV:"preview",TF_QR_CHARTS_ENABLED:"1",TF_QR_CHARTS_ISOLATED_DB:"1"};
 let calls=[],member={id:7,age:30,age_group:"22+"},publicProfile=true;
 const client={query:async(sql,params)=>{
  calls.push([sql,params]);
  if(sql.startsWith("SELECT"))return {rows:params[0]===hashToken(token)&&member?[member]:[]};
  assert.equal(params[0],7);
  return {rows:!params[1]||publicProfile?[{charts_public:params[1]}]:[]};
 }};
 assert.deepEqual(await setChartsConsent(client,{recoveryToken:token,enabled:true,participantId:8},env),{enabled:true});
 assert.match(calls[0][0],/FOR UPDATE/);
 assert.deepEqual(await setChartsConsent(client,{recoveryToken:token,enabled:false},env),{enabled:false});
 await assert.rejects(setChartsConsent(client,{recoveryToken:"cd".repeat(32),enabled:true},env),/profile_required/);
 await assert.rejects(setChartsConsent(client,{recoveryToken:"bad",enabled:true},env),/profile_required/);
 publicProfile=false;
 await assert.rejects(setChartsConsent(client,{recoveryToken:token,enabled:true},env),/charts_ineligible/);
 member.age=15;
 await assert.rejects(setChartsConsent(client,{recoveryToken:token,enabled:true},env),/charts_ineligible/);
 assert.deepEqual(await setChartsConsent(client,{recoveryToken:token,enabled:false},env),{enabled:false});
 await assert.rejects(setChartsConsent(client,{recoveryToken:token,enabled:true},{...env,VERCEL_ENV:"production"}),/charts_closed/);
});
