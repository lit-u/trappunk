# Profile demographics – isolated Preview (2026-12-06)

- Optional age retained; gender (female/male/unspecified), country (249 ISO alpha-2 codes), existing city. Clear with the blank option; no automatic country or gender assignment.
- Owner sees their own saved flag. A public flag and country-filter membership require both a public profile and explicit country publication consent. Age, gender, city and device serial are not in the public profile or filter payload. Changing the country in the editor clears the consent selection.
- Country search lists verified personal bests only, up to 100 grouped records; excludes school results and JSON training. Not an official competition ranking. Future event standings should snapshot the relevant classification at registration.
- Apply db/profile-demographics.sql before deploying code. This migration adds three columns with nullable/false defaults and grants only the new needed column permissions to existing runtime roles. It never writes historical records or changes registration policy. Re-running the migration replaces the earlier gender constraint; unsupported stored values cause a rollback rather than automatic data changes.
- Isolated Neon branch: profile-demographics-preview-20261206, based on the training Preview, not production.
- Vercel environment: scope DATABASE_URL (restricted Preview role, secret) and existing test feature flags TF_TRAINING_ENABLED, TF_PARTICIPANT_REGISTRATION_ENABLED, TF_RESULT_RECEIPTS_ENABLED to feature/profile-demographics-preview-20261206 only. Do not enable public registration on production.
- Run npm test. Production deployment requires explicit approval and migration/runtime tests first.

## Combined city / country picker
- One optional search field; after two letters show country-qualified suggestions, as well as country-only choices. No default country, no silent inference from existing city. Clear or use manual city + optional country selector.
- Local GeoNames index (snapshot 2026-12-06, CC BY 4.0, attribution in editor and assets/profile-cities/README.md): 63,210 distinct compatible city/country pairs, global cities of at least 5,000 population, all Lithuanian source rows and national capitals; not every small settlement. Names use the existing 20-character ASCII-compatible card format; no truncation.
- Only the first-character static bucket is fetched from the same origin; the query, recovery credential and location are not sent to GeoNames or any other party. No paid API. No new DB migration, no registration or TF COMPETE changes.
