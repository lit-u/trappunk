"use strict";
const $=id=>document.getElementById(id);
const query=new URLSearchParams(location.search);
const publicView=location.pathname.startsWith("/@");
const demo=!publicView&&query.get("demo")==="1";const profileDemo=demo&&query.get("profile")==="1";
const KEY="trapfan-participant-recovery-v1";
const lt={footerDocs:"ŽINYNAS",footerTree:"Dovanų grandinė",eyebrow:"MY TRAPFAN",title:"Mano pasiekimai",subtitle:"Tavo treniruotės. Tavo rekordai.",latest:"Nauja serija",first:"Pirmu šūviu",second:"Antru šūviu",miss:"Nepataikyta",nickname:"Vardas varžybose",consent:"Sutinku su testinio profilio sukūrimu šiame privačiame bandyme.",save:"Išsaugoti rezultatą",saved:"✓ Rezultatas išsaugotas.",profile:"MANO PROFILIS",records:"Asmeniniai rekordai",history:"Treniruočių istorija",empty:"Dar nėra išsaugotų serijų.",awards:"Oficialios žvaigždės skiriamos pagal atskiras CHALLENGE taisykles.",getprofile:"Tavo TRAPFAN profilis",profilehint:"Vienas dalyvio kodas – treniruotėms ir varžyboms.",register:"Dalyvio kortelė",privacy:"QR neatstoja žaidėjo tapatybės. Mokyklų įskaitos bus atskiros.",loading:"Tikriname rezultatą…",test:"TESTINIS QR. Rodomi nuskaityti, bet nepatvirtinti duomenys. Į rekordus nepatenka.",demo:"DEMO. Visi rezultatai ir profilis išgalvoti, niekas nesaugoma serveryje.",ready:"Parašas patikrintas. Patvirtink, kam priklauso rezultatas.",closed:"Rezultatų priėmimas dar neatidarytas.",none:"Nuskenuok TFGUN QR RESULT arba atverk savo dalyvio kortelę.",invalid_qr:"Neteisingas arba nebaigtas QR kodas.",untrusted:"Įrenginio raktas nežinomas arba parašas neteisingas.",test_only:"Testinio rezultato išsaugoti negalima.",already_claimed:"Ši serija jau priskirta. Antrą kartą išsaugoti negalima.",profile_required:"Reikalinga tavo dalyvio kortelė.",school_enrollment:"Mokyklos rezultatui reikalingas mokytojo priskirtas profilis.",invalid_nickname:"Įrašyk 1–20 raidžių, skaičių, tarpų ar brūkšnelių ir patvirtink sutikimą.",unavailable:"Nepavyko pasiekti serverio. Bandyk vėliau.",saveDemo:"Išsaugoti DEMO rezultatą",for:"Išsaugoti žaidėjui",testBadge:"TEST · NEPATVIRTINTA",verifiedBadge:"PATVIRTINTA",demoBadge:"DEMO",done:"Išsaugota. Gali perduoti TFGUN kitam.",series:"ser.",duplicate:"Rezultatas jau išsaugotas tavo profilyje."};
const en={footerDocs:"DOCS",footerTree:"Gift Chain",eyebrow:"MY TRAPFAN",title:"My achievements",subtitle:"Your practice. Your personal bests.",latest:"New series",first:"First shot",second:"Second shot",miss:"Misses",nickname:"Competition name",consent:"I agree to create a test profile in this private pilot.",save:"Save result",saved:"✓ Result saved.",profile:"MY PROFILE",records:"Personal bests",history:"Practice history",empty:"No saved series yet.",awards:"Official stars follow the separate CHALLENGE rules.",getprofile:"Your TRAPFAN profile",profilehint:"One player code for practice and competitions.",register:"Player card",privacy:"A QR proof does not identify the shooter. School rankings will remain separate.",loading:"Checking result…",test:"TEST QR. Decoded but NOT authenticated data. Not eligible for records.",demo:"DEMO. All results and the player are fictional. Nothing is stored on the server.",ready:"Signature verified. Confirm the player before saving.",closed:"Result submission is not open yet.",none:"Scan TFGUN QR RESULT or open your player card.",invalid_qr:"Invalid or incomplete QR code.",untrusted:"Unknown device key or invalid signature.",test_only:"Test results cannot be saved.",already_claimed:"This attempt has already been claimed. It cannot be claimed again.",profile_required:"Your player card is required.",school_enrollment:"This school result requires a teacher-assigned profile.",invalid_nickname:"Enter 1–20 letters, numbers, spaces or hyphens and consent.",unavailable:"Server unavailable. Try again later.",saveDemo:"Save DEMO result",for:"Save for",testBadge:"TEST · UNVERIFIED",verifiedBadge:"VERIFIED",demoBadge:"DEMO",done:"Saved. You can hand TFGUN to the next player.",series:"series",duplicate:"Already saved to your profile."};
Object.assign(lt,{
  skinLabel:"Stilius",eyebrow:"OLYMPIC TRAP TRENIRUOKLIS",getprofile:"Tavo profilis",avatarLabel:"Keisti avatarą",avatarSilhouette:"Trafaretas",avatarOwl:"Pelėda",avatarFox:"Lapė",avatarRobot:"Robotas",avatarClay:"Lėkštelė",competitionHistory:"Varžybų istorija",notConnected:"Dar neprijungta",
  title:"Mano pasiekimai",subtitle:"Žaisk. Gerink rekordus. Rink ženklelius!",latest:"Tavo nauja serija",targets:"Tavo 25 lėkštelės",
  scoreNice:"Puikiai padirbėta!",scorePerfect:"TOBULA SERIJA!",scoreKeep:"Kiekviena serija – nauja patirtis!",recordPotential:"Gali pagerinti savo rekordą!",
  recordEarned:"NAUJAS ASMENINIS REKORDAS!",recordBest:"TAVO GERIAUSIAS REZULTATAS!",collection:"Mano ženkleliai",collectionHint:"Maži pasiekimai, didelė pažanga!",
  badgeStart:"Pirmoji serija",badge20:"20+ klubas",badge25:"Tobula serija",badge100:"100 lėkštelių",earned:"PELNYTA",
  progressShots:"lėkštelių",progressSeries:"ser.",saveDemo:"Pasiimti savo rezultatą · DEMO",save:"Pasiimti savo rezultatą",
  first:"Pirmu šūviu",second:"Antru šūviu",miss:"Pro šalį",awards:"Šie treniruočių ženkleliai nėra oficialios CHALLENGE žvaigždės.",
  test:"TESTINIS QR. Tai nuskaityti, bet nepatvirtinti duomenys. Pasiekimai neskiriami."
});
Object.assign(en,{
  skinLabel:"Design",eyebrow:"OLYMPIC TRAP SIMULATOR",getprofile:"Your profile",avatarLabel:"Change avatar",avatarSilhouette:"Silhouette",avatarOwl:"Owl",avatarFox:"Fox",avatarRobot:"Robot",avatarClay:"Clay",competitionHistory:"Competition history",notConnected:"Not connected yet",
  title:"My achievements",subtitle:"Play. Beat your records. Collect badges!",latest:"Your new series",targets:"Your 25 clays",
  scoreNice:"Great work!",scorePerfect:"PERFECT SERIES!",scoreKeep:"Every series is new experience!",recordPotential:"You can beat your personal best!",
  recordEarned:"NEW PERSONAL BEST!",recordBest:"YOUR PERSONAL BEST!",collection:"My badges",collectionHint:"Small achievements, big progress!",
  badgeStart:"First series",badge20:"20+ club",badge25:"Perfect series",badge100:"100 clays",earned:"EARNED",
  progressShots:"clays",progressSeries:"series",saveDemo:"Collect your result · DEMO",save:"Collect your result",
  first:"First shot",second:"Second shot",miss:"Misses",awards:"Practice badges are separate from official CHALLENGE stars.",
  test:"TEST QR. Decoded but NOT authenticated data. Achievements are not awarded."
});
Object.assign(lt,{
  settingsTitle:"Redaguoti profilį",handleLabel:"Viešo profilio adresas (@nick)",publicToggle:"Viešai rodyti mano slapyvardį, avatarą, rekordus ir ženklelius.",
  settingsHint:"Adresas sukuriamas automatiškai pagal Nick. Amžius ir TFGUN numeris neviešinami.",
  saveSettings:"Išsaugoti pakeitimus",settingsSaved:"✓ Profilis išsaugotas.",invalid_handle:"Nick turi būti 3–20 raidžių, skaičių, tarpų ar brūkšnelių. Pradėk raide arba skaičiumi.",
  invalid_settings:"Patikrink slapyvardį ir pasirinkimus.",handle_taken:"Šis slapyvardis jau užimtas arba rezervuotas kitam dalyviui.",handle_reserved:"Šis @nick rezervuotas arba neleistinas. Pasirink kitą.",handle_limit:"Išnaudojai 3 Nick pakeitimus per 12 mėnesių. Palik esamą Nick, jei nori išsaugoti kitus nustatymus.",handleQuota:"Liko Nick pakeitimų: ",handleQuotaPeriod:" / 12 mėn.",public_not_found:"Tokio viešo profilio nėra.",
  publicReady:"Vieši pasiekimai",goToProfile:"Mano pasiekimai",ownerReady:"Tavo asmeninis profilis."
});
Object.assign(en,{
  settingsTitle:"Edit profile",handleLabel:"Public profile address (@nick)",publicToggle:"Show my handle, avatar, personal bests and badges publicly.",
  settingsHint:"Your address follows your Nick automatically. Age and TFGUN serial stay private.",
  saveSettings:"Save changes",settingsSaved:"✓ Profile saved.",invalid_handle:"Nick must be 3–20 letters, digits, spaces or hyphens. Start with a letter or digit.",
  invalid_settings:"Check your nickname and preferences.",handle_taken:"That handle is taken or reserved for another participant.",handle_reserved:"This @nick is reserved or not allowed. Choose another.",handle_limit:"You have used your 3 Nick changes in 12 months. Keep your current Nick to save other settings.",handleQuota:"Nick changes remaining: ",handleQuotaPeriod:" / 12 months",public_not_found:"Public profile not found.",
  publicReady:"Public achievements",goToProfile:"My achievements",ownerReady:"Your private profile."
});
Object.assign(lt,{cardName:"Nick",optionalDetails:"Papildomi duomenys (neprivalomi)",cardCity:"Miestas",cardAge:"Amžius (neviešas)",cardSerial:"TFGUN numeris",invalid_card:"Patikrink vardą, miestą, amžių ir TFGUN numerį.",extraActions:"Papildomi veiksmai",downloadQr:"Atsisiųsti QR (PNG)",backupRecovery:"Išsisaugoti privačią atkūrimo nuorodą",backupHint:"Atkūrimo nuoroda lyg slaptažodis. Nesidalink ja.",backupCopied:"Privati nuoroda nukopijuota.",register:"Dalyvio QR kortelė"});
Object.assign(en,{cardName:"Nick",optionalDetails:"Additional details (optional)",cardCity:"City",cardAge:"Age (private)",cardSerial:"TFGUN serial",invalid_card:"Check your name, city, age and TFGUN serial.",extraActions:"Additional actions",downloadQr:"Download QR (PNG)",backupRecovery:"Save private recovery link",backupHint:"Treat the recovery link like a password. Do not share it.",backupCopied:"Private link copied.",register:"Player QR card"});
Object.assign(lt,{"avatar_silhouette":"Trafaretas","avatar_punk":"Pankas","avatar_goth":"Gotė","avatar_emo":"Emo","avatar_ghost":"Šmėkla","avatar_neon":"Neoninė mergina","avatar_diva":"Disco diva","avatar_witch":"Ragana","avatar_rockabilly":"Rockabilly","avatar_grandpa":"Senis rokeris","avatar_professor":"Profesorius","avatar_alien":"Ateivis","avatar_robot":"Robotas","avatar_vampire":"Vampyras"});
Object.assign(en,{"avatar_silhouette":"Silhouette","avatar_punk":"Punk","avatar_goth":"Goth","avatar_emo":"Emo","avatar_ghost":"Ghost","avatar_neon":"Neon girl","avatar_diva":"Disco diva","avatar_witch":"Witch","avatar_rockabilly":"Rockabilly","avatar_grandpa":"Rocking grandpa","avatar_professor":"Mad professor","avatar_alien":"Alien","avatar_robot":"Robot","avatar_vampire":"Vampire"});
Object.assign(lt,{tabAchievements:"Rekordai",tabClub:"MY CLUB",clubLoading:"Kraunamas klubas…",clubUnavailable:"Klubas šiuo metu nepasiekiamas.",tabProfile:"Profilis",tabLabel:"Profilio skyriai"});
Object.assign(en,{tabAchievements:"Best Series",tabClub:"MY CLUB",clubLoading:"Loading club…",clubUnavailable:"Club is currently unavailable.",tabProfile:"Profile",tabLabel:"Profile sections"});
Object.assign(lt,{tabTraining:"Treniruotės",trainingHint:"JSON treniruotės · nepatvirtintos. Jos nekeičia QR rekordų, pasiekimų ar reitingų.",importJson:"IMPORT JSON",chooseRounds:"Pasirink savo serijas",chooseHint:"Patikrink žaidėją ir pažymėk tik savo serijas.",selectAll:"Pažymėti visas",importSave:"Išsaugoti pasirinktas",cancelImport:"Atšaukti",trainingPublic:"Viešai rodyti JSON treniruotes (nepatvirtintos).",trainingBests:"Asmeniniai treniruočių rekordai",trainingHistory:"Importuotos serijos",training_count:"Serijos",training_avg:"Vidurkis",training_format:"Nepalaikomas JSON formatas arba per didelis failas.",training_invalid:"Netinkami serijos duomenys.",training_closed:"Importas dar neatidarytas.",training_public_profile:"Pirma įjunk viešą profilį.",training_ignored:"Praleistos netinkamos ar nebaigtos serijos: ",training_added:"Naujai išsaugota: ",training_duplicate:"Pasikartojančios serijos neįrašytos.",training_private:"Treniruotės privačios. Viešumas galimas tik įjungus viešą profilį.",training_unknown:"Data nežinoma",confirmedHistory:"Patvirtintos QR serijos",targetLegend:"HIT1 · HIT2 · MISS"});
Object.assign(en,{tabTraining:"Training",trainingHint:"JSON training · unverified. These do not change QR records, achievements or rankings.",importJson:"IMPORT JSON",chooseRounds:"Choose your series",chooseHint:"Check the player and select only your own series.",selectAll:"Select all",importSave:"Save selected",cancelImport:"Cancel",trainingPublic:"Share JSON training publicly (unverified).",trainingBests:"Personal training bests",trainingHistory:"Imported series",training_count:"Series",training_avg:"Average",training_format:"Unsupported JSON format or file too large.",training_invalid:"Invalid series data.",training_closed:"Import is not open yet.",training_public_profile:"Enable your public profile first.",training_ignored:"Invalid or incomplete series skipped: ",training_added:"Newly saved: ",training_duplicate:"Duplicate series were not saved.",training_private:"Training is private. Sharing requires a public profile.",training_unknown:"Unknown date",confirmedHistory:"Verified QR series",targetLegend:"HIT1 · HIT2 · MISS"});
lt.cardAgeGroup="Amžiaus grupė (nevieša)";en.cardAgeGroup="Age group (private)";
lt.demoProfileNote="Demonstracinis profilis. Tikri duomenys nesaugomi.";en.demoProfileNote="Demo profile. No real data is stored.";lt.history=lt.confirmedHistory;en.history=en.confirmedHistory;
Object.assign(lt,{cardGender:"Lytis (nevieša)",genderMale:"Vyriška",genderFemale:"Moteriška",notSpecified:"Nenurodyta",cardCountry:"Šalis",countryPublic:"Viešai rodyti pasirinktą šalį.",invalid_country:"Pasirink šalį.",settingsHint:"Adresas sukuriamas pagal Nick. Amžius, lytis ir TFGUN numeris neviešinami."});
Object.assign(en,{cardGender:"Gender (private)",genderMale:"Male",genderFemale:"Female",notSpecified:"Not specified",cardCountry:"Country",countryPublic:"Show my selected country publicly.",invalid_country:"Choose a country.",settingsHint:"Your address follows your Nick. Age, gender and TFGUN serial stay private."});
Object.assign(lt,{title:"Profilis",subtitle:"Tavo rekordai, klubai ir varžybos.",goToProfile:"Profilis",tabAchievements:"Rekordai",showMore:"Rodyti daugiau",showLess:"Rodyti mažiau",filterAll:"Visi",sortLatest:"Naujausi",sortBest:"Geriausi",formDetails:"Paskutinės 8 serijos",filterCategory:"Kategorija",sortOrder:"Rikiavimas"});
Object.assign(en,{title:"Profile",subtitle:"Your records, clubs and competitions.",goToProfile:"Profile",tabAchievements:"Best Series",showMore:"Show more",showLess:"Show less",filterAll:"All",sortLatest:"Latest",sortBest:"Best",formDetails:"Last 8 series",filterCategory:"Category",sortOrder:"Sort"});
let activeTab="achievements";
let historyCategory="all",historySort="latest",historyLimit=5;
const tabs=["achievements","club","charts","events","profile"];
function canViewClub(){return canEditProfile()&&profile?.restrictedPilot===true&&(!profile?.youthPilot||profile.youthClubsEnabled===true);}
let settingsProfile=null,settingsStatus="",stylesMoved=false,qrId=null;
let lang=query.get("lang")==="en"?"en":"lt",proof=null,credential=null,data=null,profile=null,statusKey="loading",saved=false,newRecord=false,clubSavedNick="",clubSavedCompetition=null;
Object.assign(lt,{qrAgeGroup:"Amžiaus grupė (nevieša)",qrChooseAge:"Pasirink",qrPrivacy:"Privatumo informacija",qrPrivate:"Profilis privatus, klubui nepriskiriamas.",qrConsent:"Esu pilnametis, perskaičiau privatumo informaciją ir sutinku su privataus profilio sukūrimu bei rezultato išsaugojimu.",qrCreate:"Sukurti profilį ir išsaugoti rezultatą",adult_required:"Šis pilotas skirtas tik pilnamečiams.",signup_capacity:"Registracijos pilotas pasiekė dalyvių limitą.",profile_changed:"Šioje naršyklėje pasikeitė profilis. Perkrauk puslapį.",qrFirstSaved:"Profilis sukurtas, rezultatas išsaugotas. Profilio skiltyje išsisaugok privačią atkūrimo nuorodą."});
Object.assign(en,{qrAgeGroup:"Age group (private)",qrChooseAge:"Choose",qrPrivacy:"Privacy information",qrPrivate:"Your profile is private; no club membership is created.",qrConsent:"I am an adult, have read the privacy information and agree to create a private profile and save the result.",qrCreate:"Create profile and save result",adult_required:"This pilot is for adults only.",signup_capacity:"The registration pilot has reached its participant limit.",profile_changed:"The profile in this browser has changed. Reload the page.",qrFirstSaved:"Profile created and result saved. Save your private recovery link in the Profile tab."});
Object.assign(lt,{publicCardTitle:"Vieša šaulio kortelė",publicCardHint:"Patvirtinti asmeniniai rekordai.",getprofile:"Mano profilis",profilehint:"Jau turi profilį? Šioje naršyklėje atverk savo privačią atkūrimo nuorodą iš telefono (Profilis → Papildomi veiksmai). Naujam profiliui nuskenuok nepanaudotą TFGUN RESULT QR.",register:"Dalyvio kortelė",none:"Šioje naršyklėje dar neprijungtas tavo profilis."});
Object.assign(en,{publicCardTitle:"Public player card",publicCardHint:"Verified personal bests.",getprofile:"My profile",profilehint:"Already have a profile? Open your private recovery link from your phone in this browser (Profile → Additional actions). For a new profile, scan an unused TFGUN RESULT QR.",register:"Player card",none:"Your profile is not connected in this browser."});
Object.assign(lt,{qrConsent15:"Man yra bent 15 metų. Perskaičiau privatumo informaciją ir sutinku su privataus profilio sukūrimu bei rezultato saugojimu. Naudoju išgalvotą Nick.",youth_private_fields:"15–17 m. profilyje galima keisti tik slapyvardį ir išvaizdą.",withdrawYouth:"Atšaukti profilio sutikimą",withdrawYouthConfirm:"Profilis taps nepasiekiamas, o viešinimas bus išjungtas. Dėl duomenų ištrynimo kreipkis info@trapfan.com. Atšaukti sutikimą?"});
Object.assign(en,{qrConsent15:"I am at least 15. I have read the privacy information and agree to create a private profile and store my result. I use a made-up nickname.",youth_private_fields:"A 15–17 profile can change only its nickname and appearance.",withdrawYouth:"Withdraw profile consent",withdrawYouthConfirm:"Your profile will become inaccessible and sharing will be disabled. Contact info@trapfan.com about data erasure. Withdraw consent?"});
Object.assign(lt,{desktopTitle:"Atidaryti profilį kompiuteryje",desktopHint:"Nukopijuok privačią nuorodą ir atverk ją savo kompiuterio naršyklėje. Ji veikia kaip slaptažodis – neskelbk ir nesiųsk kitiems. Viešas @nick adresas skirtas tik rekordams.",desktopCopy:"Kopijuoti privačią prisijungimo nuorodą",desktopPaste:"Įklijuok privačią prisijungimo nuorodą iš savo QR profilio telefone",desktopLogin:"Atidaryti mano profilį",desktopInvalid:"Nuoroda netinkama arba nebegalioja.",desktopConflict:"Šioje naršyklėje jau yra kitas profilis. Naudok kitą naršyklės profilį.",desktopCopied:"Nukopijuota. Atverk nuorodą savo kompiuteryje.",qrFirstSaved:"Profilis sukurtas, rezultatas išsaugotas.",profilehint:"Telefone atverk savo QR profilį → „Atidaryti profilį kompiuteryje“ → „Kopijuoti privačią prisijungimo nuorodą“. Įklijuok nuorodą žemiau. Naujam profiliui nuskenuok nepanaudotą TFGUN RESULT QR."});
Object.assign(en,{desktopTitle:"Open profile on a computer",desktopHint:"Copy your private link and open it in your computer's browser. It works like a password – keep it private. The public @handle address only shows bests.",desktopCopy:"Copy private sign-in link",desktopPaste:"Paste your private sign-in link from your mobile QR profile",desktopLogin:"Open my profile",desktopInvalid:"This link is invalid or expired.",desktopConflict:"Another profile is already connected in this browser. Use a separate browser profile.",desktopCopied:"Copied. Open the link on your computer.",qrFirstSaved:"Profile created, result saved.",profilehint:"On your phone, open your QR profile → ‘Open profile on a computer’ → ‘Copy private sign-in link’. Paste the link below. For a new profile, scan an unused TFGUN RESULT QR."});
const t=k=>(lang==="en"?en:lt)[k]||k;
// A skin is purely presentation. Never derive scoring categories or credentials from it.
const SKINS=new Set(["master","pro","fan","funny","play"]);
const skinKey=()=> "trapfan-profile-skin-v1:"+(demo?"demo":profile?.id||"guest");
let activeSkin="play",skinOwner=null;
function applySkin(value){
  activeSkin=SKINS.has(value)?value:"play";
  document.documentElement.setAttribute("data-skin",activeSkin);
  $("skin").value=activeSkin;
}
function syncSkin(){
  if(profile?.settings)return;
  const key=skinKey();
  if(key!==skinOwner){
    let stored=null;try{stored=localStorage.getItem(key);}catch{}
    const guestToProfile=skinOwner==="trapfan-profile-skin-v1:guest"&&!!profile;
    const value=SKINS.has(stored)?stored:guestToProfile?activeSkin:"play";
    skinOwner=key;applySkin(value);
    if(guestToProfile&&!SKINS.has(stored))try{localStorage.setItem(key,value);}catch{}
  }
}
$("skin").onchange=()=>{
  applySkin($("skin").value);
  if(profile?.settings)return;
  skinOwner=skinKey();
  try{localStorage.setItem(skinOwner,activeSkin);}catch{}
};
const AVATARS=new Set(["silhouette","punk","goth","emo","ghost","neon","diva","witch","rockabilly","grandpa","professor","alien","robot","vampire"]);
let activeAvatar="silhouette",avatarOwner=null;
function avatarKey(){return profile?"trapfan-profile-avatar-v1:"+(demo?"demo":profile.id):null;}
function applyAvatar(value){
  activeAvatar=AVATARS.has(value)?value:"silhouette";
  $("avatar-art").setAttribute("data-avatar",activeAvatar);
  $("avatar-select").value=activeAvatar;
}
function syncAvatar(){
  if(profile?.settings){$("avatar-select").disabled=publicView;return;}
  const key=avatarKey();
  if(key!==avatarOwner){
    avatarOwner=key;
    let value=null;if(key)try{value=localStorage.getItem(key);}catch{}
    applyAvatar(value);
  }
  $("avatar-select").disabled=!key;
}
$("avatar-select").onchange=()=>{
  const key=avatarKey();if(!key)return;
  applyAvatar($("avatar-select").value);
  if(profile?.settings)return;
  try{localStorage.setItem(key,activeAvatar);}catch{}
};
function setStatus(key){statusKey=key;$("status").textContent=t(key);$("status").hidden=key==="ownerReady";}
function node(tag,text,cls){const n=document.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n;}
function category(x){
  if(x.h===1)return x.c===1?"MASTER":"PRO";
  if(x.h===2)return "FAN";
  if(x.h===3)return "FUNNY";
  return "";
}
function categoryNode(x){
  const n=node("span",category(x),"category-label");
  n.dataset.category=category(x);
  return n;
}
function preset(x){return "H"+x.h+"C"+x.c+" · ISSF "+x.program;}
Object.assign(lt,{formRecent:"Paskutinės serijos · naujausia pirma",formUnknown:"Nėra serijų su patikimu laiku"});
Object.assign(en,{formRecent:"Recent series · newest first",formUnknown:"No reliably timed series"});
// Original completion time only; dates without an exact time and missing
// timestamps cannot establish the latest series reliably.
function recentForm(rows,key){
  const dated=[];
  for(const r of rows){
    if(category(r)!==key||!Number.isInteger(r.score)||r.score<0||r.score>25)continue;
    const time=typeof r.end==="number"&&r.end>0?r.end*1000:
      typeof r.endedAt==="string"&&/T.*(?:Z|[+-]\d{2}:\d{2})$/i.test(r.endedAt)?Date.parse(r.endedAt):NaN;
    if(Number.isFinite(time))dated.push({time,score:r.score});
  }
  dated.sort((a,b)=>b.time-a.time);
  const recent=dated.slice(0,8).map(r=>r.score);
  return {recent,percent:recent.length?Math.round(recent.reduce((sum,n)=>sum+n,0)*100/(25*recent.length)):null};
}
// Display-only category summary: do not change verified records, badge
// counters or training storage. On a tied score prefer lower H/C/ISSF.
function renderBests(container,records,history=null){
  const best=new Map();
  for(const r of records){
    const key=category(r);
    if(!key||!Number.isInteger(r.score)||r.score<0||r.score>25)continue;
    const previous=best.get(key);
    if(!previous||r.score>previous.score||
       (r.score===previous.score&&(r.h-previous.h||r.c-previous.c||r.program-previous.program)<0))best.set(key,r);
  }
  container.replaceChildren();
  for(const key of ["MASTER","PRO","FAN","FUNNY"]){
    const r=best.get(key);if(!r)continue;
    const item=node("div",null,"record");
    item.append(categoryNode(r),node("span",preset(r),"best-preset"),node("strong",String(r.score)));
    if(history){
      const f=recentForm(history,key);item.classList.add("with-form");
      const form=node("div",null,"best-form");
      form.setAttribute("aria-label",lang==="lt"?"Paskutinių serijų vidurkis procentais":"Recent series average in percent");
      form.append(node("strong",f.percent===null?"—":f.percent+"%"),node("small",f.recent.length+" "+t("series")));
      item.append(form);
      const recent=node(container.id==="records"?"details":"div",null,"best-recent");
      recent.append(node(container.id==="records"?"summary":"small",f.recent.length?t("formRecent"):t("formUnknown")));
      if(f.recent.length){const chips=node("div",null,"recent-scores");for(const score of f.recent)chips.append(node("span",String(score),"recent-score"));recent.append(chips);}
      item.append(recent);
    }
    container.append(item);
  }
}
function timeText(seconds){return Math.floor(seconds/60)+":"+String(seconds%60).padStart(2,"0");}
function dateText(epoch){return new Intl.DateTimeFormat(lang==="en"?"en-GB":"lt-LT",{dateStyle:"medium",timeStyle:"short",timeZone:"UTC"}).format(new Date(epoch*1000))+" UTC";}
function previousBest(x){return (profile?.best||[]).find(b=>preset(b)===preset(x))?.score??null;}
function isNewBest(x){const best=previousBest(x);return best===null||x.score>best;}
function targetBoard(x){
  const grid=$("targets"),values=x.outcomes;
  const valid=Array.isArray(values)&&values.length===25&&values.every(v=>[1,2,3].includes(v))&&
    values.filter(v=>v===1).length===x.first&&values.filter(v=>v===2).length===x.second&&values.filter(v=>v===3).length===x.miss;
  $("target-section").hidden=!valid;
  grid.replaceChildren();
  if(!valid)return;
  values.forEach((v,i)=>{
    const e=node("div",v===1?"✓":v===2?"2":"×","target "+["","first","second","miss"][v]);
    e.setAttribute("role","listitem");
    e.setAttribute("aria-label",(i+1)+": "+t(["","first","second","miss"][v]));
    
    grid.append(e);
  });
}
function renderBadges(){
  const records=profile?.best||[],total=records.reduce((sum,r)=>sum+Number(r.series||0),0),max=Math.max(0,...records.map(r=>Number(r.score||0)));
  const items=[
    ["🚀","badgeStart",total>=1,Math.min(total,1)+"/1 "+t("progressSeries")],
    ["⚡","badge20",max>=20,Math.min(max,20)+"/20"],
    ["🎯","badge25",max>=25,Math.min(max,25)+"/25"],
    ["🏅","badge100",total>=4,Math.min(total*25,100)+"/100 "+t("progressShots")]
  ];
  $("badges").replaceChildren();
  for(const [icon,key,earned,progress] of items){
    const el=node("div",null,"achievement"+(earned?" earned":""));
    const symbol=node("span",icon,"badge-icon");symbol.setAttribute("aria-hidden","true");
    const body=node("div");body.append(node("strong",t(key),"badge-name"),node("span",earned?"✓ "+t("earned"):progress,"badge-progress"));
    el.append(symbol,body);$("badges").append(el);
  }
}
function canEditProfile(){return !!profile?.settings&&!!credential&&!publicView&&!demo;}
function syncTabs(){
  const enabled=canEditProfile()||demo;
  if(!enabled||(activeTab==="club"&&!canViewClub()))activeTab="achievements";
  $("profile-tabs").classList.toggle("has-club",canViewClub());
  $("profile-tabs").hidden=!enabled;$("profile-tabs").setAttribute("aria-label",t("tabLabel"));
  for(const name of tabs){
    const allowed=name==="club"?canViewClub():name==="events"?(!profile?.youthPilot):name==="profile"?canEditProfile()||profileDemo:true;
    const selected=activeTab===name&&allowed;
    $("tab-"+name).setAttribute("aria-selected",String(selected));$("tab-"+name).tabIndex=selected?0:-1;
    $("panel-"+name).hidden=!selected;
    $("tab-"+name).hidden=!allowed;
  }
  // With no visible tabs (demo/public), the achievements region is ordinary content.
  if(enabled){$("panel-achievements").setAttribute("role","tabpanel");$("panel-achievements").setAttribute("aria-labelledby","tab-achievements");}
  else{$("panel-achievements").setAttribute("role","region");$("panel-achievements").removeAttribute("aria-labelledby");$("panel-achievements").setAttribute("aria-label",t("tabAchievements"));}
}
function selectTab(name){if(!canEditProfile()&&!demo||publicView||!tabs.includes(name))return;if(name==="club"&&!canViewClub()||name==="events"&&profile?.youthPilot)return;activeTab=name;syncTabs();syncEvents();}
for(const name of tabs){
  const button=$("tab-"+name);button.onclick=()=>selectTab(name);
  button.onkeydown=e=>{
    if(!["ArrowLeft","ArrowRight","Home","End"].includes(e.key))return;
    e.preventDefault();const available=tabs.filter(n=>!$("tab-"+n).hidden);const next=e.key==="Home"?available[0]:e.key==="End"?available.at(-1):available[(available.indexOf(name)+(e.key==="ArrowLeft"?-1:1)+available.length)%available.length];
    selectTab(next);$("tab-"+next).focus();
  };
}
Object.assign(lt,{pilot_invite:"Privatus bandymas. Pirmiausia atverk savo asmeninę kvietimo nuorodą ir sukurk kortelę.",pilot_private:"Šiame bandyme vieši profiliai ir vaikų registracija išjungti.",pilotPublic:"Viešas profilis kol kas išjungtas (privatus bandymas).",publicPilotToggle:"Viešai rodyti @nick, avatarą ir patvirtintus QR rekordus.",publicOptInNote:"Profilį galės peržiūrėti bet kas. Pasirink pilnamečių amžiaus grupę. Viešinimą gali išjungti. Privatumo informacija pateikta apačioje.",public_adult_required:"Viešinimui pasirink pilnamečių amžiaus grupę (18+, 22+ arba 60+)."});
Object.assign(en,{pilot_invite:"Private pilot. Open your invitation and create your player card first.",pilot_private:"Public profiles and child registration are disabled during this pilot.",pilotPublic:"Public profile is disabled during the private pilot.",publicPilotToggle:"Show my @handle, avatar and verified QR personal bests publicly.",publicOptInNote:"Anyone can view a public profile. Choose an adult age group. You can turn sharing off. See the privacy notice below.",public_adult_required:"Select an adult age group (18+, 22+ or 60+) to publish."});
Object.assign(lt,{locationLabel:"Miestas / šalis (neprivaloma)",locationPlaceholder:"Pvz. Palanga arba Lietuva",locationManual:"Įrašyti rankiniu būdu",locationClear:"Išvalyti",locationSource:"Vietovių katalogas:",locationSearching:"Ieškoma…",locationMissing:"Nėra pasiūlymų. Įrašyk miestą rankiniu būdu arba pasirink šalį.",locationUnavailable:"Miestų katalogas nepasiekiamas. Galima įrašyti rankiniu būdu.",locationChoose:"Pasirink vietą iš sąrašo arba įrašyk rankiniu būdu.",locationInvalid:"Miesto pavadinimas: iki 20 lotyniškų raidžių, skaičių, tarpų arba brūkšnelių.",locationManualHint:"Įrašyk miestą (iki 20 simbolių) ir, jei nori, pasirink šalį.",locationCountryOnly:"Tik šalis"});
Object.assign(en,{locationLabel:"City / country (optional)",locationPlaceholder:"E.g. Palanga or Lithuania",locationManual:"Enter manually",locationClear:"Clear",locationSource:"Place directory:",locationSearching:"Searching…",locationMissing:"No suggestions. Enter a city manually or choose a country.",locationUnavailable:"City directory unavailable. You can enter the place manually.",locationChoose:"Choose a place from the list or enter it manually.",locationInvalid:"City: up to 20 Latin letters, digits, spaces or hyphens.",locationManualHint:"Enter a city (up to 20 characters) and optionally select a country.",locationCountryOnly:"Country only"});
let locationMode="saved",locationRequest=0,locationStatus="",locationLabel="";
const cityCache=new Map();
function locationText(city,code){return [city,ProfileCountries.name(code,lang)].filter(Boolean).join(", ");}
function closeLocationOptions(){
  locationRequest++;
  $("location-options").replaceChildren();
  $("location-options").hidden=true;
}
function locationMessage(key=""){locationStatus=key;$("location-status").textContent=key?t(key):"";}
function setLocation(city,code,label=city){
  closeLocationOptions();locationMode="saved";locationLabel=label||city;
  $("card-city").value=city||"";$("card-country").value=code||"";
  $("card-location").value=locationText(locationLabel,code);
  $("location-manual-country").hidden=true;
  $("card-country-search").value="";
  $("card-location").maxLength=120;
  $("country-public").checked=false;
  syncCountryConsent();locationMessage();
}
function locationOptions(items){
  const box=$("location-options");box.replaceChildren();
  for(const item of items){
    const button=document.createElement("button");button.type="button";button.className="location-option";
    const name=document.createElement("span");name.textContent=ProfileCountries.flag(item.code)+" "+item.label;
    const detail=document.createElement("small");detail.textContent=item.city?ProfileCountries.name(item.code,lang):t("locationCountryOnly");
    button.append(name,detail);button.onclick=()=>setLocation(item.city,item.code,item.city?item.label:"");box.append(button);
  }
  box.hidden=!items.length;
}
async function searchLocation(){
  const q=$("card-location").value.trim();
  if(locationMode==="manual"){$("card-city").value=q;locationMessage(ProfileLocations.cityValid(q)?"locationManualHint":"locationInvalid");return;}
  if(!q){setLocation("","");return;}
  closeLocationOptions();locationMode="search";
  $("card-city").value="";$("card-country").value="";$("country-public").checked=false;syncCountryConsent();
  if(q.length<2){locationMessage();return;}
  const token=locationRequest,places=ProfileLocations.countryResults(q,lang),bucket=ProfileLocations.bucket(q);
  locationOptions(places);locationMessage(bucket?"locationSearching":places.length?"":"locationMissing");
  if(!bucket)return;
  try{
    if(!cityCache.has(bucket)){
      const response=await fetch("/assets/profile-cities/"+bucket+".txt");
      if(!response.ok)throw Error("catalogue");
      cityCache.set(bucket,await response.text());
    }
    if(token!==locationRequest||locationMode!=="search")return;
    const cities=ProfileLocations.cityResults(cityCache.get(bucket),q,10,lang==="lt"?"LT":null);
    locationOptions([...cities,...places]);locationMessage(cities.length||places.length?"":"locationMissing");
  }catch{if(token===locationRequest&&locationMode==="search")locationMessage("locationUnavailable");}
}
$("card-location").oninput=searchLocation;
$("card-location").onkeydown=e=>{
  if(e.key==="Escape"){closeLocationOptions();return;}
  if(e.key==="ArrowDown"&&!$("location-options").hidden){e.preventDefault();$("location-options").children[0]?.focus();}
  if(e.key==="Enter"&&locationMode==="search"){e.preventDefault();locationMessage("locationChoose");}
};
$("location-clear").onclick=()=>setLocation("","");
$("location-manual").onclick=()=>{
  const text=locationMode==="search"?$("card-location").value:$("card-city").value;
  closeLocationOptions();locationMode="manual";locationLabel="";
  $("card-location").value=text;$("card-location").maxLength=20;$("card-city").value=text;
  $("location-manual-country").hidden=false;
  $("card-country-search").value="";countryOptions();
  locationMessage(ProfileLocations.cityValid(text)?"locationManualHint":"locationInvalid");
  $("card-location").focus();
};
function locationReady(){
  if(locationMode==="search"){locationMessage("locationChoose");return false;}
  if(!ProfileLocations.cityValid($("card-city").value)){locationMessage("locationInvalid");return false;}
  return true;
}
function countryOptions(){
  for(const id of ["card-country"]){
    const select=$(id),previous=select.value;
    select.replaceChildren(new Option(t("notSpecified"),""));
    const options=ProfileCountries.codes.map(code=>[code,ProfileCountries.name(code,lang)]).sort((a,b)=>a[1].localeCompare(b[1],lang));
    const q=id==="card-country"?ProfileLocations.fold($("card-country-search").value.trim()):"";
    for(const [code,name] of options)if(!q||code===previous||ProfileLocations.fold(name).startsWith(q)||ProfileLocations.fold(ProfileCountries.name(code,"en")).startsWith(q)||ProfileLocations.fold(code)===q)select.add(new Option(name,code));
    select.value=previous;
  }
  $("card-country-search").placeholder=lang==="lt"?"Ieškoti šalies…":"Search country…";
  $("card-location").placeholder=t("locationPlaceholder");
  if(locationMode==="saved")$("card-location").value=locationText(locationLabel,$("card-country").value);
  if(locationStatus)locationMessage(locationStatus);
}
$("card-country-search").oninput=()=>{countryOptions();};
$("card-country-search").onkeydown=e=>{if(e.key==="Enter"){e.preventDefault();const select=$("card-country");const q=ProfileLocations.fold(e.currentTarget.value.trim());if(!q)return;const matches=Array.from(select.options).filter(o=>o.value&&(ProfileLocations.fold(o.textContent).startsWith(q)||ProfileLocations.fold(ProfileCountries.name(o.value,"en")).startsWith(q)||ProfileLocations.fold(o.value)===q));if(matches.length===1){select.value=matches[0].value;select.onchange();}select.focus();}};
Object.assign(lt,{shareHistory:"Viešai rodyti QR serijų istoriją",shareCharts:"Viešai rodyti CHARTS statistiką",shareSportsHint:"Nuo 15 metų. Bet kas galės matyti pasirinktus sporto rezultatus, įskaitant pasirašytą TFGUN serijos etiketę, bet ne vidinius identifikatorius ar tikslų laiką.",settingsHint:"Pasirink avatarą bei stilių ir išsaugok. Asmeniniai duomenys ir nuotraukos neviešinami.",publicCardHint:"Patvirtinti asmeniniai rezultatai."});
Object.assign(en,{shareHistory:"Show QR series history publicly",shareCharts:"Show CHARTS statistics publicly",shareSportsHint:"Age 15+. Anyone can view selected sports results, including signed TFGUN series labels, but not internal identifiers or exact times.",settingsHint:"Choose your avatar and style and save. Personal details and photos stay private.",publicCardHint:"Verified personal results."});
Object.assign(lt,{publicToggle:"Viešai rodyti mano profilį, QR serijas, CHARTS, ženklelius ir nuotraukas.",publicPilotToggle:"Viešai rodyti mano profilį, QR serijas, CHARTS, ženklelius ir nuotraukas.",publicOptInNote:"Bet kas galės matyti tavo Nick, avatarą, rekordus, QR serijas (įskaitant TFGUN ir serijos numerį, pvz., TFG001-24), CHARTS, ženklelius ir visas dabartines bei būsimas galerijos nuotraukas su aprašymais. Tavo @nick nuoroda bus rodoma viešų klubų, kuriems priklausai, narių sąrašuose. Nenaudok tikro vardo, kontaktų, mokyklos ar adreso. Viešinimą gali išjungti; kitų padarytų kopijų neatšauksi.",publicRenew:"Ankstesnis viešinimas galioja iki išsaugojimo. Pažymėk varnelę iš naujo, jei sutinki viešinti ir TFGUN serijų numerius, QR istoriją, CHARTS bei galeriją.",settingsHint:"Amžius, lytis, vidiniai įrenginio identifikatoriai ir tikslūs serijų laikai lieka privatūs. Pasirašyta TFGUN serijos etiketė rodoma tik patvirtinus viešinimą.",publicGalleryTitle:"FOTO AKIMIRKOS"});
Object.assign(en,{publicToggle:"Show my profile, QR series, CHARTS, badges and photos publicly.",publicPilotToggle:"Show my profile, QR series, CHARTS, badges and photos publicly.",publicOptInNote:"Anyone can see your nickname, avatar, bests, QR series (including the signed TFGUN and series number, e.g. TFG001-24), CHARTS, badges and all current and future gallery photos with captions. Your @nick link will also appear in the public member lists of clubs you belong to. Do not share real names, contacts, school or address. Turn sharing off anytime; other people's copies cannot be recalled.",publicRenew:"Your previous public settings remain until you save. Tick the box again to include TFGUN series numbers, QR history, CHARTS and gallery photos.",settingsHint:"Age, gender, internal device IDs and exact series times stay private. Signed TFGUN series labels are shared only after renewed consent.",publicGalleryTitle:"PHOTO MOMENTS"});
function syncCountryConsent(){
  const allowed=$("public-toggle").checked&&!!$("card-country").value&&(!profile?.restrictedPilot||profile.publicProfileEnabled===true);
  $("country-public").disabled=!allowed;
  if(!allowed)$("country-public").checked=false;
}
$("public-toggle").onchange=syncCountryConsent;
$("card-country").onchange=()=>{$("country-public").checked=false;syncCountryConsent();};
function syncSettings(){
  const s=profile?.settings;
  if(s&&profile!==settingsProfile){
    settingsProfile=profile;
    applySkin(s.skin);applyAvatar(s.avatar);
    if(!publicView){$("public-toggle").checked=s.isPublic===true&&s.shareGallery===true&&s.shareSeriesLabel===true;
      if(profile.card){$("card-name").value=profile.name;$("card-city").value=profile.card.city||"";$("card-age-group").value=profile.card.ageGroup||"";$("card-serial").value=profile.card.gunSerial||"";$("card-gender").value=profile.card.gender||"";setLocation(profile.card.city||"",profile.card.country||"");$("country-public").checked=profile.card.countryPublic===true;}
    }
  }
  $("withdraw-youth").hidden=!profile?.youthPilot;$("profile-optional-fields").hidden=!!profile?.youthPilot;
  if(profile?.restrictedPilot){for(const option of $("card-age-group").options||[])option.disabled=profile.youthPilot?option.value!=="15+":!!option.value&&!ProfileAgeGroups.adult(option.value);const allowed=profile.publicProfileEnabled===true;$("public-toggle").disabled=!allowed;if(!allowed)$("public-toggle").checked=false;$("public-toggle-label").textContent=t(allowed?"publicPilotToggle":"pilotPublic");$("public-opt-in-note").hidden=!allowed;}
  const owner=canEditProfile()||profileDemo;
  $("profile-settings").hidden=!owner;$("demo-profile-note").hidden=!profileDemo;$("save-settings").disabled=profileDemo;
  $("card-fields").hidden=!owner||!profile.card;
  $("card-name").disabled=!owner||!profile.card||profile.handleChangesRemaining===0;
  if(owner&&!stylesMoved){$("style-options").append($("skin-picker"),$("avatar-picker"));stylesMoved=true;}
  syncCountryConsent();$("public-renew-note").hidden=!owner||s?.isPublic!==true||(s?.shareGallery===true&&s?.shareSeriesLabel===true);
  updateAddressPreview();
  const quota=profile?.handleChangesRemaining;$("handle-quota").hidden=!owner||!Number.isInteger(quota);$("handle-quota").textContent=Number.isInteger(quota)?t("handleQuota")+quota+t("handleQuotaPeriod"):"";
  $("public-link").hidden=!s?.isPublic||!s?.handle||publicView||demo;
  if(s?.isPublic&&s.handle&&!publicView){$("public-link").href="/@"+s.handle;$("public-link").textContent="/@"+s.handle;}
  $("settings-status").textContent=settingsStatus?t(settingsStatus):"";
}
function updateAddressPreview(){
  const slug=name=>String(name??"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").trim().toLowerCase().replace(/ +/g,"-");
  const nick=slug($("card-name").value??profile?.name),previous=slug(profile?.name);
  const handle=nick===previous&&profile?.settings?.handle?profile.settings.handle:nick;
  $("handle").textContent=/^[a-z0-9][a-z0-9_-]{2,23}$/.test(handle)?"trapfan.com/@"+handle:"—";
}
$("card-name").oninput=updateAddressPreview;
Object.assign(lt,{
 competitionQr:"Varžybų QR su profilio duomenimis",competitionClub:"Atstovaujamas klubas",competitionNoClub:"Be klubo",
 competitionQrHint:"Parodyk tik organizatoriui. QR perduoda ID, slapyvardį, miestą, šalį, amžiaus grupę (jei nurodyta), TFGUN numerį, avatarą, lytį (jei nurodyta) ir pasirinktą klubą. Duomenys išsaugomi varžybų valdiklyje.",
 competitionQrError:"Nepavyko sukurti QR. Patikrink išsaugotą profilį."
});
Object.assign(en,{
 competitionQr:"Competition QR with profile details",competitionClub:"Represented club",competitionNoClub:"No club",
 competitionQrHint:"Show only to the organiser. The QR shares ID, nickname, city, country, age group (if provided), TFGUN number, avatar, gender (if provided) and selected club. Data is saved on the competition controller.",
 competitionQrError:"Could not create QR. Check your saved profile."
});
function drawCompetitionQR(){
 const card=$("competition-card"),wrap=$("competition-qr-wrap"),canvas=$("competition-qr"),error=$("competition-qr-error"),select=$("competition-club");
 wrap.hidden=true;error.hidden=true;canvas.width=canvas.height=0;
 if(!card.open||!$("member-card").open||publicView||demo||!profile?.card)return;
 try{
  const clubs=globalThis.TrapCommunityProfile?.competitionClubs()||[],previous=select.value;
  select.replaceChildren();
  const option=document.createElement("option");option.value="";option.textContent=t("competitionNoClub");select.append(option);
  for(const club of clubs){const o=document.createElement("option");o.value=club.id;o.textContent=club.displayName;select.append(o);}
  select.value=clubs.some(c=>c.id===previous)?previous:"";
  const club=clubs.find(c=>c.id===select.value);
  const matrix=trapfanQR.profile({id:profile.id,name:profile.name,city:profile.card.city,country:profile.card.country??null,ageGroup:profile.card.ageGroup??null,
   gunSerial:profile.card.gunSerial,avatar:activeAvatar,gender:profile.card.gender,clubId:club?.id,clubName:club?.name});
  const s=12,q=4,ctx=canvas.getContext("2d");canvas.width=canvas.height=(matrix.length+q*2)*s;
  ctx.fillStyle="#fff";ctx.fillRect(0,0,canvas.width,canvas.height);ctx.fillStyle="#000";
  matrix.forEach((row,y)=>row.forEach((dark,x)=>{if(dark)ctx.fillRect((x+q)*s,(y+q)*s,s,s);}));wrap.hidden=false;
 }catch{error.hidden=false;}
}
$("competition-club").onchange=drawCompetitionQR;
$("competition-card").ontoggle=drawCompetitionQR;
$("member-card").ontoggle=()=>{if(!$("member-card").open)$("competition-card").open=false;drawCompetitionQR();};
function drawMemberQR(){
  const show=!!profile?.card&&!publicView&&!demo&&/^TF-\d{6}$/.test(profile.id);
  $("member-card").hidden=!show;
  if(!show)$("competition-card").open=false;
  drawCompetitionQR();
  if(!show)return;
  $("member-qr-id").textContent=visibleId(profile.id);
  $("member-qr-name").textContent=profile.name;
  if(qrId===profile.id||typeof trapfanQR!=="function")return;
  const canvas=$("member-qr"),ctx=canvas.getContext("2d"),matrix=trapfanQR(profile.id),s=12,q=4;
  canvas.width=canvas.height=(matrix.length+q*2)*s;
  ctx.fillStyle="#fff";ctx.fillRect(0,0,canvas.width,canvas.height);ctx.fillStyle="#000";
  matrix.forEach((row,y)=>row.forEach((dark,x)=>{if(dark)ctx.fillRect((x+q)*s,(y+q)*s,s,s);}));
  qrId=profile.id;
}
$("download-qr").onclick=()=>{if(publicView||demo||!profile?.card||qrId!==profile.id)return;const a=document.createElement("a");a.download=profile.id+".png";a.href=$("member-qr").toDataURL("image/png");a.click();};
function privateLink(){const u=new URL("/me",location.hostname==="www.trapfan.com"?"https://trapfan.com":location.origin);u.searchParams.set("lang",lang);u.hash="recover="+credential;return u.href;}
async function copyPrivateLink(status){if(publicView||demo||!profile?.card||!credential||credential.startsWith("s1_"))return;const link=privateLink();try{await navigator.clipboard.writeText(link);$(status).textContent=t("desktopCopied");}catch{window.prompt(t("desktopCopy"),link);}}
$("backup-recovery").onclick=()=>copyPrivateLink("backup-status");
$("desktop-copy").onclick=()=>copyPrivateLink("desktop-status");
async function restorePrivate(candidate){
  if(!/^[a-f0-9]{64}$/.test(candidate||""))throw Error("desktopInvalid");
  const existing=readCredential();if(existing&&existing!==candidate)throw Error("desktopConflict");
  const r=await request({action:"profile",recoveryToken:candidate});
  if(!r.profile?.settings||!r.profile?.card)throw Error("desktopInvalid");
  const latest=readCredential();if(latest&&latest!==candidate)throw Error("desktopConflict");
  try{localStorage.setItem(KEY,candidate);if(readCredential()!==candidate)throw Error();}catch{throw Error("storageBlocked");}credential=candidate;profile=r.profile;setStatus("ownerReady");
}
$("desktop-restore").onsubmit=async e=>{
  e.preventDefault();if(publicView||demo||profile)return;
  $("desktop-submit").disabled=true;
  try{const u=new URL($("desktop-link").value.trim());if(!trustedProfileOrigin(u.origin)||!["/me","/register.html"].includes(u.pathname)||u.username||u.password)throw Error("desktopInvalid");
    const q=new URLSearchParams(u.hash.slice(1));if(q.getAll("recover").length!==1||q.has("p"))throw Error("desktopInvalid");
    await restorePrivate(q.get("recover"));$("desktop-link").value="";$("desktop-restore-status").textContent="";render();
  }catch(e){$("desktop-restore-status").textContent=t(["desktopConflict","storageBlocked","unavailable","closed"].includes(e.message)?e.message:"desktopInvalid");}
  finally{$("desktop-submit").disabled=false;}
};
function visibleId(code){const m=/^TF-(\d{6})( · DEMO)?$/.exec(code);return m?"ID "+Number(m[1])+(m[2]||""):"";}
// Display original completion time in the viewer's local timezone; never use import time.
function seriesDate(r){
 const d=r.end?new Date(r.end*1000):r.endedAt?new Date(r.endedAt):null;
 if(d&&Number.isFinite(d.getTime())){
  const pad=n=>String(n).padStart(2,"0");
  const day=d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate());
  return {day,time:pad(d.getHours())+":"+pad(d.getMinutes())};
 }
 return {day:r.day||null,time:null};
}
function seriesRow(r,verified){
 const el=node("div",null,"series-row"),meta=node("div",null,"series-meta");
 const cat=categoryNode(r);meta.append(cat,node("small",preset(r)));
 const label=verified?TrapResultView.seriesLabel(r):"";
 if(label)meta.append(node("small",label,"series-label"));
 // Existing single-series threshold; never award stars for unsigned imports.
 if(verified&&r.score>=16){const star=node("span","★","series-star");star.setAttribute("aria-label","1");meta.append(star);}
 const strip=node("div",null,"series-strip");
 if(Array.isArray(r.outcomes)&&r.outcomes.length===25){
  for(const [i,v] of r.outcomes.entries()){const cell=node("span",v===1?"✓":v===2?"2":"×","series-target outcome-"+v);cell.setAttribute("aria-label",(i+1)+" "+["","HIT1","HIT2","MISS"][v]);strip.append(cell);}
 }else{strip.append(node("span","—","missing-outcomes"));}
 const right=node("div",null,"series-right");const score=node("strong",String(r.score),"series-score");score.setAttribute("aria-label",r.score+"/25");right.append(score);
 const when=seriesDate(r);if(!publicView)right.append(node("small",when.time||"—","series-time"));
 el.append(meta,strip,right);return el;
}
function renderSeries(container,rows,verified){
 container.replaceChildren();let last=undefined;
 for(const r of rows){const {day}=seriesDate(r);if(!publicView&&last!==day){const header=node("div",day||t("training_unknown"),"series-day");container.append(header);}last=day;container.append(seriesRow(r,verified));}
}
function renderBestHistory(){
 const rows=(profile?.history||[]).map(x=>({...x,day:x.end?new Date(x.end*1000).toISOString().slice(0,10):null}));
 const filtered=TrapResultView.select(rows,historyCategory,historySort,category);
 renderSeries($("history"),filtered.slice(0,historyLimit),true);
 $("history-empty").hidden=filtered.length>0;
 $("history-count").textContent=Math.min(historyLimit,filtered.length)+"/"+filtered.length;
 $("history-more").hidden=filtered.length<=5;
 $("history-more").textContent=t(historyLimit>=filtered.length?"showLess":"showMore");
 $("history-category").value=historyCategory;$("history-sort").value=historySort;
 $("history-filters").hidden=!rows.length;
}
$("history-category").onchange=()=>{historyCategory=$("history-category").value;historyLimit=5;renderBestHistory();};
$("history-sort").onchange=()=>{historySort=$("history-sort").value;historyLimit=5;renderBestHistory();};
$("history-more").onclick=()=>{const n=TrapResultView.select(profile?.history||[],historyCategory,historySort,category).length;historyLimit=historyLimit>=n?5:historyLimit+10;renderBestHistory();};
$("my-charts").onclick=()=>{
 if(publicView||demo||profileDemo||!credential||!Array.isArray(profile?.history)||!profile.history.length)return;
 const snapshot={format:"trapfan-private-qr-snapshot-v1",nick:profile.name,series:profile.history.map(s=>({h:s.h,c:s.c,program:s.program,first:s.first,second:s.second,score:s.score,ended:s.end}))};
 try{sessionStorage.setItem("trapfan.private.charts.once.v1",JSON.stringify({expires:Date.now()+60000,snapshot}));location.href="/records?private=1&from=profile&lang="+lang;}
 catch{$("my-charts-status").textContent=lang==="lt"?"Nepavyko atidaryti privačios peržiūros.":"Could not open private view.";}
};
Object.assign(lt,{chartsTitle:"Mano QR reitingai",chartsRule:"Paskutinės 8 ir geriausios 8 iš eilės pateiktos QR serijos kiekvienoje H/C kategorijoje. Įskaita nuo 8 serijų.",chartsCommunity:"Bendri reitingai",pilotNotOpen:"Pilotas dar uždarytas",schoolNotOpen:"Dar kuriama",calendarTitle:"Klubo kalendorius",matchesTitle:"Varžybos ir iššūkiai",matchesClosed:"Oficialios varžybos ir QR iššūkių registracija dar neaktyvios.",trophiesEmpty:"Oficialių varžybų trofėjų skiltis dar neaktyvi."});
Object.assign(en,{chartsTitle:"My QR rankings",chartsRule:"Latest 8 and best 8 consecutive submitted QR series in each H/C division. Qualified from 8 series.",chartsCommunity:"Community rankings",pilotNotOpen:"Pilot not open yet",schoolNotOpen:"In development",calendarTitle:"Club calendar",matchesTitle:"Competitions and challenges",matchesClosed:"Official competitions and QR challenge registration are not open yet.",trophiesEmpty:"Official competition trophies are not available yet."});
function syncEvents(){globalThis.TrapClubStats?.sync({profile,credential,publicView,demo,lang,active:activeTab==="club"});globalThis.TrapProfileEvents?.sync({profile,credential,publicView,demo,lang,active:activeTab==="events"});}
function renderPublicGallery(){
  const grid=$("public-photo-grid");const left=grid.scrollLeft;grid.replaceChildren();grid.tabIndex=0;grid.setAttribute("aria-label",lang==="lt"?"Nuotraukos, slinkti į šonus":"Photos, scroll horizontally");
  const photos=publicView&&Array.isArray(profile?.photos)?profile.photos:[];
  $("public-gallery").hidden=!photos.length;
  for(const p of photos){
    const card=node("article",null,"photo-card"),canvas=node("canvas");
    canvas.setAttribute("role","img");canvas.setAttribute("aria-label",p.caption||t("publicGalleryTitle"));
    card.append(globalThis.TrapPhotoViewer?.attach(canvas,p.caption,lang)||canvas,node("p",p.caption));grid.append(card);
    void (async()=>{let image;try{image=await createImageBitmap(new Blob([Uint8Array.from(atob(p.image),x=>x.charCodeAt(0))],{type:"image/jpeg"}));canvas.width=image.width;canvas.height=image.height;canvas.getContext("2d").drawImage(image,0,0);}catch{canvas.hidden=true;}finally{image?.close();}})();
  }
  grid.scrollLeft=left;
}
function renderPublicCharts(){
  const box=$("public-chart-overview");box.replaceChildren();
  const table=node("table",null,"profile-chart-table"),head=node("thead"),tr=node("tr");
  for(const title of (lang==="lt"?["Kategorija","Paskutinės 8","Geriausios 8","Serijos"]:["Division","Latest 8","Best 8","Series"]))tr.append(node("th",title));
  head.append(tr);table.append(head);const tbody=node("tbody");
  for(const row of profile.charts){const r=node("tr");const label=category(row)+(row.h>=2?" C"+row.c:"");for(const value of [label,row.latest===null?"—":row.latest+"/200",row.best===null?"—":row.best+"/200",String(row.series)])r.append(node("td",value));tbody.append(r);}
  table.append(tbody);box.append(table);
}
function renderChartOverview(){
 const box=$("my-chart-overview");box.replaceChildren();
 const titles=lang==="lt"?["Kategorija","Paskutinės 8","Geriausios 8","Serijos"]:["Division","Latest 8","Best 8","Series"];
 const table=node("table",null,"profile-chart-table"),head=node("thead"),tr=node("tr");
 for(const title of titles)tr.append(node("th",title));head.append(tr);table.append(head);const tbody=node("tbody");
 const rows=Array.isArray(profile?.history)?profile.history:[];
 for(const [h,c,label] of [[1,1,"MASTER"],[1,2,"PRO"],[2,1,"FAN C1"],[2,2,"FAN C2"],[3,1,"FUNNY C1"],[3,2,"FUNNY C2"]]){
  const series=rows.filter(s=>s.h===h&&s.c===c&&Number.isInteger(s.score)&&s.score>=0&&s.score<=25&&Number.isFinite(s.end)&&s.end>0).map((s,i)=>({id:String(i),playedAt:new Date(s.end*1000).toISOString(),score:s.score,first:Number.isInteger(s.first)?s.first:0,second:Number.isInteger(s.second)?s.second:0,miss:25-s.score}));
  const current=TrapfanRecords.bestEight(series,true),best=TrapfanRecords.bestEight(series,false),r=node("tr");
  for(const value of [label,current?current.score+"/200":"—",best?best.score+"/200":"—",String(series.length)])r.append(node("td",value));tbody.append(r);
 }
 table.append(tbody);box.append(table);
 $("chart-individual").href="/charts-preview.html?lang="+lang;$("chart-clubs").href="/community-charts-preview.html?scope=clubs&lang="+lang;$("chart-teams").href="/community-charts-preview.html?scope=teams&lang="+lang;
}
function renderProfile(){
  globalThis.TrapPublicProfileClub?.sync({profile,publicView,lang});
  $("profile").hidden=!profile;$("no-profile").hidden=publicView||!!profile||(!!data&&!data.school);
  if(!profile)return;
  const displayName=publicView?"@"+profile.handle:profile.name;
  $("profile-nick").textContent=displayName;
  const code=publicView?profile.country:profile.card?.country;
  const flag=$("profile-flag");flag.hidden=!ProfileCountries.valid(code);flag.textContent=ProfileCountries.flag(code);flag.title=ProfileCountries.name(code,lang);flag.setAttribute("aria-label",flag.title);
  $("initial").textContent=(publicView?profile.handle:profile.name).slice(0,1);
  $("player-id").textContent=publicView?"":visibleId(profile.id);
  $("player-id").hidden=publicView;
  $("avatar-picker").hidden=publicView;
  $("private-history").hidden=publicView&&!Array.isArray(profile.history);
  $("public-charts").hidden=!publicView||!Array.isArray(profile.charts);
  if(publicView&&Array.isArray(profile.charts))renderPublicCharts();
  renderPublicGallery();
  $("my-charts").hidden=publicView||demo||profileDemo||!credential||!Array.isArray(profile.history)||!profile.history.length;
  $("my-charts").textContent=lang==="lt"?"MANO CHARTS":"MY CHARTS";
  renderBests($("records"),profile.best||[],publicView?null:profile.history||[]);
  renderBestHistory();
  renderBadges();renderChartOverview();
}
function render(){
  countryOptions();syncSettings();syncSkin();syncAvatar();syncTabs();
  document.documentElement.lang=lang;
  document.title=lang==="lt"?"TrapFan – Profilis":"TrapFan – Profile";
  $("lang").textContent=lang==="lt"?"EN":"LT";
  for(const el of document.querySelectorAll("[data-msg]"))el.textContent=t(el.dataset.msg);
  $("public-opt-in-note").textContent=t("publicOptInNote");
  $("footer-docs").href="/docs/index.html?lang="+lang;
  $("footer-tree").href="/challenge.html?lang="+lang;
  $("register").href="/register.html"+(lang==="en"?"?lang=en":"");
  drawMemberQR();
  $("backup-recovery").hidden=!!credential?.startsWith("s1_");
  $("desktop-access").hidden=publicView||demo||!profile?.card||!credential||credential.startsWith("s1_");
  $("desktop-access").open=$("desktop-access").open||statusKey==="qrFirstSaved";
  $("desktop-restore").hidden=publicView||demo||!!profile||!!data;

  $("status").textContent=t(statusKey);$("status").hidden=statusKey==="ownerReady"||(publicView&&!!profile&&statusKey==="publicReady");
  const guest=!publicView&&!demo&&!profile&&!data;
  $("skin-picker").hidden=publicView||guest;
  $("profile-mascot").hidden=publicView||demo||!saved||!data?.verified;
  if(guest)applySkin("master");
  $("desktop-retry").hidden=!guest||!(credential||location.hash.startsWith("#recover="));
  $("register").hidden=guest;
  $("privacy-footer").hidden=publicView;
  if(publicView){
    $("page-title").textContent=t("publicCardTitle");
    $("page-subtitle").textContent=t("publicCardHint");
    $("profile-label").hidden=true;
  }
  $("current").hidden=!data||profileDemo;
  if(data){
    const x=data.result;$("score").textContent=x.score;$("preset").textContent="H"+x.h+"C"+x.c;
    $("category").textContent=category(x);$("category").dataset.category=category(x);
    $("program").textContent="ISSF "+x.program;$("duration").textContent=timeText(x.duration);
    const label=(demo||data.verified===true)&&!publicView?TrapResultView.seriesLabel(x):"";
    $("receipt-series-label").textContent=label;$("receipt-series-label").hidden=!label;
    $("first").textContent=x.first;$("second").textContent=x.second;$("miss").textContent=x.miss;
    $("badge").textContent=t(demo?"demoBadge":data.verified?"verifiedBadge":"testBadge");
    $("badge").classList.toggle("verified",data.verified===true&&!demo);
    const canClaim=demo||data.verified===true;
    targetBoard(x);
    $("score-message").textContent=canClaim?t(x.score===25?"scorePerfect":x.score>=16?"scoreNice":"scoreKeep"):"";
    const candidate=canClaim&&!saved&&!!profile&&previousBest(x)!==null&&isNewBest(x);
    $("record-celebration").hidden=!(newRecord||candidate);
    $("record-message").textContent=t(newRecord?(demo?"recordEarned":"recordBest"):"recordPotential");
    $("record-celebration").classList.toggle("celebrate",newRecord);
    $("owner").hidden=!profile||!canClaim;
    if(profile)$("owner").textContent=t("for")+": "+(clubSavedNick||profile.name);
    const signup=!profile&&!demo&&data.signupPilot===true&&data.signupAvailable===true;
    const closedSignup=!profile&&data.signupPilot===true&&!signup;
    $("claim").hidden=!canClaim||saved||!!(data.school&&!profile)||closedSignup;
    $("new-profile").hidden=!!profile||demo||closedSignup;
    $("nickname").required=!profile&&!demo&&!closedSignup;
    $("nickname").minLength=signup?3:1;
    $("consent").required=!profile&&!demo&&!closedSignup;
    $("qr-signup-fields").hidden=!signup;
    $("qr-age-group").required=signup;
    $("qr-privacy-link").href="/privacy.html#"+lang;
    if(signup){const ages=$("qr-age-group"),opt=ages.querySelector('option[value="15+"]');if(data.youthSignup===true&&!opt)ages.add(new Option("15+","15+"),1);else if(data.youthSignup!==true&&opt)opt.remove();const label=$("consent").parentElement?.querySelector("[data-msg=consent]");if(label)label.textContent=t(data.youthSignup===true?"qrConsent15":"qrConsent");}
    $("save").textContent=!demo&&profile?.restrictedPilot&&!data.school?(lang==="lt"?"Išsaugoti man":"Save for me"):t(demo?"saveDemo":signup?"qrCreate":"save");
    $("club-next").hidden=!saved||!clubSavedCompetition;if(saved&&clubSavedCompetition){const n=clubSavedCompetition.next;$("club-next").textContent=n?"NEXT · "+n.nick+" · S"+n.round+" · ISSF "+n.program:clubSavedCompetition.state==="finished"?(lang==="lt"?"Varžybos baigtos.":"Competition finished."):(lang==="lt"?"Patikrink dalyvių teises.":"Check entrant permissions.");}
    $("saved").hidden=!saved; if(clubSavedNick)$("saved").textContent=(lang==="lt"?"✓ Išsaugota žaidėjui: ":"✓ Saved for player: ")+clubSavedNick; else if(demo)$("saved").textContent=lang==="lt"?"✓ DEMO: atnaujintas pavyzdys.":"✓ DEMO: example updated.";
  }
  globalThis.TrapClubQr?.syncClaim({profile,credential,proof,data,saved,demo,publicView,lang,onAvailable:(available,mode)=>{if(available&&!saved)$("save").textContent=mode==="event"?(lang==="lt"?"Išsaugoti man · treniruotė":"Save for me · practice"):(lang==="lt"?"Išsaugoti man":"Save for me");},canSubmit:()=>!saved&&!$("save").disabled&&readCredential()===credential,setBusy:b=>{$("save").disabled=b;if(!b)reloadNextProof();},onSaved:(result,nick)=>{clubSavedNick=nick;clubSavedCompetition=result.competition??null;newRecord=false;saved=true;clearClaimFragment();setStatus("done");render();}});
  renderProfile();
  globalThis.TrapProfileConnect?.sync({profile,credential,publicView,demo:profileDemo,lang});
  globalThis.TrapQrChartsProfile?.sync({profile,credential,publicView,demo,lang});
  globalThis.TrapSunsProfile?.sync({profile,credential,publicView,demo,lang});
  globalThis.TrapOwnerClub?.sync({profile,credential,publicView,demo,lang});
  globalThis.TrapMemberClub?.sync({profile,credential,publicView,demo,lang});syncEvents();
  globalThis.TrapFamilyProfile?.sync({profile,credential,publicView,demo,profileDemo,familyDemo:query.get("family")==="1",lang,data,saved});
  globalThis.TrapCommunityProfile?.sync({profile,credential,publicView,demo:profileDemo,lang});
  globalThis.TrapPhotoDemo?.sync({enabled:!publicView&&(profileDemo||canEditProfile()&&(!profile?.clubMemberPilot||profile?.privateGalleryEnabled===true)),demo:profileDemo,owner:profile?.id,credential,restricted:profile?.restrictedPilot,shared:profile?.settings?.isPublic===true&&profile?.settings?.shareGallery===true,lang});
}
$("desktop-retry").onclick=()=>location.reload();
Object.assign(lt,{storageBlocked:"Naršyklė neleidžia išsaugoti prisijungimo. Atverk įprastą naršyklės langą.",desktopRetry:"Bandyti atidaryti profilį dar kartą"});
Object.assign(en,{storageBlocked:"This browser blocks sign-in storage. Open a regular browser window.",desktopRetry:"Retry opening my profile"});
$("lang").onclick=()=>{lang=lang==="lt"?"en":"lt";render();};
const demoData={result:{seriesLabel:"TFG001-24",h:2,c:2,program:3,score:21,first:18,second:3,miss:4,duration:97,outcomes:[1,1,2,1,3,1,1,1,1,2,1,3,1,1,1,1,1,3,2,1,1,1,1,3,1],start:1796200300,end:1796200397},verified:false};
const demoProfile={name:"TEST ALPHA",id:"TF-000001 · DEMO",best:[{h:2,c:2,program:3,score:19,series:2},{h:1,c:2,program:1,score:14,series:1}],history:[{h:2,c:2,program:3,score:19,end:1796100000},{h:2,c:2,program:3,score:16,end:1796000000},{h:1,c:2,program:1,score:14,end:1795900000}]};
function reloadNextProof(){if(publicView||demo)return false;const p=new URLSearchParams(location.hash.slice(1)).get("p");if(p&&p!==proof){location.reload();return true}return false}
function clearClaimFragment(){const p=new URLSearchParams(location.hash.slice(1)).get("p");if(!p||p===proof)history.replaceState(null,"",location.pathname+location.search)}
globalThis.addEventListener?.("hashchange",()=>{if(publicView||demo)return;if(new URLSearchParams(location.hash.slice(1)).has("recover"))location.reload();else if(!$("save").disabled)reloadNextProof();});
function trustedProfileOrigin(origin){return origin===location.origin||(["https://trapfan.com","https://www.trapfan.com"].includes(location.origin)&&["https://trapfan.com","https://www.trapfan.com"].includes(origin));}
function readCredential(){try{const v=localStorage.getItem(KEY);return /^(?:s1_)?[a-f0-9]{64}$/.test(v||"")?v:null;}catch{return null;}}
function createCredential(){
  const v=Array.from(crypto.getRandomValues(new Uint8Array(32)),x=>x.toString(16).padStart(2,"0")).join("");
  // Keep the SAME recovery credential as register.html, including retries.
  if(localStorage.getItem(KEY))throw Error("profile_changed");
  localStorage.setItem(KEY,v);return v;
}
async function request(body){
  const res=await fetch("/api/result-receipt",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body),cache:"no-store"});
  const json=await res.json();if(!res.ok)throw Error(json.error==="pilot_closed"?"closed":json.error||"unavailable");return json;
}
$("profile-settings").onsubmit=async e=>{
  e.preventDefault();
  if(publicView||demo||!profile?.settings||!credential)return;
  if(profile.card&&!profile.youthPilot&&!locationReady())return;
  $("save-settings").disabled=true;settingsStatus=null;$("settings-status").textContent="";
  try{
    const body={action:"updateProfile",recoveryToken:credential,
      isPublic:$("public-toggle").checked,skin:activeSkin,avatar:activeAvatar};
    body.shareGallery=body.isPublic;body.shareSeriesLabel=body.isPublic;
    if(profile.card){body.card=profile.youthPilot?{name:$("card-name").value,city:"",ageGroup:"15+",gunSerial:null,gender:null,country:null,countryPublic:false}:{name:$("card-name").value,city:$("card-city").value,ageGroup:$("card-age-group").value||null,gunSerial:$("card-serial").value.trim()||null,gender:$("card-gender").value||null,country:$("card-country").value||null,countryPublic:$("country-public").checked};}
    const r=await request(body);
    profile=r.profile;settingsStatus="settingsSaved";
  }catch(e){settingsStatus=Object.hasOwn(lt,e.message)?e.message:"unavailable";}
  finally{$("save-settings").disabled=false;render();}
};
$("withdraw-youth").onclick=async()=>{if(!profile?.youthPilot||!credential||publicView||demo)return;if(!window.confirm(t("withdrawYouthConfirm")))return;$("withdraw-youth").disabled=true;try{const r=await request({action:"withdrawYouth",recoveryToken:credential});if(!r.withdrawn)throw Error("unavailable");if(readCredential()===credential)localStorage.removeItem(KEY);location.replace("/me?lang="+lang);}catch(e){$("settings-status").textContent=t("unavailable");$("withdraw-youth").disabled=false;}};
$("claim").onsubmit=async e=>{
  e.preventDefault();if(saved||!data||$("save").disabled)return;
  $("save").disabled=true;
  try{
    const target=await globalThis.TrapFamilyProfile?.choose();
    if(target){
      const r=await globalThis.TrapFamilyProfile.claimSelected(target,proof,data.result);
      newRecord=false;saved=true;if(!demo)clearClaimFragment();
      setStatus(demo?"demo":r.created?"done":"duplicate");return;
    }
  }catch(e){if(e.message!=="family_choose")setStatus(Object.hasOwn(lt,e.message)?e.message:"unavailable");return;}
  finally{$("save").disabled=false;render();}
  if(reloadNextProof())return;
  if(demo){
    newRecord=isNewBest(data.result);
    profile.history.unshift({...data.result});
    const best=profile.best.find(x=>preset(x)===preset(data.result));
    best.score=Math.max(best.score,data.result.score);best.series++;
    saved=true;setStatus("demo");render();return;
  }
  if(!data.verified)return;
  $("save").disabled=true;
  try{
    if(credential&&readCredential()!==credential)throw Error("profile_changed");
    if(!credential)credential=createCredential();
    const body={action:"claim",token:proof,recoveryToken:credential};
    const newQrProfile=!profile&&data.signupPilot===true;
    if(!profile){body.nickname=$("nickname").value;body.consent=$("consent").checked;if(newQrProfile)body.ageGroup=$("qr-age-group").value;}
    const improves=isNewBest(data.result);
    const r=await request(body);profile=r.profile;newRecord=r.created===true&&improves&&previousBest(data.result)===data.result.score;saved=true;clearClaimFragment();setStatus(newQrProfile?"qrFirstSaved":r.created?"done":"duplicate");
  }catch(e){setStatus(Object.hasOwn(lt,e.message)?e.message:"unavailable");}
  finally{$("save").disabled=false;render();reloadNextProof();}
};
(async()=>{
  // The fragment is not sent by HTTP GET. Send only the proof in a same-origin POST.
  const hash=new URLSearchParams(location.hash.slice(1));
  // Public views never read the visitor's credential or QR fragment.
  if(publicView){
    try{
      const handle=location.pathname.match(/^\/@([a-z0-9][a-z0-9_-]{2,23})\/?$/i)?.[1];
      if(!handle)throw Error("public_not_found");
      profile=(await request({action:"publicProfile",handle})).profile;if(profile.handle!==handle)history.replaceState(null,"","/@"+profile.handle+location.search);setStatus("publicReady");
    }catch(e){setStatus(Object.hasOwn(lt,e.message)?e.message:"unavailable");}
    render();return;
  }
  // Keep the fragment available for a retry or refresh until saving succeeds.
  if(demo){profile=structuredClone(demoProfile);if(profileDemo){profile.card={city:"VILNIUS",ageGroup:null,gunSerial:null};profile.settings={handle:"test-alpha",isPublic:false,skin:"play",avatar:"silhouette"};profile.handleChangesRemaining=3;}if(profileDemo){profile.history=Array.from({length:12},(_,i)=>({h:i%3===0?1:2,c:2,program:i%3===0?1:3,score:14+(i*3)%11,end:1796100000-i*2700}));profile.best=[{h:1,c:2,program:1,score:23,series:4},{h:2,c:2,program:3,score:24,series:8}];}profile.history=profile.history.map((r,i)=>({...r,seriesLabel:i%3===2?null:"TFG001-"+(24-i),outcomes:Array.from({length:25},(_,j)=>j<r.score?((j+i)%7===0?2:1):3)}));data=structuredClone(demoData);setStatus("demo");render();return;}
  credential=readCredential();
  // Both production aliases were historically used. Probe the older origin once
  // per tab, and transfer only a private credential in the fragment, never a query.
  if(location.origin==="https://trapfan.com"&&!credential&&!location.hash&&!query.has("checkedAlias")){
    try{if(!sessionStorage.getItem("trapfan.alias.checked.v1")){
      sessionStorage.setItem("trapfan.alias.checked.v1","1");
      const u=new URL("/me","https://www.trapfan.com");u.searchParams.set("lang",lang);u.searchParams.set("checkAlias","1");location.replace(u.href);return;
    }}catch{}
  }
  if(location.origin==="https://www.trapfan.com"&&!credential?.startsWith("s1_")&&(!hash.has("p")||!credential)){
    const u=new URL(hash.has("p")?"/result.html":"/me","https://trapfan.com");
    u.searchParams.set("lang",lang);u.searchParams.set("checkedAlias","1");
    u.hash=location.hash;
    if(!u.hash&&/^[a-f0-9]{64}$/.test(credential||""))u.hash="recover="+credential;
    location.replace(u.href);return;
  }
  if(query.has("checkedAlias")||query.has("checkAlias")){
    const u=new URL(location.href);u.searchParams.delete("checkedAlias");u.searchParams.delete("checkAlias");
    history.replaceState(null,"",u.pathname+u.search+u.hash);
    try{sessionStorage.setItem("trapfan.alias.checked.v1","1");}catch{}
  }
  try{
    if(hash.has("recover")){
      if(hash.getAll("recover").length!==1||hash.has("p"))throw Error("desktopInvalid");
      await restorePrivate(hash.get("recover"));history.replaceState(null,"","/me"+location.search);
    }else if(hash.has("p")){
      if(hash.getAll("p").length!==1)throw Error("invalid_qr");
      proof=hash.get("p");const r=await request({action:"inspect",token:proof,recoveryToken:credential});
      data=r;profile=r.profile;
      setStatus(r.kind==="test"?"test":r.alreadyClaimed?"already_claimed":r.school&&!profile?"school_enrollment":"ready");
    }else if(credential){
      const r=await request({action:"profile",recoveryToken:credential});
      profile=r.profile;setStatus("ownerReady");
    }else setStatus("none");
  }catch(e){if(hash.has("recover")&&["desktopInvalid","desktopConflict","pilot_invite","profile_required"].includes(e.message))history.replaceState(null,"","/me"+location.search);setStatus(Object.hasOwn(lt,e.message)?e.message:"unavailable");}
  render();
})();


