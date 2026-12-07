# TrapFan
**Olympic Trap Gyro Simulator**

Public project website for a low-cost, ESP32-S3-based Olympic Trap training simulator.

**Status:** Public TrapFan information site. Browser installation is not offered. The simulator firmware and its source remain private.

## Website
Live production website: https://trapfan.com/ (deployed on Vercel from main).

Legacy GitHub Pages address (may still be available): https://lit-u.github.io/trappunk/

## Pages
- Home: `index.html`
- V2 information and community contact: `install.html`
- Build: `build.html`
- Coach: `coach.html`
- FAQ: `faq.html` — 10 expandable questions, no JavaScript required
- Community: `community.html`\n- Challenge Forest: `challenge.html` — static concept preview with fictional data and interactive WORLD FOREST, MY TREE and MY PATH views

## Discussions
Enable **Settings → General → Features → Discussions** in this repository. Then the community link will open https://github.com/lit-u/trappunk/discussions.

## GitHub Pages
Open **Settings → Pages**. Choose **Deploy from a branch**, then select **main** and **/(root)** and save. All pages are static HTML/CSS, so no GitHub Actions workflow is needed.

## Source code and licensing
The public site is separate from the private firmware. No software source license has been granted for the firmware. No public firmware installation or firmware source distribution is offered.

This project is independent of the IOC and ISSF and is not an official Olympic or ISSF product.

**Artwork notice:** `assets/start-banner.webp` is the supplied START banner. `assets/holder-guide.webp` is the user-supplied English DIY cardboard-holder infographic, shown on HOME and at full size on BUILD. The old concept illustration is no longer used.

## Firmware availability

Firmware installation is not currently offered on the public website. Interested users can ask in [Discussions](https://github.com/lit-u/trappunk/discussions).

## Edit FAQ questions

Open [`faq.html`](faq.html) or the [GitHub editor](https://github.com/lit-u/trappunk/edit/main/faq.html). Find the section between `<!-- FAQ ITEMS START -->` and `<!-- FAQ ITEMS END -->`. Each question is inside `<summary>`, each answer is inside `<div class="faq-answer">`. Commit to `main` to publish the edits.
\n## Challenge Forest prototype\n\nThe challenge genealogy explorer includes WORLD MAP (country-level cross-border links), WORLD FOREST, MY TREE and MY PATH. The world map aggregates reported invitation, new-device gift, and own-device pass-on links by country, with a Europe zoom. It uses a simplified coastline derived from the public-domain Natural Earth low-resolution dataset; country points are centroids, never precise addresses.\n\nThe challenge genealogy explorer is entirely static. Sample participants and links are embedded inside `challenge.html` and labeled as **illustrative data**. Invitations and device gifts are separate fields (`invitedBy`, `giftFrom`). Independently joined players begin new trees. Browser interactions do not register real participants or accept payment. Before production, replace the demo dataset with a privacy-reviewed database and a branch/pagination API for large networks; provide consent and account/order processes separately. Delivery addresses should be handled privately, never shown in the tree.\n
## EN / LT website language

English is the default. One shared header switch stores the visitor's explicit language choice; `?lang=lt` and `?lang=en` override it. All nine public HTML pages use `assets/i18n.js`, `assets/i18n-lt.js` and `assets/i18n.css`. Update the Lithuanian dictionary when changing English website copy. The COMPETE guide keeps its paired `data-lang` content and uses the shared switch. Challenge Forest translates generated UI without changing its demo data keys. Actual device labels and embedded screen artwork retain the original language.

## Public user documentation for people and AI assistants

- [Documentation index](https://trapfan.com/docs/index.html) (browser pages; the main FAQ menu opens the quick questions, with four inner tabs: FAQ, DOCS, COACH and COMPETE).
- [Olympic Trap history and 2022–2026 international podiums, records and rankings](docs/trap-history.md), [lietuviškai](docs/trap-history-lt.md). Refresh dated snapshots from official ISSF sources and keep different final formats separate.
- [External FIRE button — advanced TFGUN guide (EN/LT)](docs/external-fire.md), [electrical diagram](docs/external-fire.svg). Applies to V2 / Rev1.1 and supported FIRE INPUT firmware; installation not physically validated.
- [llms.txt](llms.txt) (compact topic index) and [llms-full.txt](llms-full.txt) (complete plain-text bundle).
- Canonical topic sources: `docs/*.md`; matching `docs/*.html` pages are static mirrors for browser reading and search discovery.
- When a user-visible firmware or website behavior is confirmed, update the relevant Markdown, its HTML mirror, the complete bundle and status/date as applicable in the same documentation change. Do not present an untested pilot as released. No firmware code, private implementation, credentials, personal data or raw result proofs belong in public docs.

### Connect another browser (Preview only)

Profile → Connect another device → one-use QR / copy link or code. A second browser opens `/connect.html` and explicitly confirms sign-in; no email, no new participant. Pair code: 256-bit random, expires in 5 minutes, server stores only its SHA-256 digest; one pending code per participant. Linked browser credential is independent, expires after 90 days, max 10 concurrent linked browsers; primary recovery credential is never copied. Primary can revoke all linked sessions and pending codes. Linked devices can disconnect themselves. Existing browser credential is not intentionally overwritten. Participant QR, signed TFGUN result QR and profile login QR are distinct. See [Preview migration and security notes](docs/profile-connect.md).
