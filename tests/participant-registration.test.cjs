const test = require("node:test");
const assert = require("node:assert/strict");
const {normalizeProfile,hashToken,publicProfile,parseIds} = require("../lib/participant-registration.cjs");
const profile = {name:"Šaulys",city:"Vilnius",age:null,ownsTfgun:true,gunSerial:"7",consent:true};
test("normalize device-compatible profile; optional fields",()=>assert.deepEqual(normalizeProfile(profile),{name:"SAULYS",city:"VILNIUS",age:null,ownsTfgun:true,gunSerial:"007"}));
test("reject missing consent, invalid age/serial and long names",()=>{
  for (const p of [{consent:false},{age:121},{gunSerial:"TFG000"},{ownsTfgun:false},{name:"x".repeat(21)}]) assert.throws(()=>normalizeProfile({...profile,...p}));
});
test("private recovery token hashed and never returned",()=>{
  const token="a".repeat(64); assert.notEqual(hashToken(token),token); assert.equal(hashToken(token).length,64); assert.throws(()=>hashToken("TF-100000"));
  const r=publicProfile({id:100000,name:"A",city:"",age:null,owns_tfgun:false,gun_serial:null,recovery_hash:"secret"});
  assert.equal(r.id,"TF-100000"); assert.equal(r.recovery_hash,undefined);
});
test("bounded authorized batch lookup IDs",()=>{
  assert.deepEqual(parseIds(["TF-100000","TF-000001","TF-100000"]),[100000,1]);
  assert.throws(()=>parseIds(["100000"])); assert.throws(()=>parseIds(Array(121).fill("TF-100000")));
});
test("QR matrix supports only fixed-width ID payload",()=>{
  const qr=require("../assets/participant-qr.js");
  for (const id of ["TF-000001","TF-100000","TF-999999"]) {
    const m=qr(id);
    assert.equal(m.length,21);
    assert.ok(m.every(row=>row.length===21&&row.every(v=>typeof v==="boolean")));
  }
  assert.throws(()=>qr("TF-1"));assert.throws(()=>qr("TF-100000 NAME"));
});
