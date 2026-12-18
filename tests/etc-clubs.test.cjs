"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),E=require("../lib/etc-clubs.cjs"),C=require("../lib/community.cjs");
test("ETC creation requires verified ownership, adult root profile and non-suspended actor",()=>{
 const a={id:1,age_group:"22+",suspended:false};
 assert(E.founderEligible(a,false,true));
 assert(!E.founderEligible(a,false,false));assert(!E.founderEligible(a,true,true));
 assert(!E.founderEligible({...a,age_group:"15+"},false,true));
 assert(!E.founderEligible({...a,suspended:true},false,true));
 assert.equal(E.slugFor("Šventoji Sakalai"),"sventoji-sakalai");assert.equal(E.slugFor("!"),null);
});
test("club founder is not a platform admin; only own accepted club",()=>{
 const a={id:1,age_group:"22+",suspended:false};
 assert(E.manageClub(a,{founder_id:1},"accepted"));
 assert(!E.manageClub(a,{founder_id:2},"accepted",{admin:true}));
 assert(!E.manageClub(a,{founder_id:1},"former"));
 assert(!E.manageClub(a,{founder_id:1},"accepted",{linked:true}));
 assert(E.manageClub(a,{founder_id:null},null,{admin:true}));
});
test("createClub refuses forged self-reported ownership before writes",async()=>{
 const calls=[],db={query:async(sql,args)=>{
  calls.push(sql);if(sql.includes("pg_advisory"))return {rows:[{}]};
  if(sql.includes("WHERE p.recovery_hash"))return {rows:[{id:1,age_group:"22+",suspended:false,opted:false,created_at:new Date(0)}]};
  if(sql.includes("has_verified_device"))return {rows:[]};throw Error("unexpected "+sql);
 }};
 await assert.rejects(C.execute(db,{action:"createClub",name:"TEST",ownsTfgun:true,recoveryToken:"a".repeat(64)},{TF_ETC_ENABLED:"1"}),/verified_tfgun_required/);
 assert(!calls.some(s=>/^(INSERT|UPDATE|DELETE)/.test(s)));
});
