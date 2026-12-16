-- Protected synthetic Preview only, after etc-clubs-preview.sql.
BEGIN;
ALTER TABLE tf_community.club_members ADD COLUMN accepted_at timestamptz;
-- Old acceptance time is unknown; do not fabricate historical joins.
CREATE TABLE tf_community.club_life_preferences (
 club_id uuid NOT NULL, participant_id integer NOT NULL,
 share_since timestamptz,
 birthday_md text CHECK(birthday_md ~ '^(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$'),
 PRIMARY KEY(club_id,participant_id),
 FOREIGN KEY(club_id,participant_id) REFERENCES tf_community.club_members(club_id,participant_id)
);
CREATE TABLE tf_community.club_calendar (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 club_id uuid NOT NULL REFERENCES tf_community.clubs(id),
 title text NOT NULL CHECK(char_length(title) BETWEEN 1 AND 100),
 kind text NOT NULL CHECK(kind IN ('celebration','training','meeting','match')),
 event_date date NOT NULL,
 annual boolean NOT NULL DEFAULT false CHECK(NOT annual OR kind='celebration'),
 created_by integer NOT NULL REFERENCES public.tf_participants(id),
 created_at timestamptz NOT NULL DEFAULT now(),
 cancelled_at timestamptz,
 UNIQUE(club_id,id)
);
CREATE INDEX etc_calendar_club ON tf_community.club_calendar(club_id,event_date);
CREATE TABLE tf_community.club_calendar_rsvp (
 club_id uuid NOT NULL, event_id uuid NOT NULL, participant_id integer NOT NULL,
 occurrence date NOT NULL,
 response text NOT NULL CHECK(response IN ('yes','no','maybe')),
 PRIMARY KEY(event_id,participant_id,occurrence),
 FOREIGN KEY(club_id,event_id) REFERENCES tf_community.club_calendar(club_id,id),
 FOREIGN KEY(club_id,participant_id) REFERENCES tf_community.club_members(club_id,participant_id)
);
CREATE TABLE tf_community.club_honors (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 club_id uuid NOT NULL, participant_id integer NOT NULL,
 kind text NOT NULL CHECK(kind IN ('founder','contribution','progress','fair_play','team_spirit')),
 note text NOT NULL DEFAULT '' CHECK(char_length(note)<=160),
 granted_by integer NOT NULL REFERENCES public.tf_participants(id),
 granted_at timestamptz NOT NULL DEFAULT now(), revoked_at timestamptz,
 FOREIGN KEY(club_id,participant_id) REFERENCES tf_community.club_members(club_id,participant_id)
);
CREATE UNIQUE INDEX etc_honors_active ON tf_community.club_honors(club_id,participant_id,kind) WHERE revoked_at IS NULL;
REVOKE ALL ON tf_community.club_life_preferences,tf_community.club_calendar,tf_community.club_calendar_rsvp,tf_community.club_honors FROM PUBLIC;
GRANT SELECT,INSERT ON tf_community.club_life_preferences,tf_community.club_calendar,tf_community.club_calendar_rsvp,tf_community.club_honors TO tf_training_preview_app;
GRANT UPDATE(share_since,birthday_md) ON tf_community.club_life_preferences TO tf_training_preview_app;
GRANT UPDATE(cancelled_at) ON tf_community.club_calendar TO tf_training_preview_app;
GRANT UPDATE(response) ON tf_community.club_calendar_rsvp TO tf_training_preview_app;
GRANT UPDATE(revoked_at) ON tf_community.club_honors TO tf_training_preview_app;
GRANT UPDATE(accepted_at) ON tf_community.club_members TO tf_training_preview_app;
COMMIT;
