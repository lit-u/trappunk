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