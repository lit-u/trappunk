(()=>{"use strict";
const $=id=>document.getElementById(id),KEY="trapfan-participant-recovery-v1",query=new URLSearchParams(location.search),demo=query.get("demo")==="1";
const words={lt:{title:"Prijungti šį įrenginį",hint:"Atidaryk savo profilį kitame įrenginyje, pasirink „Prijungti kitą įrenginį“ ir nuskenuok QR arba įklijuok kodą čia.",code:"Vienkartinis prisijungimo kodas",warning:"Prijunk tik savo įrenginį. Kodas panaudojamas vieną kartą ir galioja 5 minutes.",submit:"Prisijungti",back:"Mano profilis",already:"Šioje naršyklėje jau yra prisijungimas. Esamo profilio neperrašysime. Naudok jį arba kitą naršyklę.",invalid:"Kodas neteisingas, panaudotas, atšauktas arba pasibaigęs. Sukurk naują (arba atjunk nebenaudojamus įrenginius).",closed:"Prisijungimas per QR dar neįjungtas.",fail:"Nepavyko prisijungti. Bandyk dar kartą.",demo:"DEMO – tikros paskyros nejungiamos.",storage:"Naršyklė neleidžia išsaugoti prisijungimo. Naudok kitą naršyklę."},en:{title:"Connect this device",hint:"Open your profile on another device, select Connect another device, then scan the QR or paste the code here.",code:"One-time login code",warning:"Connect only your own device. The code works once and expires in 5 minutes.",submit:"Sign in",back:"My profile",already:"This browser already has a sign-in. We will not replace it. Use your existing profile or another browser.",invalid:"Code invalid, used, cancelled or expired. Create a new code (or disconnect unused devices).",closed:"QR sign-in is not enabled yet.",fail:"Could not sign in. Try again.",demo:"DEMO – no real account is connected.",storage:"This browser cannot store a sign-in. Use another browser."}};
let lang=query.get("lang")==="en"?"en":"lt",status="",busy=false,enabled=false;
const t=k=>words[lang][k]||k;
// Remove the fragment before any network call. Never include a code in a query or logs.
const fragment=new URLSearchParams(location.hash.slice(1));const supplied=fragment.getAll("c");if(location.hash)history.replaceState(null,"",location.pathname+location.search);if(supplied.length===1&&/^[a-f0-9]{64}$/.test(supplied[0]))$("code").value=supplied[0];
function render(){document.documentElement.lang=lang;$("lang").textContent=lang==="lt"?"EN":"LT";for(const e of document.querySelectorAll("[data-pair]"))e.textContent=t(e.dataset.pair);$("status").textContent=t(status);$("back").href="/me?lang="+lang+(demo?"&demo=1&profile=1":"");$("form").hidden=!enabled;$("submit").disabled=busy;}
function existing(){return localStorage.getItem(KEY)!==null;}
async function init(){if(demo){enabled=true;status="demo";render();return;}try{if(existing()){status="already";render();return;}const r=await fetch("/api/profile-connect",{cache:"no-store"});enabled=r.ok&&(await r.json()).enabled===true;if(!enabled)status="closed";}catch{status="storage";}render();}
$("lang").onclick=()=>{lang=lang==="lt"?"en":"lt";render();};
$("form").onsubmit=async e=>{e.preventDefault();if(!enabled||busy)return;if(demo){status="demo";render();return;}const code=$("code").value.trim().toLowerCase();if(!/^[a-f0-9]{64}$/.test(code)){status="invalid";render();return;}busy=true;render();try{
 if(existing()){enabled=false;status="already";return;}
 // Test persistence before consuming a one-shot code. Do not overwrite any existing profile.
 const probe="trapfan-connect-storage-test";localStorage.setItem(probe,"1");localStorage.removeItem(probe);
 const res=await fetch("/api/profile-connect",{method:"POST",cache:"no-store",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"redeem",code})});
 if(!res.ok){status=res.status===404||res.status===400?"invalid":res.status===503?"closed":"fail";return;}
 const data=await res.json();if(!/^s1_[a-f0-9]{64}$/.test(data.accessToken||"")||!/^TF-\d{6}$/.test(data.id||""))throw Error();
 if(existing()){status="already";enabled=false;return;}
 localStorage.setItem(KEY,data.accessToken);$("code").value="";location.replace("/me?lang="+lang);
 }catch{status="fail";}finally{busy=false;render();}};
render();init();
})();
