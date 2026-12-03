-- Additive, preview-only migration AFTER db/participants.sql. No data inserted.
-- The SAME participant registry is used by COMPETE and standalone results.
CREATE TABLE IF NOT EXISTS public.tf_result_devices (
  device text PRIMARY KEY CHECK (device ~ '^[0-9a-f]{12}$' AND device<>'000000000000'),
  school_id text CHECK (school_id IS NULL OR school_id ~ '^[a-z0-9-]{1,48}$'),
  enabled boolean NOT NULL DEFAULT false
);
CREATE TABLE IF NOT EXISTS public.tf_result_keys (
  device text NOT NULL REFERENCES public.tf_result_devices(device),
  key_id bigint NOT NULL CHECK (key_id BETWEEN 1 AND 4294967294),
  public_der bytea NOT NULL CHECK (octet_length(public_der)=91),
  enabled boolean NOT NULL DEFAULT false,
  PRIMARY KEY(device,key_id)
);
-- Operator-assigned only, never created by scanning a code.
CREATE TABLE IF NOT EXISTS public.tf_school_enrollment (
  participant_id integer NOT NULL REFERENCES public.tf_participants(id),
  school_id text NOT NULL CHECK (school_id ~ '^[a-z0-9-]{1,48}$'),
  class_code text NOT NULL CHECK (class_code ~ '^(1[0-2]|[1-9])[A-Z]?$'),
  active boolean NOT NULL DEFAULT false,
  PRIMARY KEY(participant_id,school_id)
);
-- Stable physical attempt identity across key rotation, schools and QR kinds.
-- Future Challenge support MUST use this same ownership ledger, not a second table.
CREATE TABLE IF NOT EXISTS public.tf_attempt_owners (
  device text NOT NULL REFERENCES public.tf_result_devices(device),
  attempt bigint NOT NULL CHECK (attempt BETWEEN 1 AND 4294967295),
  participant_id integer NOT NULL REFERENCES public.tf_participants(id),
  school_id text,
  class_code text,
  proof_id text NOT NULL CHECK (proof_id ~ '^[0-9a-f]{64}$'),
  h smallint NOT NULL CHECK (h BETWEEN 1 AND 3),
  c smallint NOT NULL CHECK (c BETWEEN 1 AND 2),
  program smallint NOT NULL CHECK (program BETWEEN 1 AND 10),
  first_hits smallint NOT NULL CHECK (first_hits BETWEEN 0 AND 25),
  second_hits smallint NOT NULL CHECK (second_hits BETWEEN 0 AND 25),
  score smallint NOT NULL CHECK (score BETWEEN 0 AND 25 AND score=first_hits+second_hits),
  started_utc bigint NOT NULL CHECK (started_utc BETWEEN 1 AND 4294967295),
  ended_utc bigint NOT NULL CHECK (ended_utc BETWEEN 1 AND 4294967295 AND ended_utc>started_utc),
  outcomes smallint[] NOT NULL CHECK (cardinality(outcomes)=25 AND array_position(outcomes,NULL) IS NULL AND outcomes <@ ARRAY[1,2,3]::smallint[]),
  claimed_at timestamptz NOT NULL DEFAULT now(),
  CHECK ((school_id IS NULL) = (class_code IS NULL)),
  PRIMARY KEY(device,attempt)
);
CREATE INDEX IF NOT EXISTS tf_attempt_owners_player_history ON public.tf_attempt_owners(participant_id,claimed_at DESC);
