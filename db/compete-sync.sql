-- Apply only to a dedicated TrapFan preview database, using a direct connection.
CREATE TABLE IF NOT EXISTS tf_compete_events (
  event_id text PRIMARY KEY CHECK (event_id ~ '^[0-9a-f]{16}$'),
  view_code text NOT NULL UNIQUE CHECK (view_code ~ '^[0-9a-f]{16}$'),
  snapshot jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
-- No client or anonymous database access: only server-side API credential.
