"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
const {parse,stats,identity}=require("../assets/training-import.js");
const {prepare,execute}=require("../lib/training-profile.cjs");
const outcomes=[...Array(17).fill(1),2,...Array(7).fill(3)];
const raw={schema:"trap-coach-round",version:1,device_serial:"TFG001",player_id:"P01",id:"esp32-round-1",session_type:"SERIES",target_count:25,hits:18,outcomes,hit_code:"H2",clay_code:"C2",issf:6,ended_at:"2026-12-03T08:00:00Z",motion:{secret:"private"}};
const doc={schema:"trap-coach-export",version:1,rounds:[raw],motion_archives:[{private:"do not store"}]};
test("exact RESULTS_ALL schema, minimal projection, unknown date not guessed",()=>{
 const a=parse(doc).rows[0];assert.equal(a.day,"2026-12-03");assert.deepEqual(Object.keys(a),["device","player","round","h","c","program","outcomes","day"]);
 assert.equal(parse({...doc,rounds:[{...raw,ended_at:null}]}).rows[0].day,null);
 assert.equal(parse({...doc,rounds:[{...raw,hits:25},{...raw,outcomes:[1]},{...raw,session_type:"DRILL"}]}).skipped,3);
 assert.throws(()=>parse({schema:"wrong",rounds:[raw]}));
});
test("dedup overlapping and same round from COACH, distinguish another player/device",()=>{
 const a=parse(doc).rows[0];assert.equal(prepare([a,a,{...a,day:null}]).length,1);assert.equal(prepare([a,{...a,player:"P02"},{...a,device:"TFG002"}]).length,3);
 assert.deepEqual(stats([a]),{count:1,average:18,best:[{h:2,c:2,program:6,score:18}]});
 assert.throws(()=>prepare([{...a,outcomes:Array(25).fill(9)}]));
});
test("training import uses authenticated participant, separate table, no raw device data",async()=>{
 const a=parse(doc).rows[0],calls=[];
 const c={query:async(sql,args)=>{calls.push({sql,args});if(sql.includes("FROM public.tf_participants"))return {rowCount:1,rows:[{id:7}]};if(sql.startsWith("INSERT"))return {rowCount:1,rows:[]};if(sql.includes("FROM public.tf_training_series"))return {rows:[a]};return {rows:[]};}};
 const r=await execute(c,{action:"import",participantId:99,recoveryToken:"a".repeat(64),rows:[a]});
 assert.equal(r.inserted,1);assert.equal(r.isPublic,false);assert.equal(calls[1].args[0],7);assert(!calls[1].args[1].includes("TFG001"));assert(!JSON.stringify(r).includes("TFG001"));assert(!calls.some(x=>x.sql.includes("tf_attempt_owners")));
 const n=await execute(c,{action:"import",recoveryToken:"bad",rows:[a]});assert.equal(n,null);
});
test("public training requires both independent flags, returns no date or identifiers",async()=>{
 let count=0;const c={query:async(sql)=>{count++;if(sql.includes("JOIN")){assert.match(sql,/p.is_public AND v.is_public/);return {rowCount:0,rows:[]};}throw Error("unexpected");}};
 assert.equal(await execute(c,{action:"public",handle:"benino"}),null);
 assert.equal(await execute(c,{action:"public",handle:"benino"},{restricted:true}),null);assert.equal(count,1);
});
