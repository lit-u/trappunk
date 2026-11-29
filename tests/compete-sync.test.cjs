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
test("city: legacy compatibility, verified update/removal, independent of avatar and scores",()=>{
  const before=normalize(raw()),a=raw();a.rows[0].city="PALANGA";a.rows[0].age=99;a.rows[0].country="LT";
  const withCity=merge(before,normalize(a));
  assert.equal(withCity.rows[0].city,"PALANGA");
  assert.equal(publicSnapshot(withCity).rows[0].city,"PALANGA");
  assert.equal(publicSnapshot(withCity).rows[0].age,undefined);
  assert.equal(publicSnapshot(withCity).rows[0].country,undefined);
  assert.equal(merge(withCity,before).rows[0].city,"PALANGA");
  const b=raw();b.rows[0].city="  KLAIPEDA  ";assert.equal(merge(withCity,normalize(b)).rows[0].city,"KLAIPEDA");
  b.rows[0].city=null;const cleared=merge(withCity,normalize(b));assert.equal(publicSnapshot(cleared).rows[0].city,undefined);
  for(const value of ["", "   ", "A".repeat(21), "<script>", 42]){b.rows[0].city=value;assert.throws(()=>normalize(b),{status:400});}
  b.rows[0].city="ANY CITY";b.rows[0].scores[0]=24;assert.throws(()=>merge(withCity,normalize(b)),{status:409});
});

test("ownership: yes/no/unknown independent from assigned gun and serial",()=>{
  const a=raw();a.rows[0].ownGun=true;a.rows[0].gunSerial="TFG173";a.rows[1].ownGun=false;
  const before=normalize(a);const view=publicSnapshot(before);
  assert.equal(view.rows[0].ownGun,true);assert.equal(view.rows[1].ownGun,false);
  assert.equal(view.rows[0].gunSerial,undefined);assert.equal(before.rows[0].gunSerial,undefined);
  assert.deepEqual(merge(before,normalize(raw())),before);
  const b=raw();b.rows[0].ownGun=false;b.rows[1].ownGun=null;
  const next=merge(before,normalize(b));assert.equal(publicSnapshot(next).rows[0].ownGun,false);
  assert.equal(publicSnapshot(next).rows[1].ownGun,undefined);
  for(const value of ["YES","TFG173",1,0,{}]){b.rows[0].ownGun=value;assert.throws(()=>normalize(b),{status:400});}
  b.rows[0].ownGun=true;b.rows[0].scores[0]=24;assert.throws(()=>merge(before,normalize(b)),{status:409});
});
