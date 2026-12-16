const test=require("node:test");
const assert=require("node:assert/strict");
const {enabled,validate,execute,hashCode}=require("../lib/guest-link.cjs");
const env={VERCEL_ENV:"preview",DATABASE_URL:"synthetic",TF_PARTICIPANT_REGISTRATION_ENABLED:"1",TF_GUEST_LINK_ENABLED:"1",TF_COMPETE_SYNC_TOKEN:"x".repeat(32)};
const auth="Bearer "+env.TF_COMPETE_SYNC_TOKEN,scope="1".repeat(32),guestId="LG-000001",token="a".repeat(64);
test("preview flag, operator and exact controller/guest scope required",()=>{
 assert.ok(enabled(env));assert.ok(!enabled({...env,VERCEL_ENV:"production"}));
 const b={action:"issue",scope,guestId};
 assert.deepEqual(validate(b,auth,env),b);
 for(const x of [{...b,guestId:"TF-000001"},{...b,scope:"0".repeat(32)},{...b,id:"TF-000001"}])assert.throws(()=>validate(x,auth,env));
 assert.throws(()=>validate(b,"",env));assert.throws(()=>validate({action:"redeem",code:token,recoveryToken:token,confirm:false},null,env));
});
test("issue hashes the private ticket; no overwrite of linked row",async()=>{
 let args,sql;const db={query:async(s,a)=>{sql=s;args=a;return {rows:[{expires_at:"2026-12-16T08:00:00Z"}]};}};
 const issued=await execute(db,{action:"issue",scope,guestId},auth,env);
 assert.match(issued.code,/^[0-9a-f]{64}$/);assert.equal(args[2],hashCode(issued.code));assert.notEqual(args[2],issued.code);
 assert.match(sql,/WHERE tf_guest_link.links.participant_id IS NULL/);
 await assert.rejects(execute({query:async()=>({rows:[]})},{action:"issue",scope,guestId},auth,env),/already_linked/);
});
test("redeem derives destination from credential, rejects unavailable and caller-selected TF ID",async()=>{
 const b={action:"redeem",code:"b".repeat(64),recoveryToken:token,confirm:true};
 let sql,args;const db={query:async(s,a)=>{sql=s;args=a;return {rows:[{participant_id:7}]};}};
 assert.deepEqual(await execute(db,b,null,env),{id:"TF-000007"});
 assert.notEqual(args[0],token);assert.equal(args[1],hashCode(b.code));
 assert.match(sql,/l.expires_at>now\(\)/);assert.match(sql,/OR l.participant_id=p.id/);
 await assert.rejects(execute({query:async()=>({rows:[]})},b,null,env),/link_unavailable/);
 assert.throws(()=>validate({...b,id:"TF-000001"},null,env));
});
