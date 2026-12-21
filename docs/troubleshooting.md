# TrapFan troubleshooting and frequently asked support questions

Updated: 2026-12-21. All procedures concern the virtual simulator and compatible pilot hardware. Match the user's actual device, installed version, visible screen, power source and task. Preserve scores/files before disruptive steps.

## Startup, touch, power and battery

**START never disappears / simulator does not calibrate.**
Put TF GUN on a stable flat surface, power on and leave it completely still until HOME (usually 10–15 seconds; timing varies). Motion can delay calibration. If START is unchanged after roughly 30 seconds, shut down and try one stationary restart, provided nothing is being saved. A repeated stall needs support. Do not instruct users to flash or erase the unit.

**Screen does not respond or buttons seem dead.**
Lift your finger and tap the exact enabled control once. Check whether a series, USB READ ONLY, recording, camera, QR generation, save, or organizer READY/START makes the action unavailable. During an active virtual target BACK and some settings are deliberately locked. Paging PREV/NEXT may be inactive at a boundary. Wait for ongoing work; safe power cycle only when no write/series is ongoing. If still frozen, record the screen and steps; a hardware fault is not established by one freeze.

**It turns itself off after waiting.**
Several development builds implement about ten minutes idle auto-off. Active series and data work are intended to inhibit it. Short holds or ordinary movement/touch may affect the idle interval depending on build. Check the battery and activity; do not assume an unexplained mid-series shutdown is normal.

**How do I charge, and must HOME remain on?**
Charge using the supplied/approved USB power arrangement and compatible installed rechargeable battery. The display's bars are an approximate battery indicator, not confirmation of charging state, voltage or full capacity. Charging with the display/system OFF versus ON has not been conclusively documented across the two devices; follow the device's supplied charging instructions or ask support for the exact revision instead of assuming leaving HOME on is necessary. A USB indicator can remain lit after shutdown. Do not open the case, substitute loose batteries, rewire or bypass protection. Stop using/charging if the battery is swollen, unusually hot, leaking, damaged or smells abnormal. No general battery endurance or charge-time claim is supported yet.

**LOW BATTERY / unexpected power loss.**
Save needed data while possible and recharge safely. Low-battery warning and cutoff are in development on some TF GUN versions, not a guarantee of battery protection or a precise percent. A critical shutdown or power loss can interrupt a series, unsaved COACH or recording. Never deliberately deeply discharge a battery to test it.

## Virtual play

**The target appears but tapping FIRE does nothing.**
If the version has SETTINGS → FIRE INPUT, check TOUCH rather than EXTERNAL (external trigger is optional/development). Wait until PULL has released an active virtual target and FIRE is enabled. If the second virtual attempt is still locked briefly, wait for the UI prompt. If the issue persists in a fresh stationary-calibrated normal TRAP series, report exact screen and settings.

**MIC triggers unexpectedly / does not follow my voice.**
MIC enables sound-triggered PULL, not FIRE or dictation. Toggle MIC OFF for noisy surroundings; tap PULL manually. Test MIC ON only in a ready non-active state. A REC WAV working does not guarantee voice detector success, and vice versa.

**View drifts or center feels wrong.**
Restart motion calibration on the stable surface and use RECENTER when offered. Check AIM virtual calibration, if enabled, and return to the game. Do not change organizer-locked settings during competition. Persistent repeatable drift with correct calibration needs support.

**Why can't I change H/C/ISSF or open LOOK/AIM?**
Settings may be locked during a live series. Stop/finish the current work safely.

