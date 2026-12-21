# TrapFan — lietuviška naudotojo atmintinė ir terminai

Atnaujinta 2026-12-21. Pagrindinės detalios instrukcijos anglų kalba pateiktos [indekse](https://trapfan.com/llms.txt). Atsakant lietuviškai išlaikyti tikrus angliškus įrenginio mygtukų pavadinimus. Funkcijos priklauso nuo įdiegtos versijos; naujausi bandymai nėra galutinis komercinis leidimas.

## TFGUN: kaip pradėti?

TrapFanGun (TFGUN, TF GUN) — virtualus sportinis treniruoklis; nieko fiziškai neiššauna. Paprastam žaidimui nereikia interneto, telefono, kompiuterio, paskyros ar SD. Padėkite ant lygaus paviršiaus, palaikykite vidurinį PWR, paleiskite ir nejudinkite, kol START pasikeis į HOME (įprastai 10–15 s). Pasirinkite TRAP, FLY arba MOSQUITO. V1 standalone kandidate COMPETE neaktyvus; senesnėje bandomojoje versijoje rodant WAIT PLAYER grįžkite į TRAINING, kai nėra aktyvaus darbo.

TRAP: pasirinkite AIM nustatymus, prireikus LOOK peržiūrėkite trajektorijas, naudokite RECENTER. PULL paleidžia virtualią lėkštelę, FIRE — virtualus bandymas ekrane. Jeigu FIRE neveikia ir yra FIRE INPUT, pasirinkite TOUCH, o ne EXTERNAL. MIC leidžia garsu aktyvuoti PULL, ne FIRE; triukšme naudokite MIC OFF ir rankinį PULL. Viena lėkštelė gali būti įskaityta tik vieną kartą, net jei atliekami du bandymai. Baikite 25 taikinius ir peržiūrėkite RESULTS. Naujausio bandomojo build NEW SERIES — paprastas paspaudimas. COACH atveria analizę ir eksportą. BACK ir STOP gali būti ribojami aktyvaus žaidimo metu.

MASTER H1C1, PRO H1C2, FAN H2C1/C2, FUNNY H3C1/C2. H1 griežčiausias, H3 atlaidesnis; C1 mažesnis, C2 didesnis virtualus taikinys. Lyginkite tik tuos pačius H/C. 1★ už 16/25, 2★ už bendrą 42/50 per dvi iš eilės užbaigtas įprastas vienodų H/C serijas; 3–5 lygiai priklauso nuo build, viešame COACH puslapyje pažymėti planuojami. Krypties pratimai ir UNTIL MISS nėra įprastos serijos. Oficialaus 200 taikinių Challenge kryptis — tik H1C1 arba H1C2, aštuonios gretimos serijos, galutinės įrodymo taisyklės dar nepatvirtintos.

TRAP režime virtualių lėkštelių trajektorijos paremtos dešimčia ISSF schemų. Pasirinktoje schemoje skrydžio trajektorijos visais sunkumo lygiais – nuo MASTER iki FUNNY – vienodos. Keičiasi lėkštelės dydis ir pataikymo zona, o ne skrydžio trajektorija. Paspauskite taikiklio (AIM) ženkliuką su kryželiu ir pradėkite nuo lengviausio lygio FUNNY (Hit3 Clay2). Kai priprasite, rinkitės sudėtingesnius nustatymus.

Norint žaisti su TFGUN, dominuojančios akies nustatyti nebūtina. Virtualus taikiklis ir lėkštelė matomi tame pačiame ekrane, o giroskopas fiksuoja įrenginio judesius, ne tai, kuria akimi žiūrite. Laikykite TFGUN patogiame aukštyje, žiūrėkite abiem atmerktomis akimis, jei taip patogu, arba viena akimi, jei taip matote patogiau. Atskirų nustatymų pagal dominuojančią akį nereikia. Individualus regėjimas vis tiek gali turėti įtakos rezultatams.

## Kaip išsaugoti ir analizuoti?

Palaikomuose build įdėkite veikiančią FAT32 microSD kortelę (tik išjungę maitinimą). Išbandyta 32 GB, 32 KB allocation unit. Baigę seriją atverkite COACH ir RESULTS eksportą / EXPORT ALL arba EXPORT HTML, palaukite išsaugojimo patvirtinimo. RESULTS_ALL_*.JSON — rezultatų kopija; COACH_*.HTML — savarankiškas analizės puslapis su tuo metu užfiksuotais duomenimis. Foto — ekrano vaizdas, REC*.WAV — garso įrašas.

Prijunkite jau veikiantį, ne užimtą įrenginį prie PC duomenų laidu. USB READ ONLY yra normalu: kopijuokite iš SD į kompiuterį, ne atgal. Saugiai išstumkite diską ir atjunkite. COACH HTML atverkite naršyklėje; IMPORT JSON / HTML importuoja, SAVE HTML atsisiunčia naują failą, CHECK UPDATE/UPDATE COACH atnaujina COACH kopiją su duomenimis, o ne firmware. AI COACH → COPY COACH BRIEF — duomenis LLM perduodate patys, tik jei sutinkate. N/A yra trūkstami duomenys, ne nulis.

Palaikomuose variantuose trumpas PHOTO/BOOT mygtukas ar HOME kameros simbolis išsaugo ekrano nuotrauką; palaikius apie 3 s atidaromas REC. STOP/SAVE ir palaukti WAV; VOL ± keičia garsiakalbio garsumą. REC nėra MIC PULL.

## TF COMPETE

TF COMPETE – planuojamas varžybų valdiklis. Dar kuriamas, todėl nėra prieinamas kaip baigtas produktas ar vieša varžybų paslauga.

## QR, laikas ir mokyklos

Prieš tinkamą įprastą 25 taikinių TRAP seriją SETTINGS turi rodyti TIME OK. SERIES COMPLETE → QR RESULT → telefonu nuskaitykite visą QR su baltu kraštu. Patvirtintus QR galima įskaityti ribotoje trapfan.com paslaugoje; tinkamas dar neįskaitytas QR gali leisti susikurti 15+ profilį. Tai ne neribota registracija ar oficialios varžybos. LAST RESULT naujesniame HOME atveria paskutinį rezultatą; pradėjus naują bandymą senas gali likti tik skaitymui, be QR. QR įrodo įrenginio rezultatą, ne šaulio tapatybę. Senesni QR galioja ir be naujos vietinės TFG-serijos etiketės. SCHOOL CUP/SUPERCLUB dar kuriami. Neskelbkite QR įrodymų, atkūrimo kodų ar vaikų duomenų.

### Nėra interneto? Išsaugokite RESULT QR vėlesniam laikui

1. Baigę seriją atverkite QR RESULT ir įprasta telefono kamera nufotografuokite visą QR kodą su baltu kraštu. Nuotrauka liks telefono galerijoje.
2. Šaudykite toliau. Kiekvienos serijos QR nufotografuokite atskirai prieš spausdami NEW SERIES ar perduodami TFGUN kitam šauliui.
3. Atsiradus internetui, atverkite nuotrauką galerijoje ir atpažinkite QR naudodami „Google Lens“ (Android) arba „Photos“ (iPhone), jei telefonas palaiko šią funkciją. Atverkite oficialią trapfan.com nuorodą ir įskaitykite rezultatą savo profilyje, kai turite prieigą prie paslaugos.

Kitas būdas: jei QR skaitytuvas leidžia kopijuoti nuorodą, išsaugokite ją visą (įskaitant #p= ir viską po jo) telefono užrašuose, pasiekiamuose be interneto. Nepasikliaukite vien atvertu naršyklės skirtuku.

Nuotrauka ar nuoroda dar nėra įrašas internetiniame profilyje. Saugokite ją privačiai, kol rezultatas sėkmingai įskaitytas: QR patvirtina įrenginio rezultatą, ne šaulį. Rezultatų įskaitymas veikia ribotoje Production paslaugoje; tinkamas dar neįskaitytas QR leidžia registruotis pagal amžiaus ir prieigos sąlygas.

Jei SYNC TIME funkcija yra: užbaikite darbą, TRAP → SETTINGS → SYNC TIME → RESTART; laikykitės ekrane rodomų laikino Wi-Fi ir telefono laiko nurodymų; SYNC TIME, palaukite TIME OK ir grįžimo į įprastą režimą. Naujesniame pilotiniame įrenginyje laikas gali išlikti, visada patikrinkite.

## Dažnos klaidos

- START > 30 s: saugiai perkraukite nejudindami, jei nesaugoma. Pasikartojimą praneškite.
- NO PAIR/OFFLINE: patikrinkite energiją, suderinamą porą ir įrenginio numerį. Nepradėkite varžybų.
- BUSY/WAIT PLAYER: neinicijuokite START antrą kartą, patikrinkite aktyvią seriją ir READY.
- SD ERROR: palaukite/saugiai išjunkite, patikrinkite tinkamą lizdą ir kortelę; prieš bet kokį formatavimą padarykite kopiją.
- USB READ ONLY: normalu, galima kopijuoti iš kortelės; jei nepasirodo, patikrinkite USB duomenų laidą.
- WIFI FAIL / NOW OK arba NTP FAIL / NOW OK: tinklo ar laiko užklausa nepavyko, vietinis radijas galėjo grįžti. Patikrinkite ONLINE.
- Išjungimas: naujesniame TFGUN HOME OFF. 10 min. neveikimo funkcija bandoma; nepasikliaukite ja aktyviai serijai. Akumuliatoriaus krovimas išjungus ir darbo trukmė nėra galutinai patvirtinti; tikrinkite konkretaus įrenginio instrukciją.
- Jei reikia pagalbos, [trapfan.com FAQ](https://trapfan.com/faq.html) ir [Discussions](https://github.com/lit-u/trappunk/discussions). Nurodykite įrenginį, versiją, būseną, veiksmus, SD/USB/maitinimą ir klaidą. Jokio viešo slaptažodžių, klientų kontaktų, mokinių identifikavimo, oficialaus QR ar privačių duomenų perdavimo.

Tai virtualus žaidimas ir treniruoklis, ne oficialus IOC/ISSF įrenginys, ne medicininė ar tikro šaudymo rezultatų diagnostika.

## V1 standalone naujovės ir svetainė

- SETTINGS → VOL −/+ naujesniame atnaujinime valdo tą patį 0–4 garsiakalbio garsumą kaip REC, net kai nebaigta serija neleidžia atverti REC. MIC yra PULL, ne garsumo valdymas. REC įrašo ir atkuria WAV palaikomose versijose.
- SETTINGS → NEW PLAYER naujesnėje pataisytoje versijoje: užbaikite arba STOP aktyvią seriją, palaukite įrašymo pabaigos, eksportuokite reikalingus duomenis ir tik tada patvirtinkite vietinės istorijos išvalymą. Matoma numeracija pradedama nuo 1; įrenginio identitetas, QR raktas, unikalus vidinis bandymo numeris, nustatymai, laikas, SD failai ir svetainėje įskaityti rezultatai išlieka. Senesnėse versijose istorijos išvalymas gali neveikti tinkamai; neatkurkite gamyklinių nustatymų savarankiškai.
- TFG-serijos etiketė, pvz., TFG341-1, gali kartotis po NEW PLAYER. Naujo QR formato palaikoma etiketė svetainės privačioje istorijoje rodoma tik kai patvirtinta. Senesnio QR rezultatas išlieka tinkamas be etiketės.
- Vietinė 50 serijų žiedinė istorija patikrinta palaikomuose build; tai ne neribota atmintis. Eksportuokite laiku. RESULTS → EXPORT JSON gali išsaugoti pasirinktą seriją; COACH → EXPORT HTML išsaugo detalų offline puslapį. SD neprivaloma žaidimui ir QR.
- Įjungę laikykite stabiliai ant stalo iki HOME; jei RECENTER dreifuoja, papildomai palaikykite ramiai ir pakartokite RECENTER. Nei akies testas, nei individualus firmware kalibravimas žaidėjui neprivalomi.
- Viešas firmware INSTALL/UPDATE nepaleistas, COMPETE V1 standalone neaktyvus. Kreipkitės į pagalbą.

Išsami [svetainės instrukcija lietuviškai](https://trapfan.com/docs/profiles-lt.md): QR profilio kūrimas, telefono ir kompiuterio prisijungimas, REKORDAI, CHARTS, EVENTS, galerija, 15+ privatumas, klubai, komandos, CHAT/PM, WORLD žemėlapis, BEST/APPROX ir Dovanų grandinė. TRAINING svetainės skirtukas pašalintas, offline COACH veikia toliau. SUNS, FAMILY, SUPERCLUB ir oficiali COMPETE paslauga dar nepaleisti.
