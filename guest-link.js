"use strict";
(async()=>{
 const $=id=>document.getElementById(id);
 const status=s=>{$("status").textContent=s;};
 const code=new URLSearchParams(location.hash.slice(1)).get("code");
 history.replaceState(null,"",location.pathname);
 if(!/^[a-f0-9]{64}$/.test(code||"")){status("Netinkamas QR / Invalid QR");return;}
 try{
  const flags=await fetch("/api/guest-link",{cache:"no-store"});
  if(!flags.ok||!(await flags.json()).enabled){status("Susiejimas uždarytas / Linking closed");return;}
  const token=localStorage.getItem("trapfan-participant-recovery-v1");
  if(!/^[a-f0-9]{64}$/.test(token||"")){$("register").hidden=false;status("Reikia pagrindinio profilio / Primary profile required");return;}
  const post=async(path,body)=>{
   const response=await fetch(path,{method:"POST",headers:{"Content-Type":"application/json"},cache:"no-store",body:JSON.stringify(body)});
   if(!response.ok)throw Error("unavailable");return response.json();
  };
  const {participant:p}=await post("/api/participant-register",{action:"recover",token});
  if(!p||!/^TF-\d{6}$/.test(p.id))throw Error("profile");
  $("identity").textContent=p.id;$("name").textContent=p.name;
  $("card").hidden=false;status("Patikrink profilį / Check profile");
  let busy=false,linked=false;
  $("confirm").onchange=()=>{$("submit").disabled=busy||linked||!$("confirm").checked;};
  $("submit").onclick=async()=>{
   if(busy||linked||!$("confirm").checked)return;
   busy=true;$("submit").disabled=true;$("confirm").disabled=true;
   try{
    const r=await post("/api/guest-link",{action:"redeem",code,recoveryToken:token,confirm:true});
    if(r.id!==p.id)throw Error("profile");
    linked=true;status("Dalyvis susietas. Rezultatų sinchronizacija atskira. / Player linked. Results sync is separate.");
   }catch{status("Susieti nepavyko. Kreipkis į organizatorių. / Link failed. Contact the organizer.");}
   finally{busy=false;$("confirm").disabled=linked;$("submit").disabled=linked||!$("confirm").checked;}
  };
 }catch{status("Profilis arba paslauga nepasiekiama / Profile or service unavailable");}
})();
