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

## Records & event Preview (development only)

This isolated branch adds `/records` and the reusable `/events/:slug` template (including `/events/palanga-pool-demo`). All rows and events are fictional; no API, database or participant data is used by these pages. The registry in `assets/records-model.js` is developer/owner managed, not a participant creation feature. World QR, events, schools and official TF COMPETE contexts must remain separate; this demo does not assign, store or validate real event QR results. MASTER/PRO/FAN/FUNNY and location/consented demographic filters may be combined. FAN and FUNNY offer a conditional smaller/larger clay choice (C1/C2); underlying H/C and event divisions remain separate. NOTFORMAL :) WORLD RECORDS ranks by the historical best sum of 8 chronological consecutive submitted verified QR series (200 clays) per exact H/C, never by the top 8 individual scores or the last 8 alone. Later chronological series can only improve the best. This static demo recomputes from its fixture history; production must persist the confirmed high-water record and define late/offline uploads and invalidated series before connecting live data. Under 8 or unverifiable chronology has no rank. Nick details and HIT chart show the winning block, AVG/SER. refer to all submitted series. Unsubmitted physical attempts cannot be detected; this is a voluntary-upload record, not official event verification. Event, school and TF COMPETE demos retain their existing 25-target presentation; actual event rules remain a separate decision. Result dates are retained but no year filter is shown. ISSF program is retained as technical result metadata but does not split/filter these demo rankings. Official TF COMPETE rules are not changed. Equal ranks share a place.

The profile editor now uses an optional age group (2+, 5+, 10+, 15+, 18+, 22+, 60+), not precise numeric age. Existing legacy ages are not inferred into groups or changed by the new editor; age group is private and may be cleared. The additive `db/profile-age-groups.sql` migration must be reviewed/applied to an explicitly authorized DB before enabling the connected profile API. Registration gates, legacy registration/lookup contracts, existing IDs and results remain unchanged. No real demographic ranking without separate consent and safeguards for children. Production deployment requires owner approval.

### Team divisions (Preview only)

`/records?scope=teams` adds Team x2 / Team x3 / Team x5 (400 / 600 / 1000 targets). A fixed fictional team roster in `assets/records-teams.js` references the same public demo participants as NOTFORMAL :) WORLD RECORDS. Each exact H/C division sums the members' best submitted eight-series records, no rank until every member qualifies; team size divisions never mix. Filtering by team-declared country/city does not trim the roster or infer members' private data. No member age/gender team filters until separate team division rules are agreed. The roster registry is developer/administrator managed, with unique membership per context and size, no participant-create interface. A changed roster must receive a new team identity. All names, scores and memberships are synthetic; future real membership requires explicit consent and server-side validation, authorization and durable records.

The individual event/school template offers a TEAMS switch on configured event pages (`/events/palanga-pool-demo?entry=teams`, `/events/school-cup-demo?entry=teams`). Its administrator-set demo rule counts the first chronological assigned series per member (50/75/125 targets), rather than individual world records. Event-specific scores may never be reused from another context. Official TF COMPETE is unchanged. No real event attribution or team-record ranking against the database is implemented. The new private team membership system described below is separate from these static rankings.

The intentionally playful label **NOTFORMAL :) WORLD RECORDS** denotes unofficial standalone submitted QR rankings (including the separate unofficial TEAMS view), not world records established in live competition. **COMPETE · WORLD RECORDS** is reserved for the live TF COMPETE competition context. The latter remains fictional demo data until official event rules and real result verification are implemented. Display labels only; URLs, scopes, scoring and registration are unchanged.

### Connect another browser (Preview only)

Profile → Connect another device → one-use QR / copy link or code. A second browser opens `/connect.html` and explicitly confirms sign-in; no email, no new participant. Pair code: 256-bit random, expires in 5 minutes, server stores only its SHA-256 digest; one pending code per participant. Linked browser credential is independent, expires after 90 days, max 10 concurrent linked browsers; primary recovery credential is never copied. Primary can revoke all linked sessions and pending codes. Linked devices can disconnect themselves. Existing browser credential is not intentionally overwritten. Participant QR, signed TFGUN result QR and profile login QR are distinct. See [Preview migration and security notes](docs/profile-connect.md).

## Private TEAMS & MESSAGES — isolated Preview

The three original profile tabs remain first. Compact MESSAGES and TEAMS links sit below the selected tab content; only an envelope with a badge appears next to Nick when unread messages or invitations exist. The envelope opens and scrolls to the same lower panel, not a second inbox. The demo has fictional selectable roles, is entirely in memory and never posts to an API. It supports administrator and member trial flows. Real access uses the existing recovery credential or linked browser session; the administrative allowlist is configured on the server and requires the primary recovery credential.

- Administrators create Team x2/Team x3/Team x5, invite exact participant IDs, send individual support messages, one-to-all announcements and 15+ event invitations, review reported messages and suspend team/PM chat. Teams become active only when every required member accepts. One active/accepted team per size; leaving archives the immutable roster rather than moving its historical identity. Private membership is not published to rankings.
- All groups (including unspecified) receive announcements and have the private support channel. 10+ can use moderated active team channels. 15+ may receive admin event invitations. 18+ may opt into PM only when the separate PM feature flag is enabled; both participants must opt in and the receiver must accept a contact request. Age is self-declared, not verified, so PM flag stays off for any actual deployment until owner/safety review. No participant discovery directory, unsolicited peer messages, peer media or external links; basic contact-detail filter is not a guarantee. Reports, blocking, chat suspension and admin team moderation are implemented. Private PM is not in the admin inbox unless reported.
- API is preview-only and fail-closed: requires `TF_COMMUNITY_ENABLED=1`, existing result/training flags, a dedicated isolated `DATABASE_URL`, and `TF_COMMUNITY_ADMIN_ID` for administrator operations. For linked devices enable the existing connect feature with its migration. `TF_COMMUNITY_PM_ENABLED` is separate and disabled by default. Never copy Production secrets/flags. Set per-branch configuration only after explicitly authorizing the connection.
- Apply `db/profile-age-groups.sql`, `db/profile-connect-preview.sql` as required, then `db/community-preview.sql` in the authorized Preview branch. The migration is additive. Messages, reads, contacts, teams, blocks, reports and suspensions are separate private tables. Runtime receives only required new grants. No participant ID/result update privileges. SQL parameter binding, same-origin POST, no-store, exact recovery/session auth, explicit server-side policy. A small-preview transaction advisory lock serializes roster/consent transitions. Existing QR and training results are unaffected.
- Before any live launch: verify actual multi-browser send/reload/response on isolated DB; rate-limit this endpoint (30/IP/min with suitable abuse controls); define message retention, deletion/withdrawal and moderation procedures, review child safety and profile consent; load/pagination/concurrency review. No real ranking aggregation, event attribution, background push, or unrestricted PM. No public registration or Production promotion by this change.

### Private QR series references
Verified QR inspect/claim and the owner's history expose the already signed durable attempt as `attempt` and zero-padded `seriesNumber` (e.g. `000127`). The server checks same immutable hardware, participant, H/C and adjacent attempt counters for `consecutivePrevious`; raw hardware IDs remain private. The device registry currently does not bind provisioned TFG labels, so no editable profile `gun_serial` is used as receipt origin. Personal training stars in private receipt history retain 16/25 for one star, 42/50 for two qualifying adjacent attempts; these are not official COMPETE awards. No QR payload, receipt IDs, database schema, access grants, official awards or public result projection changes. An adjacent receipt is not proof of the shooter's identity.
