-- Protected synthetic Preview only, after community-clubs-teams-preview.sql and result-receipts.sql.
BEGIN;
CREATE TABLE tf_community.device_owners (
 device text PRIMARY KEY REFERENCES public.tf_result_devices(device),
 participant_id integer NOT NULL REFERENCES public.tf_participants(id),
 verified_at timestamptz NOT NULL DEFAULT now(),
 revoked_at timestamptz,
 CHECK(revoked_at IS NULL OR revoked_at>=verified_at)
);
CREATE INDEX etc_device_owner ON tf_community.device_owners(participant_id) WHERE revoked_at IS NULL;
ALTER TABLE tf_community.clubs
 ADD COLUMN founder_id integer REFERENCES public.tf_participants(id),
 ADD COLUMN slug text UNIQUE CHECK(slug ~ '^[a-z0-9][a-z0-9-]{1,39}$'),
 ADD COLUMN motto text NOT NULL DEFAULT '' CHECK(char_length(motto)<=100),
 ADD COLUMN intro text NOT NULL DEFAULT '' CHECK(char_length(intro)<=500),
 ADD COLUMN theme text NOT NULL DEFAULT 'ocean' CHECK(theme IN ('ocean','forest','amber','violet')),
 ADD CHECK((founder_id IS NULL)=(slug IS NULL));
ALTER TABLE tf_community.messages ADD COLUMN club_id uuid REFERENCES tf_community.clubs(id);
DO $$ DECLARE c record; n int:=0; BEGIN
 FOR c IN SELECT conname FROM pg_constraint WHERE conrelid='tf_community.messages'::regclass
   AND contype='c' AND pg_get_constraintdef(oid) LIKE '%kind%' LOOP
  EXECUTE format('ALTER TABLE tf_community.messages DROP CONSTRAINT %I',c.conname);
  n:=n+1;
 END LOOP;
 IF n<>2 THEN RAISE EXCEPTION 'Unexpected message routing schema'; END IF;
END $$;
ALTER TABLE tf_community.messages ADD CONSTRAINT etc_message_kind CHECK(kind IN ('broadcast','support','team','pm','event','club')),
 ADD CONSTRAINT etc_message_scope CHECK(
 (kind='broadcast' AND recipient IS NULL AND team_id IS NULL AND club_id IS NULL) OR
 (kind IN ('support','pm','event') AND recipient IS NOT NULL AND team_id IS NULL AND club_id IS NULL) OR
 (kind='team' AND recipient IS NULL AND team_id IS NOT NULL AND club_id IS NULL) OR
 (kind='club' AND recipient IS NULL AND team_id IS NULL AND club_id IS NOT NULL));
CREATE INDEX etc_club_messages ON tf_community.messages(club_id,created_at DESC);
REVOKE ALL ON tf_community.device_owners FROM PUBLIC,tf_training_preview_app;
CREATE FUNCTION tf_community.has_verified_device(p_participant integer) RETURNS boolean
 LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $
 SELECT EXISTS(SELECT 1 FROM tf_community.device_owners o
 JOIN public.tf_result_devices d ON d.device=o.device
 WHERE o.participant_id=p_participant AND o.revoked_at IS NULL AND d.enabled
 AND EXISTS(SELECT 1 FROM public.tf_result_keys k WHERE k.device=d.device AND k.enabled))
 $;
REVOKE ALL ON FUNCTION tf_community.has_verified_device(integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION tf_community.has_verified_device(integer) TO tf_training_preview_app;
GRANT UPDATE(motto,intro,theme) ON tf_community.clubs TO tf_training_preview_app;
COMMIT;
