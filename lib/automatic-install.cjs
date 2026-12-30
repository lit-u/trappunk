"use strict";
const crypto=require("node:crypto");
const P=require("./install-proof.cjs");
const BASE="9abfd218dc5ab8e758be86ef615301d69f3485f4";
class InstallError extends Error{constructor(code,status=409){super(code);this.code=code;this.status=status;}}
function need(ok,code="invalid",status=400){if(!ok)throw new InstallError(code,status);}
const hex=(s,n)=>typeof s==="string"&&s.length===n&&/^[0-9a-f]+$/.test(s);
function exact(o,keys){return o&&typeof o==="object"&&!Array.isArray(o)&&Object.keys(o).sort().join(",")===keys.split(",").sort().join(",");}
function identity(mac,serial){need(typeof mac==="string"&&/^[0-9A-F]{12}$/.test(mac)&&mac!=="000000000000"&&!(parseInt(mac.slice(0,2),16)&1)&&Number.isInteger(serial)&&serial>=1&&serial<=999);return mac.toLowerCase();}
function report(r,manifest){
  need(exact(r,"device,serial,label,installedAtUtc,board,flashBytes,psramBytes,checks,firmware,version,rtc,key,packageManifestSha256,status"));
  const device=identity(r.device,r.serial);
  need(r.label==="TFG"+String(r.serial).padStart(3,"0")&&r.firmware===BASE&&r.version==="V1.1"&&r.packageManifestSha256===manifest&&r.status==="LOCAL_INSTALL_PASS_SERVER_REGISTRATION_PENDING");
  need(r.board==="Waveshare ESP32-S3 Touch LCD 3.49B V2"&&r.flashBytes===16777216&&r.psramBytes===8388608);
  need(typeof r.installedAtUtc==="string"&&r.installedAtUtc.length<40&&Number.isFinite(Date.parse(r.installedAtUtc))&&typeof r.rtc==="string"&&/^TIME,OK,\d{4}-\d\d-\d\d \d\d:\d\d:\d\d UTC$/.test(r.rtc));
  const c=r.checks;
  need(exact(c,"package,flashVerify,identity,rtc,keyReadback,reboot,factoryBatteryTouch,batteryGameplay,signedQrClaim"));
  need(["package","flashVerify","identity","rtc","keyReadback"].every(k=>c[k]==="PASS")&&c.reboot==="OPERATOR_CONFIRMED"&&c.factoryBatteryTouch==="OPERATOR_CONFIRMED"&&c.batteryGameplay==="PENDING"&&c.signedQrClaim==="PENDING");
  const k=r.key;
  need(exact(k,"keyId,publicDer,sha256")&&typeof k.keyId==="string"&&/^[0-9A-F]{8}$/.test(k.keyId)&&k.keyId!=="00000000"&&k.keyId!=="FFFFFFFF"&&hex(k.publicDer,182)&&hex(k.sha256,64));
  try{
    const der=Buffer.from(k.publicDer,"hex"),pub=crypto.createPublicKey({key:der,format:"der",type:"spki"}),digest=crypto.createHash("sha256").update(der).digest("hex");
    need(pub.asymmetricKeyType==="ec"&&pub.asymmetricKeyDetails?.namedCurve==="prime256v1"&&pub.export({format:"der",type:"spki"}).equals(der)&&digest===k.sha256&&digest.slice(0,8).toUpperCase()===k.keyId);
    return {device,serial:r.serial,der,id:parseInt(k.keyId,16),report:r};
  }catch{throw new InstallError("invalid_key",400);}
}
function parse(b,manifest){
  need(b&&typeof b==="object"&&!Array.isArray(b));
  if(b.action==="list"){need(exact(b,"action"));return {action:"list"};}
  if(b.action==="reserve"){need(exact(b,"action,hardware,number,manifest")&&b.manifest===manifest);return {action:b.action,device:identity(b.hardware,b.number),serial:b.number};}
  if(b.action==="challenge"){need(exact(b,"action,report"));return {action:b.action,...report(b.report,manifest)};}
  if(b.action==="complete"){need(exact(b,"action,nonce,signature")&&typeof b.nonce==="string"&&/^[0-9A-F]{64}$/.test(b.nonce)&&hex(b.signature,128));return b;}
  throw new InstallError("invalid",400);
}
async function execute(db,x,manifest){
  const one=async(s,a)=>(await db.query(s,a)).rows[0]??null;
  if(x.action==="list"){
    const q=await db.query("SELECT a.device,a.serial,a.reserved_at,a.registered_at,a.report,d.enabled FROM public.tf_automatic_install a LEFT JOIN public.tf_result_devices d ON d.device=a.device ORDER BY a.serial");
    return {devices:q.rows};
  }
  await db.query("LOCK TABLE public.tf_automatic_install,public.tf_result_devices,public.tf_result_keys IN SHARE ROW EXCLUSIVE MODE");
  const absent=async(device,serial,k)=>{
    need(!await one("SELECT 1 FROM public.tf_result_devices WHERE device=$1 OR series_serial=$2",[device,serial]),"registry_conflict",409);
    if(k)need(!await one("SELECT 1 FROM public.tf_result_keys WHERE device=$1 OR public_der=$2 OR key_id=$3",[device,k.der,k.id]),"key_conflict",409);
  };
  if(x.action==="reserve"){
    await absent(x.device,x.serial);
    const rows=(await db.query("SELECT device,serial,manifest_sha,registered_at FROM public.tf_automatic_install WHERE device=$1 OR serial=$2",[x.device,x.serial])).rows;
    if(rows.length)need(rows.length===1&&rows[0].device===x.device&&Number(rows[0].serial)===x.serial&&rows[0].manifest_sha===manifest&&!rows[0].registered_at,"reservation_conflict",409);
    else await db.query("INSERT INTO public.tf_automatic_install(device,serial,manifest_sha) VALUES($1,$2,$3)",[x.device,x.serial,manifest]);
    return {status:"RESERVED",hardware:x.device.toUpperCase(),number:x.serial};
  }
  const active=async(row,k)=>{
    const d=await one("SELECT 1 FROM public.tf_result_devices WHERE device=$1 AND series_serial=$2 AND enabled AND school_id IS NULL",[k.device,k.serial]);
    const v=await one("SELECT 1 FROM public.tf_result_keys WHERE device=$1 AND key_id=$2 AND public_der=$3 AND enabled",[k.device,k.id,k.der]);
    need(d&&v&&row.registered_at,"registry_conflict",409);
    return {status:"REGISTERED",hardware:k.device.toUpperCase(),number:k.serial,keyId:k.report.key.keyId};
  };
  if(x.action==="challenge"){
    const row=await one("SELECT * FROM public.tf_automatic_install WHERE device=$1 AND serial=$2",[x.device,x.serial]);
    need(row&&row.manifest_sha===manifest,"reservation_required",409);
    if(row.registered_at){need(row.report?.key?.sha256===x.report.key.sha256,"registry_conflict",409);return active(row,x);}
    await absent(x.device,x.serial,x);
    const nonce=P.newNonce();
    await db.query("UPDATE public.tf_automatic_install SET report=$2::jsonb,nonce=$3,expires_at=clock_timestamp()+interval '5 minutes' WHERE device=$1",[x.device,JSON.stringify(x.report),nonce]);
    return {status:"CHALLENGE",nonce,expiresInSeconds:300};
  }
  const row=await one("SELECT * FROM public.tf_automatic_install WHERE nonce=$1 AND (registered_at IS NOT NULL OR expires_at>clock_timestamp())",[x.nonce]);
  need(row&&row.manifest_sha===manifest,"challenge_invalid",403);
  const k=report(row.report,manifest);
  need(k.device===row.device&&k.serial===Number(row.serial),"reservation_conflict",409);
  need(P.verifyProof({hardware:k.device.toUpperCase(),number:k.serial,keyId:k.report.key.keyId,nonce:x.nonce,publicDer:k.report.key.publicDer,sha256:k.report.key.sha256,signature:x.signature}),"proof_invalid",403);
  if(row.registered_at)return active(row,k);
  await absent(k.device,k.serial,k);
  await db.query("INSERT INTO public.tf_result_devices(device,series_serial,school_id,enabled) VALUES($1,$2,NULL,true)",[k.device,k.serial]);
  await db.query("INSERT INTO public.tf_result_keys(device,key_id,public_der,enabled) VALUES($1,$2,$3,true)",[k.device,k.id,k.der]);
  const done=await db.query("UPDATE public.tf_automatic_install SET registered_at=clock_timestamp() WHERE device=$1 AND registered_at IS NULL AND expires_at>clock_timestamp()",[k.device]);
  need(done.rowCount===1,"challenge_invalid",403);
  return {status:"REGISTERED",hardware:k.device.toUpperCase(),number:k.serial,keyId:k.report.key.keyId};
}
module.exports={BASE,InstallError,parse,execute,report,hex};
