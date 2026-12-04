-- Additive, isolated from signed receipts/rankings. Run only on approved environment.
CREATE TABLE IF NOT EXISTS public.tf_training_series (
 participant_id integer NOT NULL REFERENCES public.tf_participants(id),
 fingerprint text NOT NULL CHECK(fingerprint ~ '^[0-9a-f]{64}$'),
 h smallint NOT NULL CHECK(h BETWEEN 1 AND 3),
 c smallint NOT NULL CHECK(c BETWEEN 1 AND 2),
 program smallint NOT NULL CHECK(program BETWEEN 1 AND 10),
 outcomes smallint[] NOT NULL CHECK(cardinality(outcomes)=25 AND array_position(outcomes,NULL) IS NULL AND outcomes <@ ARRAY[1,2,3]::smallint[]),
 day date,
 ended_at timestamptz,
 imported_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(participant_id,fingerprint)
);
ALTER TABLE public.tf_training_series ADD COLUMN IF NOT EXISTS ended_at timestamptz;
CREATE TABLE IF NOT EXISTS public.tf_training_visibility (
 participant_id integer PRIMARY KEY REFERENCES public.tf_participants(id),
 is_public boolean NOT NULL DEFAULT false
);
-- Existing production role needs only these grants after approved migration.
DO $$ BEGIN
 IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname='tf_owner_pilot_app') THEN
  GRANT SELECT(outcomes) ON public.tf_attempt_owners TO tf_owner_pilot_app;
  GRANT SELECT, INSERT ON public.tf_training_series TO tf_owner_pilot_app;
  GRANT SELECT, INSERT, UPDATE(is_public) ON public.tf_training_visibility TO tf_owner_pilot_app;
 END IF;
END $$;
