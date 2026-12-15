# ADMIN access foundation (Preview only)

This development branch adds a generic static ADMIN shell and protected session endpoint. It does NOT install firmware, deliver binaries, register devices or release updates. The static shell contains no restricted data; all future privileged API operations must independently call the server authorization helper with current configuration and session.

Required isolated Preview configuration (never copy Production credentials or DB):
- VERCEL_ENV=preview (platform provided), TF_ADMIN_ENABLED=1
- DATABASE_URL for dedicated test database, with existing participant schema and db/admin-auth-preview.sql applied
- TF_ADMIN_ID and TF_ADMIN_ROOT_HASH matching one synthetic primary participant; only the hash is configured, not the recovery token
- TF_ADMIN_ORIGIN exact HTTPS Preview origin
- Preview access restriction and platform rate limiting for /api/admin-session must be configured and verified before enabling the flag.

The same-browser profile key is used only on deliberate login. One randomly generated 15-minute admin session per owner, stored as hash server-side. HttpOnly Secure SameSite=Strict cookie. Logout deletes session. Config changes/owner credential mismatch deny authorization. Production always fails closed. No linked session, nickname, client role or public handle grant access.

Tests: npm test. Then real isolated DB/browser login, ordinary user denial, missing config, cross-origin/direct API denial, expiry and logout revocation. No actual firmware or secrets in this repository. Before enabling INSTALL, require separate authorization for sensitive operations and authenticated package delivery. Production rollout requires separate owner approval.
## Runtime report registry check

`/admin/install` accepts the local standalone runtime INSTALL JSON report; only MAC, key ID, public DER and SHA256 are sent to `/api/admin-install-check`. Set `TF_ADMIN_INSTALL_CHECK=1` only in the isolated authorized Preview environment, with result-receipts tables available and rate limiting on this endpoint as well. The server independently validates canonical P-256 SPKI, recomputes the digest, verifies the live admin session, and reads the registry in a repeatable-read read-only transaction. It returns EXACT_ACTIVE_KEY, UNREGISTERED or CONFLICT. Disabled devices/keys, school bindings, other keys on the same MAC or the same DER on a different MAC fail closed. No insertion, update, reactivation or enrollment is allowed. A match does not prove possession of a private key or attest a firmware build. Before write authorization, implement explicit number reservation, fresh device challenge-response, step-up authentication and transaction-safe unique ownership. Test with synthetic keys and isolated DB, including session denial, flag off and production fail-closed. No Production activation.

## Installation proof wire contract (development)

`lib/install-proof.cjs` defines a domain-separated ASCII message, with no trailing newline or NUL:

`TRAPFAN-INSTALL-PROOF-V1:<MAC uppercase 12 hex>:<TFG number 9 decimal digits, zero padded>:<key ID uppercase 8 hex>:<random nonce uppercase 64 hex>`

Use SHA-256/ECDSA P-256 with 64-byte raw r||s signature (128 lowercase hex digits). Key DER is the existing durable QR public SPKI; verifier recomputes full SHA-256 and key ID. The device must build the message from its own immutable hardware identity, provisioned number and existing durable key, never accept an arbitrary message to sign. A host/server supplies only the nonce. This is separate from signed-result receipts. No private key leaves the device.

The pure verifier does not establish freshness or authorize enrollment by itself. A future endpoint must issue a cryptographically random challenge only for a server-reserved number/MAC and exact DER, bind it to a current authorized admin session and explicit step-up, expire it, atomically consume it with registration and refuse conflicting or previously disabled identities. Registry schema currently does not store a unique TFG number; a serial ledger with verified legacy mapping is a prerequisite. Do not treat client report or a valid signature over an arbitrary supplied nonce as a registry authorization. Firmware signing command, durable challenge storage, registration transaction and physical E2E are not implemented yet.

## Enrollment transaction candidate (disabled by default)

Apply `db/admin-install-preview.sql` only to a dedicated isolated Preview database after existing participants, admin sessions and result registry schema. Audit all numbers already assigned, including devices absent from the result registry and offline devices; manually populate verified legacy mappings with `state='LEGACY'` and `registered_at` set. No number is inferred from participant profiles. TFG000 is excluded. No automatic release/reassignment of reserved numbers. An interrupted install may leave a permanent reservation; resume only with the same MAC and number after inspection. The SQL migration intentionally fails on repeated application rather than silently accepting a different existing schema.

`POST /api/admin-install-enroll` requires the existing current Preview admin session, exact origin, JSON, `TF_ADMIN_INSTALL_WRITE=1`, `TF_ADMIN_INSTALL_LEDGER_READY=1`, and `TF_ADMIN_INSTALL_STEPUP_HASH` for a separate random 32-byte lowercase hex credential distinct from the profile recovery credential. Do not put that credential in Git, logs, localStorage or chat. Set flags only after verifying isolated DB, complete number audit, restricted access and rate limiting on this endpoint. Neither flag is enabled by this code.

- `reserve`: action, hardware (uppercase MAC), number (integer), stepUp. Reserve before TFGSET; same existing reservation is idempotent, different number or MAC is refused.
- `challenge`: action, hardware, number, keyId, publicDer, sha256, stepUp. Requires the exact reservation and absent registry record/key. Returns 5-minute nonce, invalidating a prior outstanding nonce for that device.
- `complete`: action, nonce, signature (128 lowercase hex), stepUp. Checks nonce belongs to current session, is fresh and unconsumed; verifies signature over stored context. In one transaction consumes nonce, inserts enabled standalone device and key, marks permanent number registered. Conflict, missing ledger, expired session or any failed insert roll back. Never reactivates existing devices or changes their keys. Returns REGISTERED, proofOfPossession true, installComplete false (other installation checks remain separate).

The global table lock is a deliberately conservative Preview choice, not a production scaling claim. It serializes concurrent enrollment and registry writes during a transaction, but any future independent registry writer must also honor the ledger and DER uniqueness invariant. Existing devices are not automatically enrolled via this endpoint; verified legacy mapping and a separate re-verification path are required. No UI write controls yet. Synthetic tests in tests/install-enrollment.test.cjs cover mocked SQL behavior, not real PostgreSQL locking, rollback or migrations. Run npm test, then isolated DB/browser E2E including forced rollback and simultaneous duplicate reservations before enabling. No Production activation.
