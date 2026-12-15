-- Isolated Preview database ONLY. Do not execute against Production.
CREATE TABLE IF NOT EXISTS public.tf_admin_sessions (
  session_hash text PRIMARY KEY CHECK (session_hash ~ '^[0-9a-f]{64}$'),
  participant_id integer NOT NULL UNIQUE REFERENCES public.tf_participants(id) ON DELETE CASCADE,
  expires_at timestamptz NOT NULL
);
-- No browser/database anonymous grants; application server only.
REVOKE ALL ON public.tf_admin_sessions FROM PUBLIC;
