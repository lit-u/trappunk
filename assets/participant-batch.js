"use strict";
(function(root){
  function encode(profiles,qr){
    if(!Array.isArray(profiles)||profiles.length<1||profiles.length>120||!qr||typeof qr.profilePayload!=="function")throw Error("Invalid roster");
    const seen=new Set(),rows=[];
    for(const p of profiles){
      if(!p||p.id==="TF-000000"||seen.has(p.id))throw Error("Duplicate or invalid ID");
      const row=qr.profilePayload({...p,age:undefined,ageGroup:p.ageGroup??"",country:p.country??""});
      if(!row.startsWith("TFP4|")||row.length>110||/[^\x20-\x7e]/.test(row))throw Error("Invalid card");
      seen.add(p.id);rows.push(row);
    }
    return "TFR1\n"+rows.join("\n")+"\nEND|"+rows.length+"\n";
  }
  if(typeof module==="object"&&module.exports)module.exports=encode;else root.TrapfanBatch=encode;
})(globalThis);
