-- DRAFT ONLY. Apply to isolated Preview AFTER community-clubs-teams-preview.sql.
-- No activation, no grants or personal data migration here.
BEGIN;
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
COMMIT;
