# TrapFan — lietuviška naudotojo atmintinė ir terminai

QR patarimas atnaujintas 2026-12-06. Pagrindinės detalios instrukcijos anglų kalba pateiktos [indekse](https://trapfan.com/llms.txt). Atsakant lietuviškai išlaikyti tikrus angliškus įrenginio mygtukų pavadinimus. Funkcijos priklauso nuo įdiegtos versijos; naujausi bandymai nėra galutinis komercinis leidimas.

## TFGUN: kaip pradėti?

TrapFanGun (TFGUN, TF GUN) — virtualus sportinis treniruoklis; nieko fiziškai neiššauna. Paprastam žaidimui nereikia interneto, telefono, kompiuterio, paskyros ar SD. Padėkite ant lygaus paviršiaus, palaikykite vidurinį PWR, paleiskite ir nejudinkite, kol START pasikeis į HOME (įprastai 10–15 s). Pasirinkite TRAP, FLY arba MOSQUITO. Jeigu rodoma WAIT PLAYER, įrenginys yra COMPETE režime; treniruotei grįžkite į TRAINING, kai nėra aktyvaus darbo.

TRAP: pasirinkite AIM nustatymus, prireikus LOOK peržiūrėkite trajektorijas, naudokite RECENTER. PULL paleidžia virtualią lėkštelę, FIRE — virtualus bandymas ekrane. Jeigu FIRE neveikia ir yra FIRE INPUT, pasirinkite TOUCH, o ne EXTERNAL. MIC leidžia garsu aktyvuoti PULL, ne FIRE; triukšme naudokite MIC OFF ir rankinį PULL. Viena lėkštelė gali būti įskaityta tik vieną kartą, net jei atliekami du bandymai. Baikite 25 taikinius ir peržiūrėkite RESULTS. Naujausio bandomojo build NEW SERIES — paprastas paspaudimas. COACH atveria analizę ir eksportą. BACK ir STOP gali būti ribojami aktyvaus žaidimo metu.

MASTER H1C1, PRO H1C2, FAN H2C1/C2, FUNNY H3C1/C2. H1 griežčiausias, H3 atlaidesnis; C1 mažesnis, C2 didesnis virtualus taikinys. Lyginkite tik tuos pačius H/C. 1★ už 16/25, 2★ už bendrą 42/50 per dvi iš eilės užbaigtas įprastas vienodų H/C serijas; 3–5 lygiai priklauso nuo build, viešame COACH puslapyje pažymėti planuojami. Krypties pratimai ir UNTIL MISS nėra įprastos serijos. Oficialaus 200 taikinių Challenge kryptis — tik H1C1 arba H1C2, aštuonios gretimos serijos, galutinės įrodymo taisyklės dar nepatvirtintos.

TRAP režime virtualių lėkštelių trajektorijos paremtos dešimčia ISSF schemų. Pasirinktoje schemoje skrydžio trajektorijos visais sunkumo lygiais – nuo MASTER iki FUNNY – vienodos. Keičiasi lėkštelės dydis ir pataikymo zona, o ne skrydžio trajektorija. Paspauskite taikiklio (AIM) ženkliuką su kryželiu ir pradėkite nuo lengviausio lygio FUNNY (Hit3 Clay2). Kai priprasite, rinkitės sudėtingesnius nustatymus.

Norint žaisti su TFGUN, dominuojančios akies nustatyti nebūtina. Virtualus taikiklis ir lėkštelė matomi tame pačiame ekrane, o giroskopas fiksuoja įrenginio judesius, ne tai, kuria akimi žiūrite. Laikykite TFGUN patogiame aukštyje, žiūrėkite abiem atmerktomis akimis, jei taip patogu, arba viena akimi, jei taip matote patogiau. Atskirų nustatymų pagal dominuojančią akį nereikia. Individualus regėjimas vis tiek gali turėti įtakos rezultatams.

## Kaip išsaugoti ir analizuoti?

Palaikomuose build įdėkite veikiančią FAT32 microSD kortelę (tik išjungę maitinimą). Išbandyta 32 GB, 32 KB allocation unit. Baigę seriją atverkite COACH ir RESULTS eksportą / EXPORT ALL arba EXPORT HTML, palaukite išsaugojimo patvirtinimo. RESULTS_ALL_*.JSON — rezultatų kopija; COACH_*.HTML — savarankiškas analizės puslapis su tuo metu užfiksuotais duomenimis. Foto — ekrano vaizdas, REC*.WAV — garso įrašas.

Prijunkite jau veikiantį, ne užimtą įrenginį prie PC duomenų laidu. USB READ ONLY yra normalu: kopijuokite iš SD į kompiuterį, ne atgal. Saugiai išstumkite diską ir atjunkite. COACH HTML atverkite naršyklėje; IMPORT JSON / HTML importuoja, SAVE HTML atsisiunčia naują failą, CHECK UPDATE/UPDATE COACH atnaujina COACH kopiją su duomenimis, o ne firmware. AI COACH → COPY COACH BRIEF — duomenis LLM perduodate patys, tik jei sutinkate. N/A yra trūkstami duomenys, ne nulis.

Palaikomuose variantuose trumpas PHOTO/BOOT mygtukas ar HOME kameros simbolis išsaugo ekrano nuotrauką; palaikius apie 3 s atidaromas REC. STOP/SAVE ir palaukti WAV; VOL ± keičia garsiakalbio garsumą. REC nėra MIC PULL.

## Kaip surengti vietines TF COMPETE varžybas?

TFCOMPETE — atskiras organizatoriaus valdiklis; jam reikalinga veikianti SD, o TF GUN turi būti iš anksto suderinamas ir susietas. Vietinis vienos poros pilotas išbandytas nuo registracijos iki užbaigto renginio. Nenaudokite nepatikrintų funkcijų dideliam turnyrui.

1. TF COMPETE: PLAYERS → SCAN QR → QR OK → ADD, patikrinkite kortelę, NAME/NICK, OWN TF GUN, SAVE. ID — dalyvis; NO. — renginio eilės numeris; TFG003 — įrenginys. Nuotrauka neprivaloma ir tik su sutikimu.
2. TF GUN → ADD TFG → įveskite tikrą įrenginio numerį → SAVE. Inventoriaus papildymas nėra radijo poravimas.
3. EVENT → GROUP SIZE 1, SERIES 1 pradinei patikrai → SAVE; SETTINGS → HIT, CLAY, SKY, ISSF ir 25 target → SAVE.
4. EVENT → GROUPS → DRAW → patikrinkite priskyrimą → SAVE.
5. TF GUN HOME → COMPETE. Valdiklyje COMPETE → PREPARE. TF GUN patikrina vardą/Nick, grupę ir seriją; prieš READY naujesnėje versijoje galima AIM/LOOK.
6. Dalyvis spaudžia READY; valdiklyje patvirtintas READY. Naujesniame suderinamame pilote organizatorius spaudžia START SERIES. Dalyvis atlieka 25 virtualių taikinių seriją. Sename READY-only variante toliau neinama.
7. Patikrinkite RX25/25, SCORE CONFIRMED, SAVED TO SD ir rezultatų sutapimą; judėkite į kitą grupę/seriją. EVENT COMPLETE → RESULTS; NEW EVENT tik baigus ankstesnį renginį. PREV/NEXT gali būti neaktyvūs, jei nėra kitų puslapių.
8. Vietiniai rezultatai išlieka valdiklio SD. WIFI OK / NOW OK nėra publikavimo įrodymas. SYNC RESULTS ir SYNC + PHOTOS bei viešos rezultatų lentelės dar ne gamybinė paslauga.

## QR, laikas ir mokyklos

Naujausiame TFGUN QR pilote: prieš įprastą 25 taikinių seriją SETTINGS turi rodyti TIME OK. SERIES COMPLETE → QR RESULT → telefone nuskaitykite visu QR su baltu kraštu. Vienos serijos QR optinis ir testinės svetainės priėmimo bandymai pavyko; trapfan.com įskaitymas šiuo metu skirtas tik uždaram savininko pilotui, ne viešai registracijai; testinis QR negali būti laikomas oficialiu. LAST RESULT naujesniame HOME atveria paskutinį rezultatą; pradėjus naują bandymą senas gali likti tik skaitymui, be QR. SCHOOL CUP (vienas bendras TFGUN, mokinio slapyvardis ir klasės istorija) bei vieši asmeniniai profiliai dar kuriami. Neskelbkite vaikų tapatybės, QR įrodymo, atkūrimo kodų ar realių registracijos duomenų.

### Nėra interneto? Išsaugokite RESULT QR vėlesniam laikui

1. Baigę seriją atverkite QR RESULT ir įprasta telefono kamera nufotografuokite visą QR kodą su baltu kraštu. Nuotrauka liks telefono galerijoje.
2. Šaudykite toliau. Kiekvienos serijos QR nufotografuokite atskirai prieš spausdami NEW SERIES ar perduodami TFGUN kitam šauliui.
3. Atsiradus internetui, atverkite nuotrauką galerijoje ir atpažinkite QR naudodami „Google Lens“ (Android) arba „Photos“ (iPhone), jei telefonas palaiko šią funkciją. Atverkite oficialią trapfan.com nuorodą ir įskaitykite rezultatą savo profilyje, kai turite prieigą prie paslaugos.

Kitas būdas: jei QR skaitytuvas leidžia kopijuoti nuorodą, išsaugokite ją visą (įskaitant #p= ir viską po jo) telefono užrašuose, pasiekiamuose be interneto. Nepasikliaukite vien atvertu naršyklės skirtuku.

Nuotrauka ar nuoroda dar nėra įrašas internetiniame profilyje. Saugokite ją privačiai, kol rezultatas sėkmingai įskaitytas: QR patvirtina įrenginio rezultatą, ne šaulį. Rezultatų įskaitymas šiuo metu veikia tik uždarame pilote; vieša registracija neatidaryta.

Jei SYNC TIME funkcija yra: užbaikite darbą, TRAP → SETTINGS → SYNC TIME → RESTART; laikykitės ekrane rodomų laikino Wi-Fi ir telefono laiko nurodymų; SYNC TIME, palaukite TIME OK ir grįžimo į įprastą režimą. Naujesniame pilotiniame įrenginyje laikas gali išlikti, visada patikrinkite.

## Dažnos klaidos

- START > 30 s: saugiai perkraukite nejudindami, jei nesaugoma. Pasikartojimą praneškite.
- NO PAIR/OFFLINE: patikrinkite energiją, suderinamą porą ir įrenginio numerį. Nepradėkite varžybų.
- BUSY/WAIT PLAYER: neinicijuokite START antrą kartą, patikrinkite aktyvią seriją ir READY.
- SD ERROR: palaukite/saugiai išjunkite, patikrinkite tinkamą lizdą ir kortelę; prieš bet kokį formatavimą padarykite kopiją.
- USB READ ONLY: normalu, galima kopijuoti iš kortelės; jei nepasirodo, patikrinkite USB duomenų laidą.
- WIFI FAIL / NOW OK arba NTP FAIL / NOW OK: tinklo ar laiko užklausa nepavyko, vietinis radijas galėjo grįžti. Patikrinkite ONLINE.
- Išjungimas: naujesniame TFGUN HOME OFF ir TFCOMPETE fizinis PWR palaikymas apie 2 s. 10 min. neveikimo funkcija bandoma; nepasikliaukite ja aktyviai serijai. Akumuliatoriaus krovimas išjungus ir darbo trukmė nėra galutinai patvirtinti; tikrinkite konkretaus įrenginio instrukciją.
- Jei reikia pagalbos, [trapfan.com FAQ](https://trapfan.com/faq.html) ir [Discussions](https://github.com/lit-u/trappunk/discussions). Nurodykite įrenginį, versiją, būseną, veiksmus, SD/USB/maitinimą ir klaidą. Jokio viešo slaptažodžių, klientų kontaktų, mokinių identifikavimo, oficialaus QR ar privačių duomenų perdavimo.

Tai virtualus žaidimas ir treniruoklis, ne oficialus IOC/ISSF įrenginys, ne medicininė ar tikro šaudymo rezultatų diagnostika.
