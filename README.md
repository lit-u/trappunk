# TrapFan
**Olympic Trap Gyro Simulator**

Public project website for a low-cost, ESP32-S3-based Olympic Trap training simulator.

**Status (2026-12-21):** Public information and restricted signed-QR profile/club service with WORLD directory, Gift Chain and offline COACH support. Browser firmware installation is not offered. The simulator firmware and its source remain private. TF COMPETE, SUPERCLUB, FAMILY, SUNS and official rankings are not released public services.

## Website
Live production website: https://trapfan.com/ (deployed on Vercel from main).

Legacy GitHub Pages address (may still be available): https://lit-u.github.io/trappunk/

## Pages
- Home: `index.html`
- V2 information and community contact: `install.html`
- Build: `build.html`
- Coach: `coach.html`
- FAQ: `faq.html` — expandable QUICK TIPS and FAQ
- WORLD / Gift Chain: `challenge.html` — public club catalogue and schematic city-level gift chain; separate fictional demo.
- Private profile: `/me`; optional public card `/@nick`; club detail `/club/slug`; `/club` redirects to WORLD CLUBS.

## Discussions
Enable **Settings → General → Features → Discussions** in this repository. Then the community link will open https://github.com/lit-u/trappunk/discussions.

## GitHub Pages
Open **Settings → Pages**. Choose **Deploy from a branch**, then select **main** and **/(root)** and save. Static pages may be viewed on GitHub Pages, but the private profile and club services require the configured production API and database on Vercel.

## Source code and licensing
The public site is separate from the private firmware. No software source license has been granted for the firmware. No public firmware installation or firmware source distribution is offered.

This project is independent of the IOC and ISSF and is not an official Olympic or ISSF product.

**Artwork notice:** `assets/start-banner.webp` is the supplied START banner. `assets/holder-guide.webp` is the user-supplied English DIY cardboard-holder infographic, shown on HOME and at full size on BUILD. The old concept illustration is no longer used.

## Firmware availability

Firmware installation is not currently offered on the public website. Interested users can ask in [Discussions](https://github.com/lit-u/trappunk/discussions).

## Edit FAQ questions

Open [`faq.html`](faq.html) or the [GitHub editor](https://github.com/lit-u/trappunk/edit/main/faq.html). Find the section between `<!-- FAQ ITEMS START -->` and `<!-- FAQ ITEMS END -->`. Each question is inside `<summary>`, each answer is inside `<div class="faq-answer">`. Commit to `main` to publish the edits.
## WORLD and Gift Chain

WORLD includes the opt-in club directory with schematic city/country map; the separate Gift Chain displays owner-reported city aggregates and a distinct fictional demo. No purchase/parcel tracking or personal address disclosure. The private profile and club features use authorized production APIs; GitHub Pages alone cannot provide these services.
## EN / LT website language

English is the default. One shared header switch stores the visitor's explicit language choice; `?lang=lt` and `?lang=en` override it. All nine public HTML pages use `assets/i18n.js`, `assets/i18n-lt.js` and `assets/i18n.css`. Update the Lithuanian dictionary when changing English website copy. The COMPETE guide keeps its paired `data-lang` content and uses the shared switch. Challenge Forest translates generated UI without changing its demo data keys. Actual device labels and embedded screen artwork retain the original language.

## Public user documentation for people and AI assistants

- [Website guide EN](docs/profiles.md) / [LT](docs/profiles-lt.md): QR profile creation, private sign-in and one-time linking, 15+ rules, MY CLUB, teams, CHAT/PM, WORLD and club statistics.

- [Documentation index](https://trapfan.com/docs/index.html) (browser pages; the main FAQ menu opens the quick questions, with four inner tabs: FAQ, DOCS, COACH and COMPETE).
- [Olympic Trap history and 2022–2026 international podiums, records and rankings](docs/trap-history.md), [lietuviškai](docs/trap-history-lt.md). Refresh dated snapshots from official ISSF sources and keep different final formats separate.
- [External FIRE button — advanced TFGUN guide (EN/LT)](docs/external-fire.md), [electrical diagram](docs/external-fire.svg). Applies to V2 / Rev1.1 and supported FIRE INPUT firmware; installation not physically validated.
- [llms.txt](llms.txt) (compact topic index) and [llms-full.txt](llms-full.txt) (complete plain-text bundle).
- Canonical topic sources: `docs/*.md`; matching `docs/*.html` pages are static mirrors for browser reading and search discovery.
- When a user-visible firmware or website behavior is confirmed, update the relevant Markdown, its HTML mirror, the complete bundle and status/date as applicable in the same documentation change. Do not present an untested pilot as released. No firmware code, private implementation, credentials, personal data or raw result proofs belong in public docs.
