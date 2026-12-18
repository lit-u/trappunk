-- DRAFT: isolated Preview only, after community-preview.sql and profile-demographics.sql.
-- Not applied to any database by this commit.
BEGIN;
CREATE TABLE tf_community.clubs (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 code text NOT NULL UNIQUE DEFAULT substr(replace(gen_random_uuid()::text,'-',''),1,16) CHECK(code ~ '^[0-9a-f]{16}$' AND code <> '0000000000000000'),
 name text NOT NULL CHECK(char_length(name) BETWEEN 2 AND 40),
 label text NOT NULL CHECK(label ~ '^[A-Z0-9][A-Z0-9 -]{0,19}$'),
 city text NOT NULL DEFAULT '' CHECK(char_length(city)<=40),
 country text NOT NULL DEFAULT '' CHECK(country='' OR country ~ '^[A-Z]{2}$'),
 state text NOT NULL DEFAULT 'active' CHECK(state IN ('active','archived')),
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE tf_community.club_members (
 club_id uuid NOT NULL REFERENCES tf_community.clubs(id),
 participant_id integer NOT NULL REFERENCES public.tf_participants(id),
 state text NOT NULL CHECK(state IN ('invited','accepted','declined','former')),
 created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(club_id,participant_id)
);
ALTER TABLE tf_community.teams ADD COLUMN format text, ADD COLUMN club_id uuid REFERENCES tf_community.clubs(id);
UPDATE tf_community.teams SET format='x'||size::text;
ALTER TABLE tf_community.teams ALTER COLUMN format SET NOT NULL,
 ADD CONSTRAINT teams_format_size CHECK((format IN ('x1+1','x2') AND size=2) OR (format='x3' AND size=3) OR (format='x5' AND size=5)),
 ADD UNIQUE(id,size,format);
DROP INDEX tf_community.tf_community_live_team_name;
CREATE UNIQUE INDEX tf_community_live_team_name ON tf_community.teams(lower(name),format) WHERE state<>'archived' AND club_id IS NULL;
CREATE UNIQUE INDEX tf_community_club_team_name ON tf_community.teams(club_id,lower(name),format) WHERE state<>'archived' AND club_id IS NOT NULL;
ALTER TABLE tf_community.members ADD COLUMN format text, ADD COLUMN category text CHECK(category IN ('male','female'));
UPDATE tf_community.members m SET format=t.format FROM tf_community.teams t WHERE t.id=m.team_id;
ALTER TABLE tf_community.members ALTER COLUMN format SET NOT NULL,
 ADD FOREIGN KEY(team_id,size,format) REFERENCES tf_community.teams(id,size,format),
 ADD CHECK((format='x1+1' AND state IN ('accepted','former')) OR category IS NULL);
DROP INDEX tf_community.tf_community_member_size;
CREATE UNIQUE INDEX tf_community_member_format ON tf_community.members(participant_id,format) WHERE state='accepted';
REVOKE ALL ON tf_community.clubs,tf_community.club_members FROM PUBLIC;
GRANT SELECT,INSERT ON tf_community.clubs,tf_community.club_members TO tf_training_preview_app;
GRANT UPDATE(state) ON tf_community.clubs,tf_community.club_members TO tf_training_preview_app;
GRANT UPDATE(category) ON tf_community.members TO tf_training_preview_app;
COMMIT;
