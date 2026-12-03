# External FIRE button — advanced TFGUN guide / Išorinis FIRE mygtukas

Updated: 2026-12-03. EN / LT. Optional input for a virtual sports simulator; not a production hardware accessory approval.

## English

For experienced adult simulator users or an electronics technician. This optional passive switch is for standalone virtual games only. It is not a firearm accessory; never connect it to a real firearm, firing mechanism or any circuit that causes physical discharge. Normal touchscreen play needs no modification.

### Compatibility

Applies only to Waveshare ESP32-S3-Touch-LCD-3.49B V2 (PCB Rev1.1; case label V2) with TFGUN firmware showing SETTINGS → FIRE INPUT. The mapping below matches the manufacturer’s V2 schematic and the current development firmware. Physical installation of the external button on a finished TFGUN has not yet been validated. Verify the PCB revision, connector label and actual pin numbering before wiring; the diagram is electrical, not a photograph or a physical solder-pad map. Do not extrapolate to V1 or other boards.

### Wiring

| Contact | Signal | Wire | Switch |
| --- | --- | --- | --- |
| J6-6 | GPIO5 / IO5 | Yellow | NO |
| J6-9 | GND | Black (blue in diagram) | COM |

Use one momentary normally open (NO), dry-contact switch; connect COM and NO, leaving NC unused. Two insulated wires only: GPIO5/IO5 to NO (yellow suggested), GND to COM (black suggested; shown blue in the drawing). A press shorts the input to ground; released means open. The firmware enables INPUT_PULLUP in EXTERNAL or BOTH. No external supply or additional resistor is needed for this simple passive switch. Never connect 3V3, VBUS, a battery, powered trigger circuit or USB data pins to this input.

