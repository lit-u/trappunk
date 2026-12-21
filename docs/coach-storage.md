# COACH, SD card, USB, photo and audio — TF GUN

Updated: 2026-12-21. Applies to supported standalone TRAINING builds.

## Prepare a card

Normal play does not require microSD. For exports, screenshots and REC, use a supported, working FAT32 microSD card. A 32 GB FAT32 card with 32 KB allocation units was a successful configuration in development; this is not a guarantee for every card. Insert/remove the card only when the device is safely off and no files are being written. Back up files before formatting; do not format as the first troubleshooting step. exFAT/NTFS support is not established.

## Save and copy a completed result

1. Complete a normal 25-target TRAP series; wait until the game has resolved the final target and displays RESULTS / SERIES COMPLETE.
2. Open COACH (from completion or HOME), then the relevant RESULTS or export control. In newer builds RESULTS → EXPORT JSON saves the selected series; where EXPORT ALL / SAVE RESULTS is offered it saves a numbered archive of retained series. Do not interrupt the save. For detailed review use the visible COACH EXPORT HTML action.
3. Wait for successful save confirmation. A missing card, SD ERROR, busy state or failed save is not successful export.
4. If USB READ ONLY access is supported, connect the running controller to the computer with a data-capable USB cable while idle. Wait through PREPARE SD / USB CONNECTED; some cards need 20–30 seconds. Read-only mode is normal on supported older builds; newer development USB modes may differ. Copy exports to the computer and avoid writing to a busy device.
5. Safely eject the drive on the computer and disconnect USB when safe. Let the device return to normal play. Alternatively power off safely and use an SD card reader. Keep backups. Do not remove the card or power off during writing.

Different screens may expose the export button in COACH or RESULTS; do not press a nonexistent label. Export the detailed COACH data before a reset, new session or profile change. Volatile motion detail may be lost even when the ordinary saved score survives.

## What files mean

| File | Contents |
| --- | --- |
| Selected RESULTS JSON or RESULTS_ALL_*.JSON | Selected series or retained-series snapshot, depending on export action: outcomes, scores, available metadata. Repeated exports may overlap. Not authenticated proof of a record |
| COACH_0001.HTML, later numbered files | Standalone offline COACH page with a particular captured session and its available detailed data |
| PHOTO folder, numbered JPG/BMP images | Simulator screen pictures in supported builds; not photo/video of the physical surroundings and not official score proof |
| REC0001.WAV, later numbered WAV files | Local microphone recording. Current development audio is 12 kHz, 16-bit mono; no automatic transcription |
| Timing / diagnostics files on some builds | Technical support data, not a required user export |

The existing numbered files are not meant to be overwritten. Older data may lack a real timestamp or exact settings; treat unknown values as unknown. Do not infer date from a file number. UTC and local time can differ; FAT timestamps may display UTC. Old files are not retroactively corrected after clock setup.

## Use offline COACH on a computer

1. Copy your trusted TF GUN COACH HTML file to a computer and open it in a current browser. No internet account is needed for offline analysis.
2. Use RESULTS for individual outcomes; TRAJECTORY for available clay and device movement paths; ANALYSIS for timing and movement metrics; HISTORY for saved sessions; CLASSES & STARS for local class/star displays.
3. To combine archives, use IMPORT JSON / HTML and choose a trusted compatible exported RESULTS JSON or COACH HTML. Missing detailed data stay missing. Do not double-count repeated exports. Imports are into the offline browser document, not a write back to TF GUN.
4. Use SAVE HTML to create a new standalone file with current imported data and notes. EXPORT JSON saves a portable archive. Keep the original file and the new download. A browser normally cannot silently overwrite the original.
5. EXPORT CARD HTML, if present, creates a shareable achievement card from selected results. A card is not verified proof or an official title. DELETE SERIES changes the local browser archive; preserve an original copy before deleting anything.

### What the measurements mean

- Score is the count of virtual hits. First HIT and second HIT are counted separately; MISS is no resolved hit.
- Reaction / movement onset is an algorithmic estimate from visible target and motion data, not a medical reaction test.
- First/second shot time is measured in the simulator relative to target appearance as defined by the recording. Compare the same session settings and the same metric definition.
- Angular speed describes device motion (degrees per second). Linear speed in m/s is a derived virtual estimate, not the measured path of a real barrel.
- N/A means unavailable or not reliably calculated. Do not fill missing timing, trajectory or H/C data with invented numbers.
- COACH cannot directly measure eye movement, true trigger pressure, real-world gun path, diagnosis or range accuracy.

### Update only the browser COACH

If CHECK UPDATE appears, connect the computer to the internet, open the trusted COACH file, click CHECK UPDATE and, if offered, UPDATE COACH. A new HTML copy is downloaded with current in-memory data. Open that copy and verify history. Old file is unchanged. The public manifest identifies the available COACH interface version; on 2026-12-03 it was 1.2.6. This is not a TF GUN firmware update; no device flashing is required to update an already compatible COACH file. If CHECK UPDATE is absent, do not flash yourself or send data to a third-party updater.

### AI COACH and privacy

Open AI COACH, review the brief, then choose COPY COACH BRIEF or DOWNLOAD BRIEF. You can paste it into your chosen language model, optionally together with this product documentation. The local browser does not automatically transmit scores, notes or movement records to an AI service. Explicit sharing is the user's choice. The exported app does not contain the full training reference corpus; don't claim sources were retrieved unless they really were. Do not share private recordings or third-party personal information without permission.

## Screen image

On firmware with screen capture, use the HOME camera icon or the short physical PHOTO button; the latter can capture the current game/results screen. Wait for SD saved confirmation. If no card or warning appears, resolve storage first. A capture is a screen image, not a certified result or camera photo.

## Voice PULL, sound and audio REC are different

- MIC ON listens for a sound/voice cue to release a virtual target in a ready play state. MIC OFF and touch PULL are available for silent operation.
- VOL + / VOL − adjust the speaker level (0 = muted, 1–4 in tested builds).
- REC is a separate local microphone recorder. Open REC from HOME or hold the PHOTO/REC physical control about 3 seconds on supported builds. Start the recording using the visible REC control, then STOP & SAVE (label may appear as STOP/SAVE). Wait for the final WAV; BACK in tested builds finalizes an active recording. Make an audible short test and play back the copied WAV before relying on it.
- REC is not an always-on recording feature during COMPETE and does not transcribe speech. Obtain permission to record others.

On supported newer standalone firmware, SETTINGS also has VOL −/+ for the same speaker volume, useful when REC is locked by an unfinished series. REC can record and play WAV locally on compatible units. The website TRAINING import tab is no longer offered; offline COACH imports and exports remain available. No SD card is needed for normal play or RESULT QR.
