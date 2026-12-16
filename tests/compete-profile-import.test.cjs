const test=require("node:test");
const assert=require("node:assert/strict");
const {parse}=require("../assets/compete-profile-import.js");
test("TFCompete prefill matches firmware URL; does not create identity or exact age",()=>{
 const p=parse("#tfimport=1~DEMO_PLAYER~SVENTOJI~60P~000~LT~M~14");
 assert.deepEqual(p,{name:"DEMO PLAYER",city:"SVENTOJI",ageGroup:"60+",gunSerial:"000",country:"LT",gender:"male",avatar:"vampire"});
 assert.equal(p.id,undefined);assert.equal(p.age,undefined);assert.equal(p.token,undefined);
 assert.ok(parse("#tfimport=1~A~~~~~-~0"));
});
test("reject malformed fields, credentials and unknown country",()=>{
 for(const bad of ["#tfimport=1~A~B~60P~000~XX~M~14","#tfimport=1~A~B~7P~000~LT~M~14","#tfimport=1~A~B~60P~000~LT~M~15","#recover="+"a".repeat(64),"#tfimport=1~<script>~~~~~-~0","#tfimport=1~A~~~~~-~0~extra"])assert.equal(parse(bad),null);
});
