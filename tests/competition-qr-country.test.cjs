"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
const qr=require("../assets/participant-qr.js"),countries=require("../assets/profile-countries.js");
const p={id:"TF-123456",name:"TEST",city:"PALANGA",ageGroup:"60+",gunSerial:"000",avatar:"vampire",gender:"female"};
test("TFP4 canonical countries and optional gender, legacy unchanged",()=>{
 for(const country of [null,...countries.codes])assert.equal(qr.profilePayload({...p,country}),"TFP4|TF-123456|TEST|PALANGA|60+|000|14|F|||"+(country??""));
 for(const country of ["ZZ","lt","L","LTT"])assert.throws(()=>qr.profilePayload({...p,country}));
 assert.equal(qr.profilePayload({...p,country:"LT",gender:null}),"TFP4|TF-123456|TEST|PALANGA|60+|000|14||||LT");
 assert.equal(qr.profilePayload(p).split("|")[0],"TFP3");
 assert.equal(qr(p.id).length,21);
 const max={...p,name:"ABCDEFGHIJKLMNOPQRST",city:"ABCDEFGHIJKLMNOPQRST",clubId:"1234567890abcdef",clubName:"ABCDEFGHIJKLMNOPQRST",country:"LT"};
 assert.equal(qr.profilePayload(max).length,110);assert.equal(qr.profile(max).length,45);
});
