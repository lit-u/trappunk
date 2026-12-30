# AUTOMATIC INSTALL / ADMIN — isolated Preview

Status: implementation candidate, not Production, not physically verified. Uses the pinned common V1.1 firmware 9abfd218dc5ab8e758be86ef615301d69f3485f4. Trainer client: release/tfgun-v1.1-universal-install, commit 912599c7222a09093f5422187a63688af23d2daa.

Fresh board only: factory battery touch check, package/ROM MAC/geometry check, reserve serial/MAC before erase, flash + verify, TFGSET/TIMESET/QRKEY, operator-confirmed RESET/readback, save local report, server-issued QRPROOF nonce, atomic registry and inventory registration. No read/backup of factory firmware. Existing registered or retired MAC/serial conflicts must fail. Local report remains intact; if enrollment failed, --resume-admin reads the matching report and verifies the physical key without erase. A lost completion reply can be recovered as REGISTERED only for the exact existing active device and key. Battery gameplay and actual QR claim are PENDING, not automatic QA PASS.

## Gates (do not enable on Production)
- Only an isolated synthetic Preview database; existing result registry and series_serial migration must be present. Apply db/automatic-install-preview.sql there only. Audit all numbers including offline and legacy devices; the explicit ledger-ready flag is an operator assertion, not an automatic audit. Reserve those numbers before activation. No personal data in fixtures.
- TF_AUTO_INSTALL_DB_URL: dedicated restricted Preview DB connection, not main DATABASE_URL. Distinct URL text alone cannot prove database isolation; independently verify the target and privileges.
- TF_AUTO_INSTALL_ENABLED=1 and TF_AUTO_INSTALL_LEDGER_READY=1 only after synthetic tests and audit.
- TF_AUTO_INSTALL_MANIFEST_SHA: exact verified manifest file SHA-256.
- TF_AUTO_INSTALL_TOKEN_HASH and TF_AUTO_VIEW_TOKEN_HASH: SHA-256 of separate random 32-byte lowercase hex credentials (ASCII hex string). Enter credentials interactively; never place them in Git, command line, logs or chat. No recovery token or DB password on installer. Configure Preview protection compatible with CLI and rate limiting; no public access. TF_AUTO_INSTALL_ORIGIN: exact Preview HTTPS origin.
- ADMIN view is /admin-automatic-preview.html, read-only, scoped view credential, no persistent browser storage. Installer credential cannot list, viewer cannot write.
- No Production deployment, live schema migrations or registry writes until independently tested and owner authorized. Production use requires reviewing token lifetime/revocation, admin auth integration, existing reservations, DB role grants, Vercel routing/function count and isolation. This is not a production-ready auth design.

## Tests before hardware
Run node --test tests/automatic-install.test.cjs and npm test. Then real isolated PostgreSQL tests: reserve same pair, conflicting MAC/serial, retired MAC, wrong manifest/key/signature/nonce, expiration, concurrent duplicates, forced transaction failure and retry, lost reply, token separation, fail-closed Production, private ADMIN listing. Verify that no registration can change existing records or falsely report real QR QA. Run Python syntax check for the pinned installer, then synthetic client/protocol tests. No physical flash until those gates pass. No automatic release of reserved numbers after interruption.

## CLI (after verified Preview)
Use verified Preview origin with --admin-preview-url, never a user-provided arbitrary host. For recovery use --resume-admin without --flash-fresh; do not erase again. Actual USB hardware RESET remains a physical operator action. Local-only installer option remains available for existing manual workflow, not an end-to-end ADMIN pass.
