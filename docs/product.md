# TrapFan product and availability

Updated: 2026-12-03. Language: English. Scope: public user support, including development pilots; not a firmware release announcement.

## What are the devices?

- **TrapFanGun**, abbreviated **TFGUN** or **TF GUN**: handheld standalone gyroscope-controlled virtual sports simulator. A touchscreen and motion sensor control what you see and the virtual actions. Three games: TRAP (virtual clays), MOSQUITO and FLY. Nothing is physically fired; no ammunition or real firearm is needed.
- **TF COMPETE**, also written TFCOMPETE or TFCompete: separate touchscreen event controller for registration, group allocation, compatible TF GUN assignments and virtual competition scoring. It has a camera on the development unit for player QR and optional portraits, and separate local microSD storage.
- **TrapFan COACH**: review and analysis of simulated sessions, including an offline browser document exported from TF GUN. It is not TF COMPETE.
- **TF LIVE**: optional computer/TV or online spectators' view, in development; not required for the demonstrated one-controller, one-TF GUN local competition pilot.
- **TRAINING** on TF GUN HOME refers to the standalone software profile. Within TRAP, TRAINING can also mean a specific practice drill. A normal completed 25-target series in the standalone profile differs from a directional drill.

## Product facts

TF GUN uses a 3.49-inch 640 × 172 IPS touchscreen, dual-core ESP32-S3 and six-axis inertial motion sensor. Prepared units arrive with software already installed. No PC, phone, account, internet or microSD card is required for normal standalone play. The optional card stores files when the relevant export or recording feature is available. The card is not included in the announced €99 package (device, battery, cardboard holder); shipping is extra. Checkout is not open as of this documentation date. See [BUY DEVICE](https://trapfan.com/order.html) for current terms. Do not promise delivery, price permanence, warranty terms, availability or compatibility with unrelated boards. TF COMPETE price and final package are not confirmed here.

TrapFan is an independent simulator project, not affiliated with IOC or ISSF. Simulator scores and sensor measurements are not certified sporting results, medical assessments or validated measurements of real-world ability. The long-term goal is comparable simulated competition settings; no claim that all hardware or firmware versions are already equivalent.

## Feature status

| Feature | Status on 2026-12-03 |
| --- | --- |
| TF GUN standalone TRAP, FLY, MOSQUITO, motion control, touchscreen virtual FIRE | Established development functionality; exact UI varies by build |
| Local results, COACH microSD HTML/JSON, USB read-only access, screenshot, audio recording and voice PULL | Tested in development; specific exports/recording require supported firmware and SD |
| TRAINING ↔ COMPETE profiles | Tested; compatible prepared devices required |
| TF COMPETE registration, saved groups, player assignment, READY, START SERIES, repeated 25-target series, EVENT COMPLETE and local results | Demonstrated with one paired TF GUN, including sharing the device sequentially among players; not a commercial release or multi-gun stress test |
| TF COMPETE camera and QR registration | Development functionality; scan success depends on readable code and conditions |
| TF COMPETE Wi-Fi TEST and clock synchronization | Tested in a configured pilot; not evidence of live online results publishing |
| TF GUN single-series RESULT QR | Prototype: real display-to-phone QR scan and signature tested; latest direct button flow and production claiming are not yet fully verified |
| TF GUN persistent clock, local two-second OFF, idle shutdown | Development versions; check actual controls and status. Battery charging behavior, run time and low-battery cutoff still require verification |
| Public event scoreboard online sync, personal online profiles, SCHOOL CUP, verified CHALLENGE QR | In development, not available as a production service |
| Multiple simultaneously active TF GUNs, tournament-scale operation, 25+25 turn, automated TV/LIVE | Not established by the one-device pilot |

Firmware is private. There is no public source release, public firmware installer, flashing instructions or code in this user documentation. If a button is missing, verify installed version rather than assuming it is broken; the hardware in a pilot may differ from released hardware. Do not instruct users to bypass scoring or overwrite device data.

## Where to go next

- [TF GUN controls and first use](https://trapfan.com/docs/tfgun.md)
- [COACH, exports and storage](https://trapfan.com/docs/coach-storage.md)
- [TF COMPETE event workflow](https://trapfan.com/docs/tf-compete.md)
- [Scores, stars, QR and sharing](https://trapfan.com/docs/results-qr.md)
- [Troubleshooting](https://trapfan.com/docs/troubleshooting.md)
