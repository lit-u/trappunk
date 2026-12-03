# TF COMPETE — organizer and player guide

Updated: 2026-12-03. TFCOMPETE / TFCompete is the separate event controller for the virtual TF GUN simulator. This guide describes a one-paired-device development pilot, not a commercial release. The illustrated [29 November READY guide](https://trapfan.com/compete.html) shows setup screens; subsequent local START, scoring and repeated series have been demonstrated, so use this text for the newer pilot status. Actual screen layouts and optional buttons depend on the installed build. Do not copy fictional sample identities into an event.

## Quick flow

Power on prepared devices → PLAYERS → TF GUN inventory → EVENT → SETTINGS → GROUPS/DRAW/SAVE → COMPETE/PREPARE → TF GUN READY → controller START SERIES → virtual 25-target series → SCORE CONFIRMED / SAVED TO SD → next group/series → EVENT COMPLETE → RESULTS.

## 1. Prepare equipment

- Use compatible, previously paired TF COMPETE and TF GUN devices. Adding a device number to inventory is not the same as configuring or pairing radio hardware.
- With power off, install a working FAT32 microSD card in the controller's ESP/camera board card slot, not the display slot indicated in the older prototype illustration. Exact production enclosure can differ. The event roster, assignments and scoring history are local to the controller; verify SD before creating a real event.
- Power on TF COMPETE, open PLAYERS and resolve SD errors first.
- On TF GUN, complete or stop the standalone session and save any needed files. From HOME select COMPETE. The competition profile may restart; wait for its normal HOME and WAIT PLAYER. The TF COMPETE HOME indicator should show the configured TF GUN ONLINE. Use one paired unit for the demonstrated pilot. No PC or internet is necessary for that local autonomous test when devices are already prepared.

## 2. Register players

On TF COMPETE choose PLAYERS → SCAN QR. Hold a valid player identification QR facing the camera. Include the white border; adjust distance, focus and lighting gently. When QR OK appears, verify the displayed player ID and press ADD. ALREADY ADDED means open the existing record instead of making a duplicate. Registration QR identifies a player record, not a shooting result. A public profile generator is still in development; don't invent a player ID or provide a forged QR.

Open a player row. NAME / NICK controls the displayed participant label. Enter CITY or other optional fields only as appropriate and with permission. The on-screen keyboard uses SP = space, DEL = delete, OK = accept. If the participant brings a prepared TF GUN, select/enter its actual number in OWN TF GUN; otherwise leave NONE. Optional PROFILE PHOTO: PHOTO → CAPTURE; COLOR changes the stylized portrait if offered, SAVE accepts and RETAKE retries. Obtain consent; do not require or publish a child's face or identifying details. Press SAVE on the player card.

### Three different numbers

- ID 123: permanent player identifier (older UI may show TF-123). The QR representation can differ.
- NO. / START NO.: start number inside this event, which may change between events. Older screen may use BIB.
- TFG003: physical device identifier, not the player or their start number.
- OWN TF GUN describes a player's own device; an assigned shared unit is not automatically owned by the player.

## 3. Device inventory

Open TF GUN → ADD TFG, enter the actual three-digit serial of each shared eligible device and press SAVE. Numbers need not be consecutive. Check player-owned units separately. An inventory entry does not prove radio connectivity. Avoid assigning the same physical device to two simultaneous players in one group. In the tested sequential pilot, the same shared unit was reused by different players across groups.

## 4. Event configuration

Open EVENT. Enter a recognizable event name where NAME / RENAME is available; use GROUP SIZE − / + and SERIES − / +. For an initial local verification choose group size 1 and one 25-target series. Press SAVE; confirm the player and estimated group counts.

Open SETTINGS. Choose identical virtual HIT H1–H3, CLAY C1–C2, SKY BLUE/DARK and ISSF program rules for participants. Use 25 targets per turn for a documented pilot. If ISSF AUTO/DRAW is offered, draw the program schedule and check it before saving. The exact pilot draw algorithm and allowed counts can differ by version; 25+25 turns and simultaneous multi-unit use are not established by the one-device test. Press SAVE.

Return to EVENT → GROUPS → DRAW. PREV/NEXT display the drawn groups; where supported tap two eligible players to swap before finalizing. Confirm participant, assigned device, group and settings, then SAVE. A group represents a shooting turn, not necessarily a team. Keep the saved assignment throughout the event. Do not casually redraw after scoring; later pilot locks protect event settings/roster/assignments after START.

## 5. Prepare, player check and READY

1. On the controller open COMPETE. Check the current group, series and correct participant/device. Press PREPARE. Wait for the TF GUN to receive the offered assignment.
2. Give the correctly assigned device to the current player. Verify player name/Nick, group/series, H/C and ISSF display. Never press READY for the wrong player or device.
3. On newer COMPETE HOME before READY, AIM and LOOK may be available. AIM permits the virtual center adjustment and virtual calibration wall without changing organizer-locked H/C/ISSF; LOOK previews paths without scoring. BACK returns to the assigned competition HOME. These are not available after the final READY/START in the corresponding pilot.
4. On TF GUN press READY. The controller must also show the assignment confirmed READY. If the display says WAIT PLAYER, check the device and have its assigned player confirm. If OFFLINE, NO PAIR, BUSY or mismatched assignment appears, do not start. Correct it or have the organizer cancel/re-PREPARE in a safe state.

## 6. Start and complete a series

In newer compatible local-pilot builds, after READY is confirmed, the organizer presses START SERIES on TF COMPETE. TF GUN then enters the event's virtual TRAP series; the player uses the displayed PULL and FIRE controls and plays the assigned 25 virtual targets. In some builds the player first taps the newly available TRAP control. Do not look for organizer START on the player's TF GUN; it comes from the controller. Settings are controlled by the organizer.

Watch the controller's LIVE score/target progress. The expected completion includes a 25-target result, RX25/25, SCORE CONFIRMED and SAVED TO SD (wording depends on build). Compare both screens and make sure the participant is correct. If results are incomplete, not confirmed or not saved, pause the event and resolve it; do not create or alter scores by hand or assume a missing target is a zero.

Between series follow the controller's next group/series prompt and repeat PREPARE → READY → START. Sequential shared-device use and repeated local series have been tested. Stop at READY if operating the older, explicitly READY-only firmware. Do not assume the multi-device or repeated-series capacity of an untested build.

## 7. Event results and new events

- Open RESULTS on TF COMPETE for the active event. In newer pilots the table shows NO., NAME/NICK, series columns and TOT; a completed zero differs from an unfinished/blank series. Some older builds order by NO., not by rank.
- 25 may be red, 24 green; missing scores display a dash. PREV/NEXT and player/series paging arrows may be absent/disabled when there is only one page. This is not necessarily a touch defect.
- On supported TF GUN competition builds, tap the hit counter between targets to see current series RESULTS (5×5); after completion or from that view, COMPETE RESULTS can request the shared controller scoreboard. BACK returns to the previous safe view. REFRESH rereads a read-only snapshot when present. STALE means the displayed copy may not be current. The controller's confirmed SD results are the primary local record. This table is not standalone TRAINING star history.
- After all event entries/series are confirmed, EVENT COMPLETE is shown. Use RESULTS to review. Where offered, NEW EVENT starts a fresh named event only after the completed event is closed/archived. Inspect prior totals first. Do not clear the SD or redraw to fix a historical mismatch.
- Prior-event paging and recovery after interruption vary by build and still need full validation. For an interrupted event, keep the SD archive, do not start a fresh event over an incomplete one, and contact the organizer/support if recovery is uncertain.

## 8. Wi-Fi and clock (optional pilots)

The local paired competition link is distinct from Wi-Fi internet. On versions with WIFI TEST, when no series is active and edits/saves are finished, use the controller HOME test with the preconfigured compatible 2.4 GHz hotspot. WIFI OK means Wi-Fi association/IP succeeded, not that an upload succeeded. NOW OK means that local radio service was restored; separately check TFGUN ONLINE. WIFI FAIL / NOW OK can mean internet connection failed but local play recovered. RADIO ERROR needs attention before proceeding.

If HOME shows SYNC TIME, use it only between series with a configured hotspot and internet access. TIME OK / NOW OK indicates successful clock update and radio restoration; NTP FAIL / NOW OK means clock network request failed but local radio returned. A compatible TF GUN can receive time while idle in COMPETE. UTC can differ from local civil time. Do not claim that clock sync proves identity or authenticates competition scores.

SYNC RESULTS and SYNC + PHOTOS may be visible on development builds. They are intended for optional manual publication between series; local scores stay on SD. The actual public online publishing workflow is not yet a production feature. Avoid testing with real personal data or sharing private event links. The one-controller local scoring pilot does not require internet or online sharing.

## Power and safety

Finish active event work and pending SD/camera/export operations before powering off. Newer controller pilot: physical PWR hold about two seconds then release, or use the visible OFF control. Ten-minute idle shutdown was demonstrated in a safe HOME state under USB power; active/unsaved work is intended to inhibit it. Do not rely on timeout to end a series. If USB-powered screen remains off, reconnect the USB power/data cable after safe shutdown to restart; do not assume the remaining indicator LED means play is active. Battery-only behavior and run time are not yet fully verified.

See [troubleshooting](https://trapfan.com/docs/troubleshooting.md) for READY, radio and storage errors.
