const test=require("node:test");
const assert=require("node:assert/strict");
const {normalize,normalizeScoped,projectScoped,merge,publicSnapshot}=require("../lib/compete-sync.cjs");
const s={version:2,scope:"1".repeat(32),event:"1234567890abcdef",name:"TEST",series:1,rows:[{no:1,id:"LG-000001",name:"DEMO",scores:[23]},{no:2,id:"TF-000002",name:"DEMO B",scores:[20]}]};
test("scope-aware snapshots preserve original guest IDs and scores",()=>{
 assert.throws(()=>normalize(s));assert.throws(()=>normalizeScoped({...s,scope:"0".repeat(32)}));
 const stored=normalizeScoped(s);const projected=projectScoped(stored,new Map([[s.scope+":LG-000001","TF-000003"]]));
 assert.equal(projected.rows[0].participantId,"TF-000003");assert.equal(projected.rows[0].id,"LG-000001");
 assert.equal(stored.rows[0].participantId,undefined);assert.deepEqual(projected.rows[0].scores,[23]);
 assert.equal(projectScoped(stored,new Map()).rows[0].participantId,null);
});
test("duplicate mapped identities and conflicting source scopes refused",()=>{
 assert.throws(()=>projectScoped(s,new Map([[s.scope+":LG-000001","TF-000002"]])),e=>e.status===409);
 assert.throws(()=>merge(normalizeScoped(s),normalizeScoped({...s,scope:"2".repeat(32)})),e=>e.status===409);
 const changed=structuredClone(s);changed.rows[0].scores=[24];
 assert.throws(()=>merge(normalizeScoped(s),normalizeScoped(changed)),e=>e.status===409);
});

test("scoped snapshots are private and links from another registry cannot match",()=>{
 assert.throws(()=>publicSnapshot(normalizeScoped(s)));
 assert.equal(projectScoped(s,new Map([["2".repeat(32)+":LG-000001","TF-000003"]])).rows[0].participantId,null);
});
