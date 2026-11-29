"use strict";
const test=require("node:test"), assert=require("node:assert/strict");
const {normalize,merge,publicSnapshot,authorized}=require("../lib/compete-sync.cjs");
const raw=()=>({version:1,event:"000000000000abcd",name:"TEST CUP",series:2,rows:[
 {no:1,id:"TF-000001",name:"ALPHA",scores:[25,null]},
 {no:2,id:"TF-000002",name:"BRAVO",scores:[24,null]}
]});
test("score sync, idempotent and append-only",()=>{
  const a=normalize(raw()),b=raw();b.rows[1].scores[1]=0;b.rows[0].scores[1]=24;
  assert.deepEqual(merge(a,a),a);const updated=merge(a,normalize(b));
  assert.equal(updated.rows[1].scores[1],0);
  assert.throws(()=>merge(updated,a),{status:409});
  b.rows[0].scores[0]=23;assert.throws(()=>merge(updated,normalize(b)),{status:409});
});
test("avatar consented sync, retry, explicit removal",()=>{
  const a=raw();a.rows[0].avatar={palette:1,mask:"00".repeat(1024)};
  const merged=merge(normalize(a),normalize(raw()));
  assert.equal(merged.rows[0].avatar.mask.length,2048);
  const b=raw();b.rows[0].avatar=null;
  assert.equal(merge(merged,normalize(b)).rows[0].avatar,null);
  a.rows[0].avatar.mask="ff".repeat(1024);assert.throws(()=>normalize(a));
});
test("bounds, identities, no permanent ID exposed",()=>{
  const a=raw();a.rows[0].scores[0]=26;assert.throws(()=>normalize(a));
  a.rows[0].scores[0]=25;a.rows[1].id=a.rows[0].id;assert.throws(()=>normalize(a));
  const r=publicSnapshot(normalize(raw()));assert.equal(r.rows[0].id,undefined);
  assert.equal(r.rows[0].scores[0],25);
});
test("auth fails closed",()=>{
  const secret="test".repeat(10);
  assert(authorized("Bearer "+secret,secret));assert(!authorized("Bearer nope",secret));assert(!authorized("Bearer ",undefined));
});
