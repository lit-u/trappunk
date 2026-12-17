-- Draft only. Apply to an explicitly isolated Preview DB after review, never to Production by default.
-- Existing public profiles do NOT consent automatically. Consent UI and authenticated write/revoke are separate pending tasks.
BEGIN;
ALTER TABLE public.tf_profile_preferences ADD COLUMN IF NOT EXISTS charts_public boolean NOT NULL DEFAULT false;
COMMIT;
