-- Isolated Preview only. Apply after participants, admin-auth-preview,
-- and result-receipts. Do not copy production data or credentials.
BEGIN;
CREATE TABLE public.tf_install_numbers (
  number integer PRIMARY KEY CHECK(number BETWEEN 1 AND 999999999),
  device text NOT NULL UNIQUE CHECK(device ~ '^[0-9a-f]{12}$' AND device<>'000000000000'),
  state text NOT NULL CHECK(state IN ('RESERVED','REGISTERED','LEGACY')),
  created_at timestamptz NOT NULL DEFAULT now(),
  registered_at timestamptz,
  CHECK ((state='RESERVED')=(registered_at IS NULL))
);
-- Permanent reservation: even if installation fails, do not recycle a number
-- which may already have been written irreversibly to a physical device.
CREATE TABLE public.tf_install_challenges (
  device text PRIMARY KEY REFERENCES public.tf_install_numbers(device),
  nonce text NOT NULL UNIQUE CHECK(nonce ~ '^[0-9A-F]{64}$'),
  session_hash text NOT NULL CHECK(session_hash ~ '^[0-9a-f]{64}$'),
  key_id bigint NOT NULL CHECK(key_id BETWEEN 1 AND 4294967294),
  public_der bytea NOT NULL CHECK(octet_length(public_der)=91),
  sha256 text NOT NULL CHECK(sha256 ~ '^[0-9a-f]{64}$'),
  expires_at timestamptz NOT NULL,
  consumed_at timestamptz
);
REVOKE ALL ON public.tf_install_numbers,public.tf_install_challenges FROM PUBLIC;
COMMIT;
-- No legacy mapping is inferred from participant profiles, MAC addresses,
-- or key IDs. An operator must audit all assigned numbers (including offline
-- devices) and insert verified mappings before enabling the write feature.
