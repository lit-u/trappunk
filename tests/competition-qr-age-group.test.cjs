"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
const qr=require("../assets/participant-qr.js"),age=require("../assets/profile-age-groups.js");
const p={id:"TF-123456",name:"TEST",city:"PALANGA",gunSerial:"000",avatar:"vampire",gender:"female"};
test("all seven age groups and unspecified are transferred without exact age",()=>{
 for(const g of [null,...age.groups.map(g=>g.id)]){
  assert.equal(qr.profilePayload({...p,ageGroup:g}),"TFP3|TF-123456|TEST|PALANGA|"+(g??"")+"|000|14|F||");
  assert.equal(qr.profile({...p,ageGroup:g}).length,37);
 }
 for(const ageGroup of ["64","30+",60,"60"])assert.throws(()=>qr.profilePayload({...p,ageGroup}));
 assert.throws(()=>qr.profilePayload({...p,ageGroup:"60+",age:64}));
 assert.equal(qr.profilePayload({...p,age:64}).split("|")[0],"TFP2");
 assert.equal(qr(p.id).length,21);
 const max={...p,name:"ABCDEFGHIJKLMNOPQRST",city:"ABCDEFGHIJKLMNOPQRST",ageGroup:"60+",clubId:"1234567890abcdef",clubName:"ABCDEFGHIJKLMNOPQRST"};
 assert.equal(qr.profilePayload(max).length,107);
 assert.equal(qr.profile(max).length,45);
});
