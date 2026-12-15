"use strict";
// Real PostgreSQL, exclusively a fresh loopback CI database. No Neon or
// Production URL accepted. Run only through the dedicated disposable job.
const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const {Client}=require("pg");
const {generateKeyPairSync,createHash,sign}=require("node:crypto");
const {hashToken}=require("../lib/participant-registration.cjs");
const P=require("../lib/install-proof.cjs");
const handler=require("../api/admin-install-enroll.js");
const root="a".repeat(64),stepUp="b".repeat(64),session="c".repeat(64),other="d".repeat(64);
const origin="https://install-ci.invalid";
const url="postgresql://tfci:tfci@127.0.0.1:5432/tf_install_ci";

test("real PostgreSQL: auth, concurrent reservations, one-use proof and atomic rollback",async()=>{
  assert.equal(process.env.TF_DISPOSABLE_INSTALL_TEST,"1");
  assert.equal(process.env.DATABASE_URL,url);
  const db=new Client({connectionString:url});
  await db.connect();
  try{
    const before=await db.query("SELECT tablename FROM pg_tables WHERE schemaname='public'");
    assert.equal(before.rowCount,0,"Only a fresh empty fixture database is allowed");
    for(const f of ["participants.sql","result-receipts.sql","admin-auth-preview.sql","admin-install-preview.sql"])
      await db.query(fs.readFileSync(path.join(__dirname,"..","db",f),"utf8"));
    const owner=await db.query("INSERT INTO public.tf_participants(recovery_hash,name,city,owns_tfgun,consent_version) VALUES($1,'SYNTHETIC CI','',false,1) RETURNING id",[hashToken(root)]);
    const ownerId=owner.rows[0].id;
    await db.query("INSERT INTO public.tf_admin_sessions(session_hash,participant_id,expires_at) VALUES($1,$2,clock_timestamp()+interval '15 minutes')",[hashToken(session),ownerId]);
    Object.assign(process.env,{VERCEL_ENV:"preview",TF_ADMIN_ENABLED:"1",TF_ADMIN_ID:String(ownerId),
      TF_ADMIN_ROOT_HASH:hashToken(root),TF_ADMIN_ORIGIN:origin,TF_ADMIN_INSTALL_WRITE:"1",
      TF_ADMIN_INSTALL_LEDGER_READY:"1",TF_ADMIN_INSTALL_STEPUP_HASH:hashToken(stepUp)});
    async function call(body,overrides={}){
      let status=0,result;
      const req={method:"POST",headers:{origin,host:"install-ci.invalid","content-type":"application/json",
        cookie:"__Host-tf-admin="+session},body,...overrides};
      const res={setHeader(){},status(s){status=s;return this;},json(b){result=b;return this;}};
      await handler(req,res);
      return {status,body:result};
    }
    const reserve=(hardware,number)=>({action:"reserve",hardware,number,stepUp});
    const a="020102030405",b="020102030406";
    process.env.VERCEL_ENV="production";
    assert.equal((await call(reserve(a,102))).status,503);
    process.env.VERCEL_ENV="preview";
    assert.equal((await call({...reserve(a,102),stepUp:root})).status,403);
    assert.equal((await call(reserve(a,102),{headers:{origin:"https://evil.invalid"}})).status,403);
    assert.equal((await call(reserve(a,102),{headers:{origin,host:"install-ci.invalid","content-type":"application/json",cookie:"__Host-tf-admin="+other}})).status,403);
    const race=await Promise.all([call(reserve(a,102)),call(reserve(b,102))]);
    assert.deepEqual(race.map(r=>r.status).sort(),[200,409]);
    const hardware=race.find(r=>r.status===200).body.hardware,device=hardware.toLowerCase();
    const kp=generateKeyPairSync("ec",{namedCurve:"prime256v1"});
    const der=kp.publicKey.export({format:"der",type:"spki"}),sha256=createHash("sha256").update(der).digest("hex");
    const keyId=sha256.slice(0,8).toUpperCase();
    const challenge={action:"challenge",hardware,number:102,keyId,publicDer:der.toString("hex"),sha256,stepUp};
    const ch1=await call(challenge);
    assert.equal(ch1.status,200);
    const ch2=await call(challenge);
    assert.equal(ch2.status,200);
    assert.notEqual(ch1.body.nonce,ch2.body.nonce);
    const complete=(nonce,number=102)=>({action:"complete",nonce,stepUp,
      signature:sign("sha256",P.payload(hardware,number,keyId,nonce),{key:kp.privateKey,dsaEncoding:"ieee-p1363"}).toString("hex")});
    const nonce=ch2.body.nonce;
    assert.equal((await call(complete(ch1.body.nonce))).status,403);
    assert.equal((await call(complete(nonce,103))).status,403);
    await db.query("UPDATE public.tf_install_challenges SET expires_at=clock_timestamp()-interval '1 second' WHERE device=$1",[device]);
    assert.equal((await call(complete(nonce))).status,403);
    const ch3=await call(challenge);
    assert.equal(ch3.status,200);
    const finish=complete(ch3.body.nonce);
    // Force failure AFTER the challenge is consumed and device row inserted.
    await db.query("CREATE FUNCTION public.tf_ci_reject_key() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'synthetic rollback fixture'; END; $$; CREATE TRIGGER tf_ci_reject_key BEFORE INSERT ON public.tf_result_keys FOR EACH ROW EXECUTE FUNCTION public.tf_ci_reject_key();");
    assert.equal((await call(finish)).status,503);
    const state=async()=> (await db.query("SELECT n.state,c.consumed_at,(SELECT count(*)::int FROM public.tf_result_devices) AS devices,(SELECT count(*)::int FROM public.tf_result_keys) AS keys FROM public.tf_install_numbers n JOIN public.tf_install_challenges c USING(device) WHERE n.device=$1",[device])).rows[0];
    assert.deepEqual(await state(),{state:"RESERVED",consumed_at:null,devices:0,keys:0});
    await db.query("DROP TRIGGER tf_ci_reject_key ON public.tf_result_keys; DROP FUNCTION public.tf_ci_reject_key()");
    const finishRace=await Promise.all([call(finish),call(finish)]);
    assert.deepEqual(finishRace.map(r=>r.status).sort(),[200,403]);
    const final=await state();
    assert.equal(final.state,"REGISTERED");assert.ok(final.consumed_at);
    assert.equal(final.devices,1);assert.equal(final.keys,1);
    assert.equal((await call(finish)).status,403);
    assert.equal((await call(reserve(hardware,102))).status,409);
    console.log("REAL POSTGRES INSTALL PASS: conflict, expiry, rollback, concurrent replay");
  }finally{await db.end();}
});
