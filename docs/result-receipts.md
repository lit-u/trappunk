# TFGUN result receipt → shared TRAPFAN profile

Draft, protected preview only. No firmware changes, production activation, real
pupil data or migration execution. The existing permanent TF participant record
and its recovery credential are reused. The event-local COMPETE results screen
is unchanged; this is a personal achievement view, not another player registry.

- `result.html#p=TOKEN` is the established standalone receipt route.
- `result.html` opens the same player's achievements from their existing
  browser recovery credential. `register.html` links to it.
- `result.html?demo=1` is a fully fictional, browser-memory-only demo.
- Inspect parses the canonical 98-byte TR v1 proof; key ID 0xffffffff is
  reserved for TEST and is always displayed as unauthenticated, never saved.
- Trusted results require a registered device's enabled P-256 public key.
  The server, never the browser, verifies the signature and derives the score.
- A verified result is shown before explicit confirmation of the player.
  New general-device users can choose a nickname and consent, using the
  same participant registry as registration. A school-assigned device requires
  an existing participant and operator-managed active school enrollment.
- One physical attempt (device + attempt ID) has exactly one owner even if the
  key changes. Same owner and identical signed payload retry idempotently.
  Future CHALLENGE integration must share the ownership ledger. Device proof
  establishes a result, not who shot it. Official stars are not awarded here.
- Personal bests are separated by H/C and ISSF program; latest 20 saved
  series shown. School/class membership is separate from individual records.
  No public school rankings or enrollment interface yet.
- Recovery is browser-local as in existing registration; losing the credential
  means the profile cannot be accessed through that browser. Shared phones,
  cross-device recovery, consent for minors, retention, access control,
  public ranking/privacy and abuse/rate limiting must be resolved before real
  school use. The test form is not a production consent workflow.

## Activation gate

No DB writes enabled by default. Only an explicitly authorized protected
Vercel Preview may be configured with `TF_RESULT_RECEIPTS_ENABLED=1` and an
isolated test database. Apply `db/participants.sql`, then the additive
`db/result-receipts.sql` there after approval. No actual keys or participant
data in source. Provision dedicated public device keys and synthetic enrolled
test participants first; never use firmware pilot private keys as server
trust anchors. Production remains disabled even if the flag is set.
Build and run `npm test`; exercise demo and test QR on the protected preview,
then test database migrations, concurrent claims, revocation, per-profile
history, and class membership in isolated integration tests before enabling
any real intake.

## Game-style achievement view

The result hero now shows all 25 outcomes in signed order (green first-hit,
gold second-hit, muted miss). If an older response lacks the outcome array,
the tile board is hidden, never synthesized from totals. Practice milestones
(first series, score >=20, perfect 25, four completed series / 100 targets)
are derived from the same saved profile statistics, not an additional XP
ledger, purchase, streak pressure, or official CHALLENGE stars. The demo has
fictional milestones only; unsigned pilot results never unlock badges.
Animations respect reduced-motion preferences. No change to QR encoding,
signature checks, claim rules, databases, or saved score semantics.

## Personal appearance

MASTER, PRO, FAN, FUNNY and PLAY are selectable appearance skins, not
shooting categories or age groups. PLAY is the age-neutral replacement for
the old event preview label (existing links with the old query value still
work). The browser remembers the skin by participant ID; demo preferences
are isolated. No server preference or photo upload is implemented. A
silhouette reserves a portrait slot without collecting images. Competition
history and COACH are explicitly unconnected; JSON/HTML archives are not
treated as validated scores. Changing the appearance cannot change the
receipt/category, history, record, badges or credentials.

## Avatar preference and identity

Five built-in SVG avatars can be selected when a profile is resolved. The
browser stores only an allowlisted avatar identifier per participant ID; demo
state is separate. This is a local appearance preference, not server-side
profile editing or image upload. The public participant ID does not authorize
edits: the existing high-entropy recovery credential must resolve the owner's
profile before any real server-side preferences are introduced. A private
recovery flow is needed for recognition on a new browser/device. The page
uses the existing site wordmark and the Olympic Trap simulator label.

## Database-backed profile pilot (2026-12-03)

The additive `db/profile-preferences.sql` migration follows both earlier
migrations. The same participant registry remains the source of identity.
`/me` serves the private profile; `/@handle` serves a read-only public
projection (default private, explicit opt-in). The profile's immutable ID is
not the handle and does not authorize edits. Owner edits require the same
existing recovery credential. Server preferences supersede local demos.
Only the public handle, five predefined skins/avatars, aggregate bests and
derived practice badges appear publicly. Private IDs, names, time stamps,
schools and history are never in the public response. A handle can change
without changing ownership. Production remains disabled. No school or real
participant records should be entered in this pilot. Existing device pilot
keys remain test-only, and compatibility with COACH/competition history is
not introduced by this migration.

## Private training attempt reference
Accepted QR receipts already sign the immutable hardware ID and attempt. The private API now returns `attempt` and `seriesNumber`; raw hardware stays server-side. The owner's verified history checks matching device, adjacent attempts, same H/C and nonoverlapping signed times. Personal training stars are 16/25 or 42/50 for two qualifying adjacent attempts, never official COMPETE awards. No migration or signature format change is needed. A provisioned TFG number requires a trusted registry binding, not the editable profile number.
