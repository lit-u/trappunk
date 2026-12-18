const test=require("node:test"),assert=require("node:assert/strict");
const {teamFormat,clubLabel}=require("../lib/community.cjs");
test("four formats retain distinct mixed and unrestricted two-player classes",()=>{
 for(const [format,size] of [["x1+1",2],["x2",2],["x3",3],["x5",5]])assert.deepEqual(teamFormat({format}),{format,size});
 assert.deepEqual(teamFormat({size:2}),{format:"x2",size:2});
 assert.throws(()=>teamFormat({format:"x1+1",size:3}));
 assert.throws(()=>teamFormat({format:"x4"}));
 assert.equal(clubLabel("Šventoji"),"SVENTOJI");
});
