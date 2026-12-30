-- Synthetic isolated Preview only. Apply after the existing result registry
-- and series_serial migration; never run against Production.
BEGIN;
CREATE TABLE public.tf_automatic_install (
  device text PRIMARY KEY CHECK(device ~ '^[0-9a-f]{12}$'),
  serial integer UNIQUE NOT NULL CHECK(serial BETWEEN 1 AND 999),
  reserved_at timestamptz NOT NULL DEFAULT now(),
  manifest_sha text NOT NULL CHECK(manifest_sha ~ '^[0-9a-f]{64}$'),
  report jsonb,
  nonce text UNIQUE CHECK(nonce ~ '^[0-9A-F]{64}$'),
  expires_at timestamptz,
  registered_at timestamptz,
  CHECK ((nonce IS NULL) = (expires_at IS NULL)),
  CHECK (registered_at IS NULL OR report IS NOT NULL)
);
REVOKE ALL ON public.tf_automatic_install FROM PUBLIC;
COMMIT;
