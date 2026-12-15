"use strict";
const P=require("./install-proof.cjs");
const R=require("../api/admin-install-check.js");
class InstallError extends Error{
  constructor(code,status=409){super(code);this.code=code;this.status=status;}
}
function need(ok,code,status){if(!ok)throw new InstallError(code,status);}
function identity(hardware,number){
  need(typeof hardware==="string"&&/^[0-9A-F]{12}$/.test(hardware)&&
    hardware!=="000000000000"&&!(parseInt(hardware.slice(0,2),16)&1)&&
    Number.isInteger(number)&&number>=1&&number<=999999999,"invalid",400);
  return {device:hardware.toLowerCase(),number};
}
function parse(b){
  need(b&&typeof b==="object"&&!Array.isArray(b),"invalid",400);
  const fields={
    reserve:"action,hardware,number,stepUp",
    challenge:"action,hardware,keyId,number,publicDer,sha256,stepUp",
    complete:"action,nonce,signature,stepUp"
  };
  need(Object.hasOwn(fields,b.action)&&Object.keys(b).sort().join(",")===fields[b.action],"invalid",400);
  need(typeof b.stepUp==="string"&&/^[0-9a-f]{64}$/.test(b.stepUp),"invalid",400);
  if(b.action==="complete"){
    need(typeof b.nonce==="string"&&/^[0-9A-F]{64}$/.test(b.nonce)&&
      typeof b.signature==="string"&&/^[0-9a-f]{128}$/.test(b.signature),"invalid",400);
    return {action:b.action,nonce:b.nonce,signature:b.signature};
  }
  const id=identity(b.hardware,b.number);
  if(b.action==="reserve")return {action:b.action,...id};
  let key;
  try{key=R.parse({hardware:b.hardware,keyId:b.keyId,publicDer:b.publicDer,sha256:b.sha256});}
  catch{throw new InstallError("invalid_key",400);}
  return {action:b.action,...id,key,sha256:b.sha256};
}
// All calls must run in a single transaction after current admin/session and
// separate step-up verification. Lock the existing registry too, so another
// writer cannot race the cross-device DER check during this transaction.
async function execute(db,x,sessionHash){
  const one=async(s,a)=>(await db.query(s,a)).rows[0]??null;
  await db.query("LOCK TABLE public.tf_install_numbers, public.tf_result_devices, public.tf_result_keys IN SHARE ROW EXCLUSIVE MODE");
  const missing=await one("SELECT 1 FROM public.tf_result_devices d LEFT JOIN public.tf_install_numbers n ON n.device=d.device WHERE n.device IS NULL OR n.state='RESERVED' LIMIT 1");
  const dangling=await one("SELECT 1 FROM public.tf_install_numbers n LEFT JOIN public.tf_result_devices d ON d.device=n.device WHERE n.state='REGISTERED' AND d.device IS NULL LIMIT 1");
  need(!missing&&!dangling,"ledger_incomplete",503);
  const absent=async key=>{
    need(await R.inspect(db,key)==="UNREGISTERED","registry_conflict");
  };
  const reserved=async(device,number)=>{
    const row=await one("SELECT number,state FROM public.tf_install_numbers WHERE device=$1",[device]);
    need(row&&row.state==="RESERVED"&&Number(row.number)===number,"reservation_conflict");
  };
  if(x.action==="reserve"){
    const rows=(await db.query("SELECT number,device,state FROM public.tf_install_numbers WHERE number=$1 OR device=$2",[x.number,x.device])).rows;
    const d=await one("SELECT 1 FROM public.tf_result_devices WHERE device=$1",[x.device]);
    need(!d,"registry_conflict");
    if(rows.length){
      need(rows.length===1&&Number(rows[0].number)===x.number&&rows[0].device===x.device&&rows[0].state==="RESERVED","reservation_conflict");
    }else{
      await db.query("INSERT INTO public.tf_install_numbers(number,device,state) VALUES($1,$2,'RESERVED')",[x.number,x.device]);
    }
    return {status:"RESERVED",number:x.number,hardware:x.device.toUpperCase(),installComplete:false};
  }
  if(x.action==="challenge"){
    await reserved(x.device,x.number);
    await absent(x.key);
    const nonce=P.newNonce();
    // A replacement challenge invalidates the previous nonce; no consumed
    // challenge can be replaced because the reservation becomes REGISTERED.
    await db.query("INSERT INTO public.tf_install_challenges(device,nonce,session_hash,key_id,public_der,sha256,expires_at) VALUES($1,$2,$3,$4,$5,$6,clock_timestamp()+interval '5 minutes') ON CONFLICT(device) DO UPDATE SET nonce=EXCLUDED.nonce,session_hash=EXCLUDED.session_hash,key_id=EXCLUDED.key_id,public_der=EXCLUDED.public_der,sha256=EXCLUDED.sha256,expires_at=EXCLUDED.expires_at,consumed_at=NULL",
      [x.device,nonce,sessionHash,x.key.id,x.key.der,x.sha256]);
    return {status:"CHALLENGE",nonce,expiresInSeconds:300,installComplete:false};
  }
  need(x.action==="complete","invalid",400);
  const c=await one("SELECT c.device,c.key_id,c.public_der,c.sha256,n.number FROM public.tf_install_challenges c JOIN public.tf_install_numbers n ON n.device=c.device WHERE c.nonce=$1 AND c.session_hash=$2 AND c.consumed_at IS NULL AND c.expires_at>clock_timestamp() AND n.state='RESERVED' FOR UPDATE OF c",[x.nonce,sessionHash]);
  need(c,"challenge_invalid",403);
  const id=Number(c.key_id),number=Number(c.number);
  const key={device:c.device,id,der:c.public_der};
  need(P.verifyProof({hardware:c.device.toUpperCase(),number,keyId:id.toString(16).padStart(8,"0").toUpperCase(),nonce:x.nonce,
    publicDer:c.public_der.toString("hex"),sha256:c.sha256,signature:x.signature}),"proof_invalid",403);
  await absent(key);
  // Consume and enroll atomically; rollback restores the challenge if any
  // insert fails. Never reactivate or overwrite an existing registry entry.
  const used=await db.query("UPDATE public.tf_install_challenges SET consumed_at=clock_timestamp() WHERE nonce=$1 AND session_hash=$2 AND consumed_at IS NULL AND expires_at>clock_timestamp()",[x.nonce,sessionHash]);
  need(used.rowCount===1,"challenge_invalid",403);
  await db.query("INSERT INTO public.tf_result_devices(device,school_id,enabled) VALUES($1,NULL,true)",[c.device]);
  await db.query("INSERT INTO public.tf_result_keys(device,key_id,public_der,enabled) VALUES($1,$2,$3,true)",[c.device,id,c.public_der]);
  const done=await db.query("UPDATE public.tf_install_numbers SET state='REGISTERED',registered_at=clock_timestamp() WHERE device=$1 AND number=$2 AND state='RESERVED'",[c.device,number]);
  need(done.rowCount===1,"reservation_conflict");
  return {status:"REGISTERED",hardware:c.device.toUpperCase(),number,keyId:id.toString(16).padStart(8,"0").toUpperCase(),
    proofOfPossession:true,installComplete:false};
}
module.exports={parse,execute,InstallError};
