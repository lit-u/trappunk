# TF GUN / TrapFanGun — user guide and controls

Updated: 2026-12-21. The guide covers the virtual simulator, not real firearms. Labels below are the English labels on the device; layout and availability vary by firmware. Use the visible controls rather than guessed screen coordinates.

## First use and power

1. Use a prepared TF GUN with its specified power source and holder. No software installation is needed.
2. Place the unit on a stable, level surface before turning it on. Hold the middle physical PWR button until startup begins (older units typically require several seconds, approximately 4 seconds). Release it without moving the unit.
3. Keep it completely still while START is displayed. The motion sensor calibrates. Wait for the normal HOME screen; allow roughly 10–15 seconds. The START picture is not confirmation of readiness. Once ready, pick it up.
4. Choose TRAP, MOSQUITO or FLY. The standalone V1 candidate starts in standalone mode; older development firmware may display WAIT PLAYER. If so, return to TRAINING when idle or contact support.
5. On shutdown, finish the active series, recording or export first. In newer pilot versions the HOME power/OFF icon must be held about two seconds and released. Physical power-hold timing varies by build. Short touches should not shut down the newer pilot. USB power can keep the electronics powered even after the screen turns off.

Some versions require approximately 5 seconds motionless for calibration; waiting for HOME is more reliable than counting seconds. An ongoing START stall beyond approximately 30 seconds warrants a stationary restart. Do not repeatedly reset while the unit is saving. See [Troubleshooting](https://trapfan.com/docs/troubleshooting.md) for power and charging limitations.

## HOME controls

| Display label or icon | Function and prerequisite |
| --- | --- |
| TRAP | Open regular virtual clay simulator / TRAP overview |
| MOSQUITO | Open the separate moving-target game |
| FLY | Open the separate garden/flies tracking game |
| COACH | Open saved results and optional detailed review/export |
| COMPETE | Grey/inactive in standalone V1 candidate; not yet available for public competitions |
| TRAINING | Return to standalone profile from competition after the event work is safe; profile switch may restart |
| Camera icon | Save an image of the current simulator screen to SD on supported versions |
| REC | Open local audio recorder on supported TRAINING builds; not voice PULL |
| LAST RESULT | Reopen the latest completed series or a read-only archived result on compatible versions |
| OFF / power symbol | Hold about 2 seconds and release on newer pilot; finish saves and leave active series first |
| Battery icon / segments | Approximate visual battery indicator, not necessarily a voltage readout or charging confirmation |

Physical controls on the commonly tested TFGUN layout: short press of the PHOTO/BOOT control captures a screen; long press (about 3 seconds) opens REC on supported standalone builds; middle PWR controls power, RESET restarts. Earlier hardware and software may differ. Do not use BOOT/RESET to update firmware yourself. A restart can lose unsaved COACH detail.

## Play a normal TRAP series

1. From TRAINING HOME, tap TRAP. The overview represents the virtual range, with five positions and configured trajectories. Choose the visible ISSF program if offered; this is a simulator program number. Use AIM to choose your virtual difficulty before starting.
2. In AIM, choose CLAY (C1/C2) and HIT (H1/H2/H3); use a more forgiving H3 or H2 setting for the first experience. C1 is the smaller virtual target, C2 larger. H1 is stricter, H3 most forgiving. SKY changes appearance, not difficulty. If the calibration wall/adjustment is present, use the visible controls to check the virtual center; BACK returns to the overview.
3. LOOK is a non-scoring display of the 15 virtual target paths. It is not a series. Return from LOOK to the normal overview.
4. Enter the play view as prompted by the TRAP screen. Use RECENTER (ring/dot icon) when available to set the current device orientation as the virtual reference. Point the simulator toward a safe clear space, hold it comfortably and move it to change the view; no object is projected out of the device.
5. Tap PULL to release one virtual clay. With MIC ON, a voice/sound trigger can release a clay when ready. Manual PULL still works. MIC OFF is the straightforward default for a noisy room.
6. Move the device to follow the screen target and tap FIRE for a virtual attempt. On builds with FIRE INPUT, ensure it is TOUCH unless a supported external input is intentionally connected (see the [advanced external FIRE button guide](external-fire.md), Waveshare V2 only). On a regular TRAP target up to two virtual attempts are available; a HIT on either counts as one target hit, not two. A second attempt after an existing first HIT does not erase the hit. Allow the game to resolve and follow its next-target prompt.
7. Complete the 25 targets. The ordinary completed series has one score out of 25, with first/second virtual attempt counts and MISS. Avoid STOP or changing presets midway if you want a complete comparable series.
8. Read SERIES COMPLETE / RESULTS. Use NEW SERIES to start another series, COACH for review, or BACK/HOME to leave. In newer standalone versions NEW SERIES is a normal tap-and-release; it no longer requires a hold. Preserve/export the current result before starting over if needed.

## TRAP controls and meanings

| Label | Meaning |
| --- | --- |
| PULL | Release virtual target |
| FIRE | Make a virtual attempt; touchscreen input when FIRE INPUT = TOUCH |
| MIC / microphone icon | Enable/disable voice-triggered PULL; not a dictaphone or speech transcription |
| AIM | Virtual target size, hit allowance, appearance and calibration/adjustment |
| CLAY C1 / C2 | Smaller / larger apparent virtual target |
| HIT H1 / H2 / H3 | Standard / intermediate / most forgiving virtual hit allowance |
| ISSF | Virtual trajectory program selection; not an ISSF accreditation |
| SKY / BLUE / DARK | Appearance only |
| LOOK | Preview virtual trajectories, no points; when offered, before an active series |
| RECENTER | Re-establish current virtual view orientation |
| + / − in AIM | Virtual vertical calibration adjustment; changes simulated view/center, not hardware. Recent pilot uses −3…+3; older version differs |
| QUICK NEXT | Where supported, keeps the established orientation for following targets |
| SHOT VIEW | Optional virtual shot review, not a change to scoring |
| HIT counter / RESULTS | View current or completed 25-target score where supported |
| STOP | Ends/resets an active run according to profile; an incomplete run is not a completed series |
| BACK | Return when allowed; can be blocked during flying target or unresolved virtual attempt |
| NEW SERIES | Start a new series after the previous one; normal tap in newer build |
| COACH | Review/export; see separate guide |
| TRAINING within TRAP | Select practice drill rather than standard series |

MIC is for PULL, not FIRE. If a competing real sound causes unexpected releases, switch MIC OFF and use PULL manually. Do not assume a shotless release is handled identically across all builds: standalone practice may repeat an unfired target, while a controlled competition can count it according to the event policy. A repeat, STOP or aborted attempt can invalidate QR eligibility; it does not make an already resolved scored target replayable.

## Difficulty and practice types

MASTER = H1C1; PRO = H1C2; FAN = H2C1 or H2C2; FUNNY = H3C1 or H3C2. H and C are separate choices. Start with comfortable virtual difficulty. Do not compare results across different exact C/H settings as if they were identical. See [scores and stars](https://trapfan.com/docs/results-qr.md).

In TRAP, virtual clay trajectories are based on the 10 ISSF schemes. Within each scheme, the flight paths are the same at every difficulty, from MASTER to FUNNY. Difficulty changes the clay size and hit allowance, not the flight paths. Tap the AIM crosshair icon and start with the easiest setting, FUNNY (Hit3 Clay2). As you get comfortable, try harder settings.

No dominant-eye test is required to use TFGUN. The virtual sight and clay are displayed on the same screen, and the motion sensor measures the device’s orientation, not which eye you use. Hold TFGUN at a comfortable height and look at the screen with both eyes open if comfortable, or use one eye if you prefer. You do not need to change the device settings based on your dominant eye. Individual vision can still affect your results.

Some versions offer directional practice via TRAINING: RANDOM, LEFT, CENTER/STRAIGHT or RIGHT, plus 25 CLAYS or UNTIL MISS. UNTIL MISS ends at the first missed virtual target or at 25. These drill results are kept separate from normal series and are not eligible for official Challenge categories or regular-series stars. Earlier screens may call TRAP overview FUDZI.

## MOSQUITO

Select MOSQUITO from HOME. Use its own overview and PULL, move the handheld device to follow the virtual target, use FIRE, and read its own scoreboard. Recent versions offer two virtual attempts per target, Quick Next and RECENTER. The TRAP HIT presets, TRAP rankings and regular 25-clay results do not define MOSQUITO scoring. Return via the visible BACK/HOME control.

## FLY

Select FLY from HOME. Move the device to follow moving on-screen flies in the garden game and use the screen's virtual-action control. The game has its own YOU vs FLIES score display and sound effects; the task is to defend the virtual honey. This is separate from TRAP records and Challenge. Return with BACK/HOME when allowed.

## TRAINING or COMPETE?

TRAINING is for personal standalone play, games and local COACH. TF COMPETE, the planned competition controller, is still in development and is not available as a finished product or public competition service.

## Standalone V1 settings and shared devices

- SETTINGS: verify TIME OK before starting a series intended for RESULT QR. If time is missing, use the supported SYNC TIME flow or support. The clock may persist on prepared units. Do not change timestamps of already completed series.
- SETTINGS → VOL −/+ (on the newer volume update): shared speaker level 0–4, same setting as REC. Use it when REC is locked during an unfinished series; changing volume does not start recording. Older versions only have VOL controls in REC. MIC ON/OFF is unrelated to speaker volume.
- SETTINGS → NEW PLAYER (supported revised standalone candidate): finish/STOP the active series, wait for saving/recording/export to finish, export anything needed, then select NEW PLAYER and confirm only if you intend to clear the local history. This clears the local result/drill history and starts visible series numbering at 1 on corrected versions. It does not erase the device identity, durable QR key, canonical attempt numbering, settings, clock or SD exports; already claimed website results are unaffected. A local label can repeat after reset; it is not the signed global attempt identity. Older builds may not clear the dedicated history correctly. If reset loops, finish the active series and do not factory erase the device.
- The large TFG-series label (for example TFG341-1) is useful for matching your own video to the local series, not proof of player identity. A newer QR version can carry this label; availability depends on firmware and server compatibility. Older valid QR still works without it. See [QR guide](https://trapfan.com/docs/results-qr.md).
- Local retained regular result history is a rolling store (50 series in tested versions), not unlimited cloud storage. Export before older records are overwritten. Detailed COACH motion data has separate availability and may be lost on restart.
- MIC OFF and SHOT VIEW OFF are straightforward starting choices. Keep still on a stable table for startup; if center drifts noticeably, leave the unit still at HOME for additional settling and RECENTER when ready. Persistent drift needs support, not arbitrary firmware changes.
- COMPETE is intentionally inactive on the standalone candidate. No public firmware installer or remote UPDATE is available. Do not reflash a prepared unit yourself.