**Why does my higher score not earn a star?**
Ensure it is a normal completed 25-target series (not TRAINING drill, FLY, MOSQUITO or COMPETE) with the exact same H/C combination as the qualifying previous consecutive series. 1 star = 16/25; 2 = 42/50 across two consecutive completed series. Other levels/version rules differ. Local stars do not equal an official record. See [results](https://trapfan.com/docs/results-qr.md).

## SD, USB and files

**SD ERROR, warning or export fails.**
Wait for the current SD operation to finish. Power off safely, reseat the card in the correct board's card slot, then retry. Check the card with a computer and back up data. FAT32 32 GB/32 KB was a working tested configuration; format only if backed up and required, never as the first response.

**USB disk doesn't appear / Windows says read-only.**
TF GUN USB READ ONLY is intentional. Start the simulator normally first, then connect a known data cable to a computer; wait through preparation. USB charge-only cables cannot expose a drive. Some cards take 20–30 seconds. If the disk shows read-only, copy existing files off; do not try to write, repair or format it through that mode. Try safe eject/disconnect/reconnect while idle, or use the powered-off card reader method. USB READ ONLY can temporarily stop normal simulator actions. Avoid unplugging during writes.

**COACH has score but not motion details.**
RESULTS_ALL JSON is a score archive; COACH HTML contains detailed data only when captured and successfully exported. Reset/profile change may lose unsaved detail. Export a completed session before rebooting; do not manufacture missing metrics. Open only trusted HTML files, import with IMPORT JSON / HTML, and preserve originals.

**Sound absent or WAV missing.**
Check VOL +/− (0 means muted), correct TRAINING profile, working SD and completed STOP/SAVE. Retry a short recording from REC while idle and wait for confirmation. Physical MIC PULL and REC/speaker control are different features. Do not discard original recordings until verified.

**Recordings or exports show an old date (e.g. 1980) or UTC.**
Clock may not have been set before creation. On a compatible clock build check TIME OK, then create a new file to verify. FAT has no time zone; UTC and local display may differ. Old timestamps need not change. Never invent dates for historical results.

## TF COMPETE

TF COMPETE, the planned competition controller, is still in development and is not available as a finished product or public competition service. For development-unit support, contact info@trapfan.com.

## QR, profiles and records

**RESULT QR missing or fails.**
Check that this is a compatible standalone QR build, recent complete normal TRAP series, TIME OK before starting, and no new attempt after saving. Drills/COMPETE/aborted/old imported results are ineligible. A read-only LAST RESULT can lack QR by design. Do not regenerate or modify a proof to bypass eligibility; use local archived results instead.

**Phone reads a URL but website says test/unverified/not found.**
Possible for an unregistered/disabled device or key, invalid proof, conflicting claim or a restricted/unavailable service. The optical scan and service acceptance are different. Do not ask users to upload a raw token publicly, and verify the actual saved status rather than assuming success. Try standard camera scanning, full white border, no glare, normal steady distance; validate official domain only.

**Could another person use my local record or scan my QR?**
A local score and a QR do not themselves identify the human player. Shared-device attribution requires the intended supervised claimant flow; don't publish proof or someone else's identity. Restricted production profile claiming is available for eligible 15+ users with valid signed QR; this is not an official competition service.

## When contacting support

Public project information and discussions: [TrapFan FAQ](https://trapfan.com/faq.html), [project Discussions](https://github.com/lit-u/trappunk/discussions). For private purchase/support contact use the current official contact channel if provided; do not assume an unverified email is active.

Report just what is necessary: TF GUN or TF COMPETE, version if displayed, device serial privately as needed, visible screen/error exactly, profile, steps to reproduce, whether USB/battery powered, SD format/presence, and what was already tried. Send a redacted screenshot if helpful. Keep copies of scores and SD exports. Do not post passwords, payment or delivery data, QR proof tokens, recovery credentials, child identities or real participant rosters publicly. Do not disassemble, factory reset, format or reflash a functioning unit as generic troubleshooting. If exact release behavior is uncertain, ask support before taking an irreversible action.

**NEW PLAYER loops or old history stays.** Finish/STOP the active series and wait for saves/REC to finish. Revised V1 standalone NEW PLAYER clears local history and restarts the visible label at 1; older builds may not. Export first. It does not clear website records, SD exports or the signing identity. Contact support if it persists; never erase NVS yourself.

**Profile not connected / another browser.** Use the private sign-in link from your mobile QR profile or a fresh five-minute one-time QR link on your own computer. Do not use a public /@nick link to log in. A separate browser profile is needed for different players. See [website guide](https://trapfan.com/docs/profiles.md).

**MY CLUB missing / statistics absent.** Check active profile and age eligibility, at least one verified QR for founding, membership and feature availability. Founder publishing and member opt-in are independent. APPROX requires at least four eligible series in a division per qualified contributor. No statistics or public listing should be fabricated.
