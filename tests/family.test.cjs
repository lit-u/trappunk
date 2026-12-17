"use strict";
const {test}=require("node:test"),assert=require("node:assert/strict");
const {generateKeyPairSync,sign}=require("node:crypto");
const {hashToken}=require("../lib/participant-registration.cjs");
const {execute}=require("../lib/family.cjs");
const {enabled,handler}=require("../lib/family-api.cjs");
const env={VERCEL_ENV:"preview",TF_QR_CHARTS_ENABLED:"1",TF_QR_CHARTS_ISOLATED_DB:"1",TF_RESULT_RECEIPTS_ENABLED:"1",TF_CLUBHOUSE_QA_ONLY:"1",TF_CLUBHOUSE_QA_IDS:"1,2",TF_FAMILY_ENABLED:"1",TF_FAMILY_SUNS_QA_ENABLED:"1",DATABASE_URL:"postgresql://tf_training_preview_app:dummy@ep-gentle-sky-bc322g4p.c-16.us-east-1.aws.neon.tech/neondb"};
const A="ab".repeat(32),B="cd".repeat(32),C="ef".repeat(32),M="00000000-0000-4000-8000-000000000001",N="00000000-0000-4000-8000-000000000002",K="00000000-0000-4000-8000-000000000003";
const keys=generateKeyPairSync("ec",{namedCurve:"prime256v1"}),wrong=generateKeyPairSync("ec",{namedCurve:"prime256v1"}),der=keys.publicKey.export({format:"der",type:"spki"});
function proof({key=keys.privateKey,attempt=10,keyId=1}={}){const p=Buffer.alloc(34);p.write("TR");p[2]=1;p[3]=0x12;p[4]=1;Buffer.from("010203040506","hex").copy(p,5);p.writeUInt32BE(keyId,11);p.writeUInt32BE(attempt,15);p.writeUInt32BE(1796200300,19);p.writeUInt32BE(1796200397,23);for(let i=0;i<25;i++)p[27+(i>>2)]|=1<<(6-2*(i%4));return Buffer.concat([p,sign("sha256",p,{key,dsaEncoding:"ieee-p1363"})]).toString("base64url");}
function fixture(){
 const p=[{id:1,age:30,age_group:"22+",suspended:false},{id:2,age:30,age_group:"22+",suspended:false},{id:3,age:30,age_group:"22+",suspended:false}];let members=[{id:M,guardian_id:1,participant_id:11,alias:"Robotas",ageGroup:"10+",avatar:"robot"},{id:N,guardian_id:1,participant_id:12,alias:"Lapė",ageGroup:"5+",avatar:"fox"},{id:K,guardian_id:2,participant_id:13,alias:"Žvaigždė",ageGroup:"15+",avatar:"star"}],school=null,calls=[],attempts=new Map();
 const rows=rows=>({rows}),row=v=>rows(v?[v]:[]),results=id=>[...attempts.values()].filter(a=>a.participant_id===id);
 const db={connect:async()=>{},end:async()=>{},query:async(s,v=[])=>{
 calls.push([s,v]);if(/^(BEGIN|COMMIT|ROLLBACK)$/.test(s))return rows([]);
 if(s.includes("FROM public.tf_participants m LEFT JOIN"))return row(p.find(x=>hashToken([A,B,C][x.id-1])===v[0]));
 if(s.startsWith("SELECT suns_test"))return row({suns_test:true});
 if(s.startsWith("SELECT id,participant_id,alias"))return row(members.find(x=>x.guardian_id===v[0]&&x.id===v[1]&&!x.archived));
 if(s.startsWith("SELECT tf_family.create_member")){members.push({id:"00000000-0000-4000-8000-000000000004",guardian_id:v[0],participant_id:14,alias:v[2],ageGroup:v[3],avatar:v[4]});return rows([]);}
 if(s.startsWith("SELECT tf_family.edit_member")){const m=members.find(x=>x.guardian_id===v[0]&&x.id===v[1]);Object.assign(m,{alias:v[2],avatar:v[3]});return row({ok:true});}
 if(s.startsWith("SELECT tf_family.archive_member")){members.find(x=>x.guardian_id===v[0]&&x.id===v[1]).archived=true;return row({ok:true});}
 if(s.includes("tf_runtime_scope.lock_active_preview_key"))return row(v[0]==="010203040506"&&v[1]===1?{public_der:der,school_id:school}:null);
 if(s.startsWith("INSERT INTO public.tf_attempt_owners")){const key=v[0]+":"+v[1];if(attempts.has(key))return {rows:[],rowCount:0};attempts.set(key,{participant_id:v[2],school_id:v[3],proof_id:v[5],h:v[6],c:v[7],program:v[8],first:v[9],second:v[10],score:v[11],end:v[13]});return {rows:[],rowCount:1};}
 if(s.startsWith("SELECT participant_id,school_id,proof_id"))return row(attempts.get(v[0]+":"+v[1]));
 if(s.startsWith("SELECT m.id,m.alias"))return rows(members.filter(x=>x.guardian_id===v[0]&&!x.archived).map(({guardian_id,...m})=>({...m,series:results(m.participant_id).length})));
 if(s.startsWith("SELECT h,c,MAX(score)"))return rows(results(v[0]).map(a=>({h:a.h,c:a.c,score:a.score,series:1})));
 if(s.startsWith("SELECT h,c,program,score"))return rows(results(v[0]).map(({h,c,program,score,first,second,end})=>({h,c,program,score,first,second,end})));
 if(s.startsWith("SELECT tf_suns.wallet"))return row({wallet:{balance:results(v[0]).length*11,qrIntro:results(v[0]).length}});
 throw Error("unhandled "+s.slice(0,100));
 }};
 return {db,p,attempts,calls,setSchool:s=>school=s};
}
const run=(x,action,rest={},recoveryToken=A)=>execute(x.db,{action,recoveryToken,...rest},env);
test("family explicit scope, nickname only, create requires permission and no exposed credential",async()=>{const x=fixture();assert.equal((await run(x,"load")).members.length,2);await assert.rejects(run(x,"load",{},C),/family_forbidden/);await assert.rejects(run(x,"create",{alias:"QA",ageGroup:"10+",avatar:"robot",guardianConsent:false}),/invalid_family/);const r=await run(x,"create",{alias:"QA",ageGroup:"10+",avatar:"robot",guardianConsent:true});assert.equal(r.members.length,3);assert.ok(r.members.every(m=>!Object.hasOwn(m,"participant_id")));assert.equal(x.calls.find(([s])=>s.includes("tf_family.create_member"))[1][1].length,64);await assert.rejects(run(x,"edit",{memberId:K,alias:"Other",avatar:"fox"}),/family_not_found/);});
test("real signed QR is assigned to selected dependent only; duplicates cannot reassign",async()=>{const x=fixture(),token=proof();const r=await run(x,"claim",{memberId:M,token});assert.equal(r.saved.created,true);assert.equal(r.saved.result.score,25);assert.equal(r.members[0].series,1);assert.equal(r.members[0].sunsTest.balance,11);assert.equal(r.members[1].series,0);assert.equal(r.members[1].sunsTest.balance,0);assert.equal(x.attempts.values().next().value.participant_id,11);assert.equal((await run(x,"claim",{memberId:M,token})).saved.created,false);await assert.rejects(run(x,"claim",{memberId:N,token}),{code:"already_claimed"});await assert.rejects(run(x,"claim",{memberId:M,token},B),/family_not_found/);assert.equal(x.attempts.size,1);assert.equal((await run(x,"load",{},B)).members[0].series,0);for(const secret of [token,A,"010203040506","participant_id","proof_id"])assert.ok(!JSON.stringify(r).includes(secret));});
test("forged, unknown, reserved, school and archived member proofs rejected",async()=>{const x=fixture();await assert.rejects(run(x,"claim",{memberId:M,token:proof({key:wrong.privateKey})}),{code:"untrusted"});await assert.rejects(run(x,"claim",{memberId:M,token:proof({keyId:2})}),{code:"untrusted"});await assert.rejects(run(x,"claim",{memberId:M,token:proof({keyId:0xffffffff})}),{code:"test_only"});x.setSchool("school");await assert.rejects(run(x,"claim",{memberId:M,token:proof()}),{code:"school_enrollment"});x.setSchool(null);await run(x,"archive",{memberId:M});await assert.rejects(run(x,"claim",{memberId:M,token:proof()}),/family_not_found/);assert.equal(x.attempts.size,0);});
test("family feature gate, no client-provided participant ID or public setting",async()=>{assert.equal(enabled(env),true);assert.equal(enabled({...env,TF_FAMILY_ENABLED:"0"}),false);assert.equal(enabled({...env,VERCEL_ENV:"production"}),false);const api=handler(env,()=>{throw Error("unexpected db");});for(const extras of [{participantId:11},{isPublic:true},{amount:100}]){const res={setHeader(){},status(n){this.code=n;return this;},json(v){this.body=v;return this;}};await api({method:"POST",headers:{host:"preview.example",origin:"https://preview.example","content-type":"application/json"},body:{action:"load",recoveryToken:A,...extras}},res);assert.equal(res.code,400);}});
