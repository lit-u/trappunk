"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),P=require("../assets/photo-resizer.js"),V=require("../assets/result-view.js");
test("photo fit preserves aspect ratio, does not upscale",()=>{
 assert.deepEqual(P.fit(6000,4000),{width:600,height:400});
 assert.deepEqual(P.fit(4000,6000),{width:266,height:400});
 assert.deepEqual(P.fit(100,50),{width:100,height:50});
 assert.throws(()=>P.fit(9000,9000));
});
test("40,000 byte strict cap, fallback smaller size, failed encode rejects",async()=>{
 const x=await P.compress(600,400,async(w,h,q)=>({type:"image/jpeg",size:w===600?40001:40000}));
 assert.equal(x.blob.size,40000);assert(x.width<600&&x.height<400);
 await assert.rejects(P.compress(600,400,async()=>({type:"image/jpeg",size:40001})),/photo_size/);
 await assert.rejects(P.compress(600,400,async()=>({type:"image/png",size:100})),/photo_size/);
});
test("results filter and stable sort never mutate source",()=>{
 const a=[{cat:"PRO",score:23,end:4},{cat:"FAN",score:25,end:6},{cat:"PRO",score:24,end:3}];
 assert.deepEqual(V.select(a,"PRO","latest",r=>r.cat).map(r=>r.score),[23,24]);
 assert.deepEqual(V.select(a,"PRO","best",r=>r.cat).map(r=>r.score),[24,23]);
 assert.deepEqual(a.map(r=>r.score),[23,25,24]);
});
