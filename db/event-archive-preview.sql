-- Isolated Preview only, after guest-link-preview.sql. No public grants.
BEGIN;
CREATE TABLE IF NOT EXISTS tf_guest_link.event_archives (
 storage_scope text NOT NULL CHECK(storage_scope ~ '^[0-9a-f]{32}$' AND storage_scope<>repeat('0',32)),
 event_id text NOT NULL CHECK(event_id ~ '^[0-9a-f]{16}$' AND event_id<>repeat('0',16)),
 receipt text NOT NULL UNIQUE CHECK(receipt ~ '^[0-9a-f]{16}$'),
 snapshot jsonb NOT NULL CHECK(jsonb_typeof(snapshot)='object'),
 received_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(storage_scope,event_id),
 CHECK(snapshot->>'scope'=storage_scope AND snapshot->>'event'=event_id)
);
CREATE INDEX IF NOT EXISTS event_archives_rows_gin ON tf_guest_link.event_archives USING gin ((snapshot->'rows') jsonb_path_ops);
CREATE INDEX IF NOT EXISTS guest_links_participant ON tf_guest_link.links(participant_id);
REVOKE ALL ON tf_guest_link.event_archives FROM PUBLIC;
DO $$ BEGIN
 IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname='tf_training_preview_app') THEN
   GRANT SELECT, INSERT, UPDATE ON tf_guest_link.event_archives TO tf_training_preview_app;
 END IF;
END $$;
COMMIT;
