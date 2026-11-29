# TF COMPETE manual web sync — preview only

Operator shares the unlisted event URL `/results.html#<16-hex-code>` once. Spectators refresh automatically every 30 seconds. Score-only sync is the default; generated 64x64 three-tone portraits may be sent separately with consent. Never send raw camera frames or upload without participant consent. Display only names, event numbers, participant-provided city (when available and understood to be displayed), scores and optional avatars; permanent IDs are server-side matching keys, not public identifiers. The unlisted URL is a bearer-like viewing secret, not authenticated access; anyone with the link may share it. No public directory.

POST /api/compete-sync accepts JSON version 1 authenticated using a private random secret (`Authorization: Bearer ...`); device must verify HTTPS certificates. Returns compact JSON `{"code":"0123456789abcdef"}`; repeated sync for the same event returns the same view code. Confirmed series scores cannot be rewritten or removed. Unfinished series are null, not zero. The server preserves portraits on score-only updates; explicit null clears one. Optional city comes from the existing player card (slot 3, at most 20 ASCII characters); older clients that omit city keep the stored value, a verified blank city sends null and clears it. No age, address, country or private identifier is displayed. No database schema migration is necessary. New events have different immutable IDs. No update to SD is required for successful or failed sync.

## Preview setup / verification
- Dedicated Neon database `trapfan-compete`: schema applied, preview credentials isolated on this branch. Never run on unrelated projects. Actual HTTP POST/device trial pending.
- Set preview-only DATABASE_URL (TLS), TF_COMPETE_SYNC_TOKEN (random >=32 characters) on Vercel; do not commit credentials.
- Verify the preview URL and certificate chain, with synthetic test event only.
- `npm install` then `npm test`. Vercel static site must remain served from repo root; verify preview static assets and existing routes.
- Test 2 players / 2 series, scores 25,24,0,null, retry, additions, rejection of regression, avatar identical, absent portrait privacy, new event isolation, mobile page. End-to-end DB and device radio switching require bench validation before enabling upload.
- Before real competition publication: agree consent, retention, access revocation and per-organizer credentials. This is single trusted operator preview only; no public listing, production deploy or admin access yet.