![J6 electrical wiring diagram](https://trapfan.com/docs/external-fire.svg)

Full J6 pin numbering (V2): 1 IO0; 2 IO1; 3 IO2; 4 IO3; 5 IO4; 6 IO5; 7 IO19 / U_N; 8 IO20 / U_P; 9 GND; 10 3V3; 11 VBUS. Only pins 6 and 9 are connected.

### Safe installation

1. Ask an electronics technician to do the soldering if you are unfamiliar with small PCB connectors or lithium batteries. Turn off the simulator, unplug USB and disconnect the battery safely before opening or soldering. Do not pry, pull on wires or heat the battery.
2. Identify J6 and pins 6 and 9 against the original V2 schematic and board markings. Do not count pins using the drawing’s orientation alone. Use insulated connections and strain relief; avoid pinched wires, shorts and exposed conductors.
3. With both power sources disconnected, have the technician verify the switch is open when released and closed when pressed, and inspect for unintended bridges. Reassemble before reconnecting power. If anything is uncertain, stop and ask support.

### SETTINGS → FIRE INPUT

| Mode | Function |
| --- | --- |
| TOUCH | Touchscreen FIRE only; normal default. |
| EXTERNAL | Use the external button; touchscreen FIRE is disabled. |
| BOTH | Touchscreen and external FIRE are both enabled. |

### Test the button

1. With the simulator fully assembled, disconnect USB and power on normally. Wait for HOME.
2. Go to SETTINGS → FIRE INPUT; tap to cycle TOUCH / EXTERNAL / BOTH. Choose BOTH first.
3. Observe RELEASED when unpressed and PRESSED while held; on release it should return to RELEASED. The status appears only in EXTERNAL / BOTH.
4. Try a virtual TRAINING game and confirm each deliberate press makes one eligible virtual attempt. This does not bypass PULL, target timing, or other game conditions. Active USB data mode inhibits external virtual fire. Recheck the setting after restart; the checked build initializes TOUCH.
5. If the status is stuck or unexpected, switch back to TOUCH, switch the device off and ask a technician to check the passive switch/wiring. Do not bridge adjacent pins or try other voltages.

### Work with an AI assistant on your computer

Open this guide on a computer and give ChatGPT, Claude, Gemini or another web-enabled assistant the link https://trapfan.com/docs/external-fire.html. Ask it to explain the schematic or checklist in your language. If it cannot open the website, share the Markdown or copy the text from https://trapfan.com/llms-full.txt. You can show a clear photo of the disconnected board to an assistant; a photo or AI answer is not proof of correct pin identification. Never work on a powered PCB. If in doubt, contact info@trapfan.com.

A completely assembled TFGUN may be connected to the computer by USB for supported read-only SD export or diagnostics, if needed. The assistant does not directly control the device; connecting USB is not required for this guide. Unplug USB before testing virtual FIRE and disconnect both power sources before opening the case.

## Lietuviškai

Patyrusiems suaugusiems virtualaus TRAP treniruoklio naudotojams arba elektronikos meistrui. Šis papildomas pasyvus mygtukas skirtas tik autonominiam virtualiam žaidimui. Tai nėra tikro ginklo priedas: nejunkite jo prie tikro ginklo, šūvio mechanizmo ar fiziškai iššaunančios sistemos. Įprastam žaidimui jutikliniu ekranu jokių modifikacijų nereikia.

### Suderinamumas

Taikoma tik Waveshare ESP32-S3-Touch-LCD-3.49B V2 plokštei (PCB žyma Rev1.1; korpuso žyma V2) su TFGUN firmware, kuriame yra SETTINGS → FIRE INPUT. Kontaktai sutikrinti pagal gamintojo V2 schemą ir dabartinį bandomąjį firmware. Išorinio mygtuko fizinis montavimas užbaigtame TFGUN dar nepatikrintas. Prieš jungdami patikrinkite plokštės versiją, J6 žymą ir realią kontaktų numeraciją. Brėžinys yra elektrinė schema, ne plokštės nuotrauka ar fizinių litavimo taškų išdėstymas. Netaikykite V1 ar kitoms plokštėms.

### Pajungimas

| Kontaktas | Signalas | Laidas | Mygtukas |
| --- | --- | --- | --- |
| J6-6 | GPIO5 / IO5 | Geltonas | NO |
| J6-9 | GND | Juodas (schemoje mėlynas) | COM |

Reikia vieno momentinio, normaliai atviro (NO), bepotencialio kontakto mikrojungiklio. Jungti COM ir NO, NC palikti neprijungtą. Tik du izoliuoti laidai: GPIO5/IO5 į NO (siūlomas geltonas), GND į COM (siūlomas juodas, brėžinyje mėlynas). Paspaudus įėjimas sujungiamas su GND, atleidus grandinė atvira. EXTERNAL arba BOTH režime firmware įjungia vidinį INPUT_PULLUP. Paprastam pasyviam jungikliui nereikia papildomo maitinimo ar rezistoriaus. Prie šio įėjimo nejunkite 3V3, VBUS, baterijos, aktyvaus gaiduko grandinės ar USB duomenų kontaktų.

Visa J6 kontaktų numeracija (V2): 1 IO0; 2 IO1; 3 IO2; 4 IO3; 5 IO4; 6 IO5; 7 IO19 / U_N; 8 IO20 / U_P; 9 GND; 10 3V3; 11 VBUS. Jungiami tik 6 ir 9 kontaktai.

[Elektrinė schema](https://trapfan.com/docs/external-fire.svg)

### Saugus montavimas

1. Jei neturite smulkių PCB jungčių ar ličio baterijų tvarkymo patirties, litavimą patikėkite elektronikos meistrui. Išjunkite treniruoklį, atjunkite USB ir saugiai atjunkite bateriją prieš atidarydami ar lituodami. Neplėškite jungties, netraukite už laidų ir nekaitinkite baterijos.
2. Pagal originalią V2 schemą ir plokštės žymas identifikuokite J6 bei 6 ir 9 kontaktus. Neskaičiuokite nuo brėžinio viršaus pagal fizinę plokštės padėtį. Izoliuokite sujungimus, apsaugokite išvestus laidus nuo tempimo ir prispaudimo, venkite trumpojo jungimo.
3. Atjungus abu maitinimo šaltinius, meistras turi patikrinti, kad atleistas mygtukas grandinę atveria, paspaustas – uždaro, ir nėra netyčinių litavimo tiltelių. Surinkite korpusą prieš prijungdami maitinimą. Jei abejojate, sustokite ir kreipkitės pagalbos.

### SETTINGS → FIRE INPUT

| Režimas | Veiksmas |
| --- | --- |
| TOUCH | FIRE tik jutikliniame ekrane; įprastas pradinis režimas. |
| EXTERNAL | Išorinis mygtukas, ekraninis FIRE neveikia. |
| BOTH | Veikia ir ekraninis FIRE, ir išorinis mygtukas. |

### Mygtuko patikra

1. Surinkus treniruoklį, atjunkite USB ir įjunkite TFGUN įprastai. Sulaukite HOME.
2. Eikite į SETTINGS → FIRE INPUT; paspaudimu perjunkite TOUCH / EXTERNAL / BOTH. Pirmam bandymui pasirinkite BOTH.
3. Atleidus mygtuką turi rodyti RELEASED, nuspaudus – PRESSED, vėl atleidus – RELEASED. Šis indikatorius rodomas tik EXTERNAL / BOTH režimais.
4. Išbandykite virtualų TRAINING režimą. Kiekvienas sąmoningas paspaudimas turi inicijuoti vieną leistiną virtualų šūvį. Tai neapeina PULL, taikinio laiko ar kitų žaidimo sąlygų. Aktyvus USB duomenų režimas blokuoja išorinį virtualų FIRE. Po perkrovimo patikrinkite režimą: sutikrintas firmware startuoja TOUCH.
5. Jei indikatorius užstrigęs ar neteisingas, grįžkite į TOUCH, išjunkite įrenginį ir paprašykite meistro patikrinti jungiklį bei laidus. Nejunkite gretimų kontaktų ir nebandykite kitokios įtampos.

### Darbas su DI asistentu kompiuteryje

Kompiuteryje atsidarykite dokumentą ir duokite ChatGPT, Claude, Gemini ar kitam interneto prieigą turinčiam DI asistentui nuorodą https://trapfan.com/docs/external-fire.html. Paprašykite paaiškinti schemą ar patikrų sąrašą jūsų kalba. Jeigu svetainės perskaityti negali, pateikite Markdown arba nukopijuokite tekstą iš https://trapfan.com/llms-full.txt. Galite parodyti DI aiškią atjungtos plokštės nuotrauką, bet nuotrauka ar DI atsakymas negarantuoja, kad kontaktai nustatyti teisingai. Nedirbkite su įjungta plokšte. Kilus abejonių: info@trapfan.com.

Visiškai surinktą TFGUN, jei reikia, galite prijungti USB prie kompiuterio įprastam palaikomam SD duomenų eksportui (skaitymui) ar diagnostikai. DI asistentas įrenginio tiesiogiai nevaldo, todėl šiai instrukcijai USB nebūtinas. Prieš virtualų FIRE bandymą atjunkite USB, o prieš atidarydami korpusą – abu maitinimo šaltinius.

## Official manufacturer documentation / Gamintojo dokumentacija

- [Waveshare V2 schematic (J6, OUTPUT)](https://github.com/waveshareteam/ESP32-S3-Touch-LCD-3.49-V2/blob/main/schematic/ESP32-S3-Touch-LCD-3.49%20V2.pdf)
- [Waveshare resources and revision identification](https://docs.waveshare.com/ESP32-S3-Touch-LCD-3.49/Resources-And-Documents)
- [TFGUN user guide](https://trapfan.com/docs/tfgun.html)
