# Profile demographics – isolated Preview (2026-12-06)

- Optional age retained; gender (female/male/other/unspecified), country (249 ISO alpha-2 codes), existing city. Clear with the blank option; no automatic country or gender assignment.
- Owner sees their own saved flag. A public flag and country-filter membership require both a public profile and explicit country publication consent. Age, gender, city and device serial are not in the public profile or filter payload. Changing the country in the editor clears the consent selection.
- Country search lists verified personal bests only, up to 100 grouped records; excludes school results and JSON training. Not an official competition ranking. Future event standings should snapshot the relevant classification at registration.
- Apply db/profile-demographics.sql before deploying code. This migration adds three columns with nullable/false defaults and grants only the new needed column permissions to existing runtime roles. It never writes historical records or changes registration policy.
- Isolated Neon branch: profile-demographics-preview-20261206, based on the training Preview, not production.
- Vercel environment: scope DATABASE_URL (restricted Preview role, secret) and existing test feature flags TF_TRAINING_ENABLED, TF_PARTICIPANT_REGISTRATION_ENABLED, TF_RESULT_RECEIPTS_ENABLED to feature/profile-demographics-preview-20261206 only. Do not enable public registration on production.
- Run npm test. Production deployment requires explicit approval and migration/runtime tests first.
