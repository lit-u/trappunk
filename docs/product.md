# TrapFan product and availability

Updated: 2026-12-21. Language: English. Scope: public user support, including development pilots; not a firmware release announcement.

## What are the devices?

- **TrapFanGun**, abbreviated **TFGUN** or **TF GUN**: handheld standalone gyroscope-controlled virtual sports simulator. A touchscreen and motion sensor control what you see and the virtual actions. Three games: TRAP (virtual clays), MOSQUITO and FLY. Nothing is physically fired; no ammunition or real firearm is needed.
- **TF COMPETE**: Planned competition controller; still in development and not yet available.
- **TrapFan COACH**: review and analysis of simulated sessions, including an offline browser document exported from TF GUN. 
- **TF LIVE**: optional computer/TV or online spectators' view, in development.
- **TRAINING** on TF GUN HOME refers to the standalone software profile. Within TRAP, TRAINING can also mean a specific practice drill. A normal completed 25-target series in the standalone profile differs from a directional drill.

## Product facts

TF GUN uses a 3.49-inch 640 × 172 IPS touchscreen, dual-core ESP32-S3 and six-axis inertial motion sensor. Prepared units arrive with software already installed. No PC, phone, account, internet or microSD card is required for normal standalone play. The optional card stores files when the relevant export or recording feature is available. The card is not included in the announced €99 package (device, battery, cardboard holder); shipping is extra. Checkout is not open as of this documentation date. Non-binding purchase enquiries are welcome at info@trapfan.com; no orders or payments are accepted yet. See [BUY DEVICE](https://trapfan.com/order.html) for current terms. Do not promise delivery, price permanence, warranty terms, availability or compatibility with unrelated boards.

TrapFan is an independent simulator project, not affiliated with IOC or ISSF. Simulator scores and sensor measurements are not certified sporting results, medical assessments or validated measurements of real-world ability. The long-term goal is comparable simulated competition settings; no claim that all hardware or firmware versions are already equivalent.

## Feature status

| Feature | Status on 2026-12-21 |
| --- | --- |
| TF GUN standalone TRAP, FLY, MOSQUITO, motion control, touchscreen virtual FIRE | Standalone V1 candidate physically tested; exact UI varies by installed build |
| Local results, COACH microSD HTML/JSON, USB read-only access, screenshot, audio recording and voice PULL | Tested in development; specific exports/recording require supported firmware and SD |
| TF GUN single-series RESULT QR | Signed single-series QR and restricted production profile claiming available for registered compatible units; legacy QR remains supported |
| TF GUN persistent clock, local two-second OFF, idle shutdown | Development versions; check actual controls and status. Battery charging behavior, run time and low-battery cutoff still require verification |
| Private QR profiles, optional public player cards, clubs, WORLD, Gift Chain | Restricted production service; age and feature scope apply. See [website guide](https://trapfan.com/docs/profiles.md) |
| Public event scoreboard online sync, SCHOOL CUP/SUPERCLUB, FAMILY, SUNS, official CHALLENGE/TF COMPETE | Not launched as public services |

Firmware is private. There is no public source release, public firmware installer, flashing instructions or code in this user documentation. If a button is missing, verify installed version rather than assuming it is broken; the hardware in a pilot may differ from released hardware. Do not instruct users to bypass scoring or overwrite device data.

## Where to go next

- [TF GUN controls and first use](https://trapfan.com/docs/tfgun.md)
- [COACH, exports and storage](https://trapfan.com/docs/coach-storage.md)
- [Scores, stars, QR and sharing](https://trapfan.com/docs/results-qr.md)
- [Troubleshooting](https://trapfan.com/docs/troubleshooting.md)

The December standalone candidate deliberately disables COMPETE (a grey placeholder may remain). NEW PLAYER and local series numbering, SETTINGS volume, and optional QR series labels depend on installed revision. Public INSTALL/UPDATE is not offered. See [website profiles and clubs](https://trapfan.com/docs/profiles.md).
