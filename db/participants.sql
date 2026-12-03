-- Fresh, reconciled registry only: IDs start at 1 and are never reused.
-- CREATE IF NOT EXISTS deliberately does not reset or renumber existing pilot IDs.
-- Before public activation, reconcile previously issued/offline IDs; do not reassign any ID.
CREATE TABLE IF NOT EXISTS public.tf_participants (
  id integer GENERATED ALWAYS AS IDENTITY (START WITH 1 MINVALUE 1 MAXVALUE 999999 NO CYCLE) PRIMARY KEY,
  recovery_hash text NOT NULL UNIQUE CHECK (recovery_hash ~ '^[0-9a-f]{64}$'),
  name text NOT NULL CHECK (name ~ '^[A-Z0-9][A-Z0-9 -]{0,19}$'),
  city text NOT NULL CHECK (city = '' OR city ~ '^[A-Z0-9][A-Z0-9 -]{0,19}$'),
  age smallint CHECK (age BETWEEN 0 AND 120),
  owns_tfgun boolean NOT NULL,
  gun_serial text CHECK (gun_serial IS NULL OR (owns_tfgun AND gun_serial ~ '^[0-9]{3}$')),
  consent_version smallint NOT NULL CHECK (consent_version = 1),
  created_at timestamptz NOT NULL DEFAULT now()
);

