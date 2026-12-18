const test=require("node:test");
const assert=require("node:assert/strict");
const cards=require("../lib/compete-profile-lookup.cjs");
test("one card, same TFP4 format, exact age and secrets absent",()=>{
  assert.equal(cards.payload({id:12,name:"DEMO",city:"PALANGA",age:64,owns_tfgun:true,gun_serial:"000",avatar:"punk",country_code:"LT",gender:"male",recovery_hash:"secret"}),"TFP4|TF-000012|DEMO|PALANGA|60+|000|2|M|||LT");
  assert.equal(cards.payload({id:12,name:"DEMO",age:null,avatar:"owl"}),"TFP4|TF-000012|DEMO||||||||");
  assert.throws(()=>cards.parseId("TF-000000"));
  assert.throws(()=>cards.parseId("TF-123"));
});
test("private preview only",()=>{
  const e={VERCEL_ENV:"preview",DATABASE_URL:"demo",TF_PARTICIPANT_REGISTRATION_ENABLED:"1",TF_COMPETE_PROFILE_LOOKUP_ENABLED:"1",TF_COMPETE_SYNC_TOKEN:"x".repeat(32)};
  assert.equal(cards.allowed("Bearer "+e.TF_COMPETE_SYNC_TOKEN,e),true);
  assert.equal(cards.allowed("Bearer wrong",e),false);
  assert.equal(cards.enabled({...e,VERCEL_ENV:"production"}),false);
  assert.equal(cards.enabled({...e,TF_COMPETE_PROFILE_LOOKUP_ENABLED:"0"}),false);
});
