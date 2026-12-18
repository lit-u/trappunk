-- Approved isolated Preview upgrade from existing legacy size-only team schema.
-- Replaces old unique indexes only AFTER the new format-aware indexes exist.
-- No data deletion, no production deployment. Supersedes the two prior draft migrations on this branch.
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
CREATE UNIQUE INDEX tf_community_live_team_format_name ON tf_community.teams(lower(name),format) WHERE state<>'archived' AND club_id IS NULL;
CREATE UNIQUE INDEX tf_community_club_team_name ON tf_community.teams(club_id,lower(name),format) WHERE state<>'archived' AND club_id IS NOT NULL;
DROP INDEX tf_community.tf_community_live_team_name;
ALTER TABLE tf_community.members ADD COLUMN format text, ADD COLUMN category text CHECK(category IN ('male','female'));
UPDATE tf_community.members m SET format=t.format FROM tf_community.teams t WHERE t.id=m.team_id;
ALTER TABLE tf_community.members ALTER COLUMN format SET NOT NULL,
 ADD FOREIGN KEY(team_id,size,format) REFERENCES tf_community.teams(id,size,format),
 ADD CHECK((format='x1+1' AND state IN ('accepted','former')) OR category IS NULL);
CREATE UNIQUE INDEX tf_community_member_format ON tf_community.members(participant_id,format) WHERE state='accepted';
DROP INDEX tf_community.tf_community_member_size;
CREATE UNIQUE INDEX tf_community_mixed_category ON tf_community.members(team_id,category) WHERE state='accepted' AND format='x1+1';
ALTER TABLE tf_community.members ADD CONSTRAINT charts_mixed_accepted_category CHECK (format<>'x1+1' OR state<>'accepted' OR category IS NOT NULL);
REVOKE ALL ON tf_community.clubs,tf_community.club_members FROM PUBLIC;
GRANT SELECT,INSERT ON tf_community.clubs,tf_community.club_members TO tf_training_preview_app;
GRANT UPDATE(state) ON tf_community.clubs,tf_community.club_members TO tf_training_preview_app;
GRANT UPDATE(category) ON tf_community.members TO tf_training_preview_app;
ALTER TABLE tf_community.clubs ADD COLUMN IF NOT EXISTS charts_public boolean NOT NULL DEFAULT false;
ALTER TABLE tf_community.teams ADD COLUMN IF NOT EXISTS charts_public boolean NOT NULL DEFAULT false;
ALTER TABLE tf_community.club_members ADD COLUMN IF NOT EXISTS charts_public boolean NOT NULL DEFAULT false;
ALTER TABLE tf_community.members ADD COLUMN IF NOT EXISTS charts_public boolean NOT NULL DEFAULT false;
-- Membership/roster state changes must not silently restore an earlier consent.
CREATE OR REPLACE FUNCTION tf_community.reset_member_charts_consent() RETURNS trigger LANGUAGE plpgsql SET search_path=pg_catalog AS $$
BEGIN
 IF NEW.state <> 'accepted' OR (TG_OP='UPDATE' AND OLD.state IS DISTINCT FROM NEW.state) THEN
   NEW.charts_public:=false;
 END IF;
 RETURN NEW;
END $$;
CREATE OR REPLACE TRIGGER charts_reset_club_member BEFORE INSERT OR UPDATE ON tf_community.club_members FOR EACH ROW EXECUTE FUNCTION tf_community.reset_member_charts_consent();
CREATE OR REPLACE TRIGGER charts_reset_team_member BEFORE INSERT OR UPDATE ON tf_community.members FOR EACH ROW EXECUTE FUNCTION tf_community.reset_member_charts_consent();
CREATE OR REPLACE FUNCTION tf_community.reset_inactive_charts_consent() RETURNS trigger LANGUAGE plpgsql SET search_path=pg_catalog AS $$
BEGIN
 IF NEW.state <> 'active' OR (TG_OP='UPDATE' AND OLD.state IS DISTINCT FROM NEW.state) THEN
   NEW.charts_public:=false;
 END IF;
 RETURN NEW;
END $$;
CREATE OR REPLACE TRIGGER charts_reset_club BEFORE INSERT OR UPDATE ON tf_community.clubs FOR EACH ROW EXECUTE FUNCTION tf_community.reset_inactive_charts_consent();
CREATE OR REPLACE TRIGGER charts_reset_team BEFORE INSERT OR UPDATE ON tf_community.teams FOR EACH ROW EXECUTE FUNCTION tf_community.reset_inactive_charts_consent();
-- Existing community API stays disabled. Scoped ranking consent writes will be added only with authenticated API.
-- A privacy withdrawal also clears scope-specific permission, avoiding silent opt-in on re-publication.
CREATE OR REPLACE FUNCTION tf_community.clear_charts_member_consent() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
BEGIN
 IF OLD.charts_public AND NOT NEW.charts_public THEN
  UPDATE tf_community.club_members SET charts_public=false WHERE participant_id=NEW.participant_id AND charts_public;
  UPDATE tf_community.members SET charts_public=false WHERE participant_id=NEW.participant_id AND charts_public;
 END IF;
 RETURN NEW;
END $$;
CREATE OR REPLACE TRIGGER charts_reset_global_consent AFTER UPDATE OF charts_public ON public.tf_profile_preferences FOR EACH ROW EXECUTE FUNCTION tf_community.clear_charts_member_consent();
REVOKE ALL ON FUNCTION tf_community.clear_charts_member_consent() FROM PUBLIC;

COMMIT;
