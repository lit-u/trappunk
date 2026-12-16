const test=require("node:test");
const assert=require("node:assert/strict");
const qr=require("../assets/participant-qr.js");
const encode=require("../assets/participant-batch.js");
test("bounded TFP4 file matches firmware fixture",()=>{
  const a={id:"TF-000012",name:"DEMO",city:"PALANGA",ageGroup:"60+",gunSerial:"000",avatar:"punk",country:"LT",gender:"male"};
  const b={id:"TF-000013",name:"DEMO"};
  assert.equal(encode([a,b],qr),"TFR1\nTFP4|TF-000012|DEMO|PALANGA|60+|000|2|M|||LT\nTFP4|TF-000013|DEMO||||||||\nEND|2\n");
  assert.throws(()=>encode([a,a],qr));
  assert.throws(()=>encode([{...a,id:"TF-000000"}],qr));
  assert.throws(()=>encode([],qr));
});
