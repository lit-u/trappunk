-- Isolated Preview only. Explicit ranking consent, independent of public profile.
BEGIN;
ALTER TABLE public.tf_profile_preferences ADD COLUMN IF NOT EXISTS charts_public boolean NOT NULL DEFAULT false;
CREATE OR REPLACE FUNCTION public.tf_charts_reset_private() RETURNS trigger LANGUAGE plpgsql SET search_path=pg_catalog,public AS $$
BEGIN
  IF NOT NEW.is_public OR NEW.handle IS NULL THEN NEW.charts_public:=false; END IF;
  RETURN NEW;
END $$;
CREATE OR REPLACE TRIGGER tf_charts_reset_private BEFORE INSERT OR UPDATE ON public.tf_profile_preferences
FOR EACH ROW EXECUTE FUNCTION public.tf_charts_reset_private();
CREATE OR REPLACE FUNCTION public.tf_charts_reset_age() RETURNS trigger LANGUAGE plpgsql SET search_path=pg_catalog,public AS $$
BEGIN
  IF NEW.age_group IS NULL OR NEW.age_group NOT IN ('18+','22+','60+') OR (NEW.age IS NOT NULL AND NEW.age<18) THEN
    UPDATE public.tf_profile_preferences SET charts_public=false WHERE participant_id=NEW.id AND charts_public;
  END IF;
  RETURN NEW;
END $$;
CREATE OR REPLACE TRIGGER tf_charts_reset_age AFTER UPDATE OF age,age_group ON public.tf_participants
FOR EACH ROW EXECUTE FUNCTION public.tf_charts_reset_age();
DO $$ BEGIN
  IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname='tf_training_preview_app') THEN
    GRANT SELECT (charts_public), UPDATE (charts_public) ON public.tf_profile_preferences TO tf_training_preview_app;
  END IF;
END $$;
COMMIT;
