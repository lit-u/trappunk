-- Additive, isolated Preview only. Apply after profile-age-groups.sql.
-- No participant, receipt, training, device, event or profile row is changed.
BEGIN;
CREATE SCHEMA IF NOT EXISTS tf_community;
CREATE TABLE IF NOT EXISTS tf_community.teams (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 name text NOT NULL CHECK (char_length(name) BETWEEN 2 AND 40),
 size smallint NOT NULL CHECK (size IN (2,3,5)),
 state text NOT NULL DEFAULT 'draft' CHECK (state IN ('draft','active','archived')),
 created_at timestamptz NOT NULL DEFAULT now(),
 archived_at timestamptz,
 UNIQUE(id,size)
);
CREATE UNIQUE INDEX IF NOT EXISTS tf_community_live_team_name ON tf_community.teams(lower(name),size) WHERE state<>'archived';
CREATE TABLE IF NOT EXISTS tf_community.members (
 team_id uuid NOT NULL,
 size smallint NOT NULL,
 participant_id integer NOT NULL REFERENCES public.tf_participants(id),
 state text NOT NULL CHECK (state IN ('invited','accepted','declined','former')),
 created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(team_id,participant_id),
 FOREIGN KEY(team_id,size) REFERENCES tf_community.teams(id,size)
);
CREATE UNIQUE INDEX IF NOT EXISTS tf_community_member_size ON tf_community.members(participant_id,size) WHERE state='accepted';
CREATE TABLE IF NOT EXISTS tf_community.preferences (
 participant_id integer PRIMARY KEY REFERENCES public.tf_participants(id),
 pm_opt_in boolean NOT NULL DEFAULT false
);
CREATE TABLE IF NOT EXISTS tf_community.blocks (
 blocker integer NOT NULL REFERENCES public.tf_participants(id),
 blocked integer NOT NULL REFERENCES public.tf_participants(id),
 PRIMARY KEY(blocker,blocked), CHECK(blocker<>blocked)
);
CREATE TABLE IF NOT EXISTS tf_community.contacts (
 low_id integer NOT NULL REFERENCES public.tf_participants(id),
 high_id integer NOT NULL REFERENCES public.tf_participants(id),
 requested_by integer NOT NULL REFERENCES public.tf_participants(id),
 state text NOT NULL CHECK(state IN ('pending','accepted','declined')),
 created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(low_id,high_id),
 CHECK(low_id<high_id AND requested_by IN (low_id,high_id))
);
CREATE TABLE IF NOT EXISTS tf_community.messages (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 kind text NOT NULL CHECK(kind IN ('broadcast','support','team','pm','event')),
 sender integer NOT NULL REFERENCES public.tf_participants(id),
 recipient integer REFERENCES public.tf_participants(id),
 team_id uuid REFERENCES tf_community.teams(id),
 body text NOT NULL CHECK(char_length(body) BETWEEN 1 AND 1000),
 created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 CHECK((kind='broadcast' AND recipient IS NULL AND team_id IS NULL) OR
       (kind IN ('support','pm','event') AND recipient IS NOT NULL AND team_id IS NULL) OR
       (kind='team' AND recipient IS NULL AND team_id IS NOT NULL))
);
CREATE INDEX IF NOT EXISTS tf_community_message_time ON tf_community.messages(created_at DESC,id);
CREATE INDEX IF NOT EXISTS tf_community_message_recipient ON tf_community.messages(recipient,created_at DESC);
CREATE INDEX IF NOT EXISTS tf_community_message_team ON tf_community.messages(team_id,created_at DESC);
CREATE TABLE IF NOT EXISTS tf_community.reads (
 message_id uuid NOT NULL REFERENCES tf_community.messages(id),
 participant_id integer NOT NULL REFERENCES public.tf_participants(id),
 PRIMARY KEY(message_id,participant_id)
);
CREATE TABLE IF NOT EXISTS tf_community.reports (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 message_id uuid NOT NULL REFERENCES tf_community.messages(id),
 reporter integer NOT NULL REFERENCES public.tf_participants(id),
 reason text NOT NULL CHECK(reason IN ('abuse','spam','unsafe','other')),
 state text NOT NULL DEFAULT 'open' CHECK(state IN ('open','reviewed')),
 created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(message_id,reporter)
);
CREATE TABLE IF NOT EXISTS tf_community.suspensions (
 participant_id integer PRIMARY KEY REFERENCES public.tf_participants(id),
 created_at timestamptz NOT NULL DEFAULT now()
);
-- Preview runtime role may use ONLY the new schema, not manage roles or existing records.
REVOKE ALL ON SCHEMA tf_community FROM PUBLIC;
REVOKE ALL ON ALL TABLES IN SCHEMA tf_community FROM PUBLIC;
GRANT USAGE ON SCHEMA tf_community TO tf_training_preview_app;
GRANT SELECT(created_at) ON public.tf_participants TO tf_training_preview_app;
GRANT SELECT,INSERT ON ALL TABLES IN SCHEMA tf_community TO tf_training_preview_app;
GRANT UPDATE(state,archived_at) ON tf_community.teams TO tf_training_preview_app;
GRANT UPDATE(state) ON tf_community.members,tf_community.contacts,tf_community.reports TO tf_training_preview_app;
GRANT UPDATE(pm_opt_in) ON tf_community.preferences TO tf_training_preview_app;
GRANT DELETE ON tf_community.blocks,tf_community.suspensions TO tf_training_preview_app;
COMMIT;
