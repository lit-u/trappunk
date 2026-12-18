-- Additive migration; apply ONLY to an explicitly authorized DB before deploying
-- the age-group profile API. Existing exact ages, IDs and results stay unchanged.
BEGIN;
ALTER TABLE public.tf_participants
  ADD COLUMN IF NOT EXISTS age_group text CHECK (age_group IN ('2+','5+','10+','15+','18+','22+','60+'));
DO $$
DECLARE r text;
BEGIN
  FOREACH r IN ARRAY ARRAY['tf_training_preview_app','tf_owner_pilot_app'] LOOP
    IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname=r) THEN
      EXECUTE format('GRANT SELECT (age_group), UPDATE (age_group) ON public.tf_participants TO %I',r);
    END IF;
  END LOOP;
END $$;
COMMIT;
