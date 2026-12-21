-- Additive, defaults off for all existing profiles. No data backfill.
BEGIN;
ALTER TABLE public.tf_profile_preferences
 ADD COLUMN IF NOT EXISTS share_history boolean NOT NULL DEFAULT false,
 ADD COLUMN IF NOT EXISTS share_charts boolean NOT NULL DEFAULT false;
GRANT SELECT (share_history,share_charts), INSERT (share_history,share_charts), UPDATE (share_history,share_charts)
 ON public.tf_profile_preferences TO tf_owner_pilot_app;
COMMIT;
