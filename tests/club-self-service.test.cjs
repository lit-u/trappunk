"use strict";
const {test}=require("node:test"),assert=require("node:assert/strict");
const {hashToken}=require("../lib/participant-registration.cjs"),SS=require("../lib/club-self-service.cjs"),{handler}=require("../lib/owner-club.cjs");
const owner="a".repeat(64),actor="b".repeat(64),other="c".repeat(64);
const env={VERCEL_ENV:"production",DATABASE_URL:"mock",TF_OWNER_PILOT_ENABLED:"1",TF_OWNER_PILOT_RECOVERY_HASH:hashToken(owner),TF_CLUB_SELF_SERVICE_ENABLED:"1",TF_OWNER_CLUB_ENABLED:"1",TF_OWNER_CLUBHOME_ENABLED:"1",TF_CLUB_ACCESS_ENABLED:"1",TF_CLUB_MEMBER_ADMIN_ENABLED:"1",TF_CLUB_MULTI_HOME_ENABLED:"1"};
test("self-service requires independent gate and all clubhouse capabilities",()=>{assert.equal(SS.selfService(env),true);for(const k of Object.keys(env).filter(k=>k.startsWith("TF_")&&env[k]==="1"))assert.equal(SS.selfService({...env,[k]:"0"}),false);});
test("only active adult profile may reach club creation SQL; flag off preserves legacy restriction",async()=>{
 const calls=[];const db=()=>({connect:async()=>{},end:async()=>{},query:async(sql,args)=>{calls.push([sql,args]);if(sql.includes("invited_profile_allowed"))return {rows:[{allowed:args[0]===hashToken(actor)}]};return {rows:[{club:{club:null,canCreate:true}}]};}});
 const call=async(token,patch={},extra={})=>{const res={setHeader(){},status(n){this.code=n;return this;},json(v){this.body=v;return this;}};await handler({...env,...patch},db)({method:"POST",headers:{host:"trapfan.com",origin:"https://trapfan.com","content-type":"application/json"},body:{action:"load",recoveryToken:token,...extra}},res);return res;};
 assert.equal((await call(actor)).code,200);assert.equal(calls.length,2);
 assert.equal((await call(other)).code,403);assert.equal(calls.length,3);
 assert.equal((await call(actor,{TF_CLUB_SELF_SERVICE_ENABLED:"0"})).code,403);assert.equal(calls.length,3);
 assert.equal((await call(actor,{}, {participantId:2})).code,400);assert.equal(calls.length,3);
 assert.equal((await call(owner)).code,200);assert.equal(calls.length,4);
});
