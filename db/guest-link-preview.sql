-- Isolated Preview only. Apply after participants.sql. No historical result updates.
-- Operator is the existing trusted competition sync authority, not a public QR.
BEGIN;
CREATE SCHEMA IF NOT EXISTS tf_guest_link;
REVOKE ALL ON SCHEMA tf_guest_link FROM PUBLIC;
CREATE TABLE IF NOT EXISTS tf_guest_link.links (
  storage_scope text NOT NULL CHECK (storage_scope ~ '^[0-9a-f]{32}$' AND storage_scope <> repeat('0',32)),
  guest_id text NOT NULL CHECK (guest_id ~ '^LG-[0-9]{6}$' AND guest_id <> 'LG-000000'),
  ticket_hash text NOT NULL UNIQUE CHECK (ticket_hash ~ '^[0-9a-f]{64}$'),
  expires_at timestamptz NOT NULL,
  participant_id integer REFERENCES public.tf_participants(id),
  linked_at timestamptz,
  PRIMARY KEY(storage_scope,guest_id),
  CHECK ((participant_id IS NULL) = (linked_at IS NULL))
);
REVOKE ALL ON tf_guest_link.links FROM PUBLIC;
-- Explicit Preview runtime grant only. Production role is not granted access.
DO $$ BEGIN
 IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname='tf_training_preview_app') THEN
   GRANT USAGE ON SCHEMA tf_guest_link TO tf_training_preview_app;
   GRANT SELECT, INSERT, UPDATE ON tf_guest_link.links TO tf_training_preview_app;
 END IF;
END $$;
COMMIT;
