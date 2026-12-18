const test=require("node:test");
const assert=require("node:assert/strict");
const {archive,upload,history}=require("../lib/event-archive.cjs");
const raw={version:2,scope:"1".repeat(32),event:"1234567890abcdef",name:"TEST",series:1,preset:"H2C2",status:"complete",rows:[{no:1,id:"LG-000001",name:"DEMO",scores:[23],city:"VILNIUS"},{no:2,id:"TF-000002",name:"DEMO B",scores:[20]}]};
test("archive status and immutable scores; private metadata omitted",()=>{
 const a=archive(raw);assert.equal(a.rows[0].city,undefined);assert.equal(a.rows[0].id,"LG-000001");
 assert.throws(()=>archive({...raw,status:"ended"}));
 assert.throws(()=>archive({...raw,rows:[{...raw.rows[0],scores:[null]}]}));
 assert.equal(archive({...raw,status:"cancelled",rows:[{...raw.rows[0],scores:[null]}]}).rows[0].scores[0],null);
});
test("upload verifies registered participants, returns idempotent receipt, conflicts fail closed",async()=>{
 const env={TF_COMPETE_SYNC_TOKEN:"x".repeat(32)},auth="Bearer "+env.TF_COMPETE_SYNC_TOKEN;
 let queries=[];const db={query:async(sql,args)=>{queries.push([sql,args]);return {rows:sql.startsWith("SELECT")?[{id:2}]:[{receipt:"a".repeat(16)}]};}};
 assert.deepEqual(await upload(db,raw,auth,env),{code:"a".repeat(16)});assert.match(queries[1][0],/snapshot=EXCLUDED.snapshot/);
 await assert.rejects(upload(db,raw,"",env),/operator_required/);
 await assert.rejects(upload({query:async()=>({rows:[]})},raw,auth,env),/unknown_participant/);
 await assert.rejects(upload({query:async(s)=>({rows:s.startsWith("SELECT")?[{id:2}]:[]})},raw,auth,env),/archive_conflict/);
});

test("full firmware range: 120 participants and 20 series",()=>{
 const s={...raw,series:20,rows:Array.from({length:120},(_,i)=>({no:i+1,id:"LG-"+String(i+1).padStart(6,"0"),name:"DEMO",scores:Array.from({length:20},(_,j)=>(i+j)%26)}))};
 const a=archive(s);assert.equal(a.series,20);assert.equal(a.rows.length,120);assert.ok(JSON.stringify(a).length<32768);
 assert.throws(()=>archive({...s,series:21}));
});
