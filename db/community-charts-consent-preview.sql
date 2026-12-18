-- Isolated Preview only, after community-charts-upgrade-20261217.sql.
BEGIN;
GRANT UPDATE(charts_public) ON tf_community.club_members,tf_community.members TO tf_training_preview_app;
CREATE OR REPLACE FUNCTION tf_community.clear_club_member_team_consent() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
BEGIN
 IF OLD.charts_public AND NOT NEW.charts_public THEN
  UPDATE tf_community.members m SET charts_public=false FROM tf_community.teams t
  WHERE m.team_id=t.id AND t.club_id=NEW.club_id AND m.participant_id=NEW.participant_id AND m.charts_public;
 END IF;
 RETURN NEW;
END $$;
CREATE OR REPLACE TRIGGER charts_reset_club_member_teams AFTER UPDATE ON tf_community.club_members FOR EACH ROW EXECUTE FUNCTION tf_community.clear_club_member_team_consent();
REVOKE ALL ON FUNCTION tf_community.clear_club_member_team_consent() FROM PUBLIC;
CREATE OR REPLACE FUNCTION tf_community.clear_scope_member_consent() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
BEGIN
 IF OLD.charts_public AND NOT NEW.charts_public THEN
  IF TG_TABLE_NAME='clubs' THEN
   UPDATE tf_community.club_members SET charts_public=false WHERE club_id=NEW.id AND charts_public;
  ELSE
   UPDATE tf_community.members SET charts_public=false WHERE team_id=NEW.id AND charts_public;
  END IF;
 END IF;
 RETURN NEW;
END $$;
CREATE OR REPLACE TRIGGER charts_reset_club_scope AFTER UPDATE ON tf_community.clubs FOR EACH ROW EXECUTE FUNCTION tf_community.clear_scope_member_consent();
CREATE OR REPLACE TRIGGER charts_reset_team_scope AFTER UPDATE ON tf_community.teams FOR EACH ROW EXECUTE FUNCTION tf_community.clear_scope_member_consent();
REVOKE ALL ON FUNCTION tf_community.clear_scope_member_consent() FROM PUBLIC;
COMMIT;
