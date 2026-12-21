-- Additive, defaults off for all existing profiles. No data backfill.
BEGIN;
ALTER TABLE public.tf_profile_preferences
 ADD COLUMN IF NOT EXISTS share_history boolean NOT NULL DEFAULT false,
 ADD COLUMN IF NOT EXISTS share_charts boolean NOT NULL DEFAULT false;
GRANT SELECT (share_history,share_charts), INSERT (share_history,share_charts), UPDATE (share_history,share_charts)
 ON public.tf_profile_preferences TO tf_owner_pilot_app;
-- Also clear opt-ins when the older client or youth withdrawal disables visibility.
CREATE OR REPLACE FUNCTION public.tf_clear_public_sports_consent()
RETURNS trigger LANGUAGE plpgsql SET search_path = pg_catalog, public AS $
BEGIN
 IF NOT NEW.is_public THEN
  NEW.share_history := false;
  NEW.share_charts := false;
 END IF;
 RETURN NEW;
END;
$;
CREATE OR REPLACE TRIGGER tf_clear_public_sports_consent
 BEFORE INSERT OR UPDATE OF is_public, share_history, share_charts ON public.tf_profile_preferences
 FOR EACH ROW EXECUTE FUNCTION public.tf_clear_public_sports_consent();
COMMIT;
