-- Synthetic isolated Preview only. Private dependent profiles, not public accounts.
BEGIN;
CREATE SCHEMA tf_family;
REVOKE ALL ON SCHEMA tf_family FROM PUBLIC;
CREATE TABLE tf_family.pilot_guardians (
 participant_id integer PRIMARY KEY REFERENCES public.tf_participants(id),
 active boolean NOT NULL DEFAULT true,
 suns_test boolean NOT NULL DEFAULT false
);
CREATE TABLE tf_family.members (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 guardian_id integer NOT NULL REFERENCES tf_family.pilot_guardians(participant_id),
 participant_id integer NOT NULL UNIQUE REFERENCES public.tf_participants(id),
 alias text NOT NULL CHECK(length(alias) BETWEEN 1 AND 20),
 age_group text NOT NULL CHECK(age_group IN ('2+','5+','10+','15+','18+','22+','60+')),
 avatar text NOT NULL CHECK(avatar IN ('robot','alien','fox','owl','rocket','star','grandpa','punk')),
 created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 archived_at timestamptz,
 CHECK(guardian_id<>participant_id)
);
CREATE UNIQUE INDEX family_active_alias ON tf_family.members(guardian_id,lower(alias)) WHERE archived_at IS NULL;
CREATE INDEX family_guardian ON tf_family.members(guardian_id,created_at);
REVOKE ALL ON ALL TABLES IN SCHEMA tf_family FROM PUBLIC,tf_training_preview_app;
GRANT USAGE ON SCHEMA tf_family TO tf_training_preview_app;
GRANT SELECT ON tf_family.members,tf_family.pilot_guardians TO tf_training_preview_app;
-- Server generates a random discarded credential hash; the dependent cannot sign in.
-- No child name, precise age, handle, contact, public preference or school enrollment in ordinary registry.
CREATE FUNCTION tf_family.create_member(p_guardian integer,p_hash text,p_alias text,p_age_group text,p_avatar text) RETURNS uuid
 LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE child integer; mid uuid; use_suns boolean;
BEGIN
 SELECT suns_test INTO use_suns FROM tf_family.pilot_guardians WHERE participant_id=p_guardian AND active FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'family_forbidden' USING ERRCODE='42501'; END IF;
 IF (SELECT count(*) FROM tf_family.members WHERE guardian_id=p_guardian)>=6 THEN RAISE EXCEPTION 'family_capacity' USING ERRCODE='23514'; END IF;
 IF p_alias IS NULL OR length(p_alias) NOT BETWEEN 1 AND 20 OR p_hash IS NULL OR p_hash !~ '^[0-9a-f]{64}$' THEN RAISE EXCEPTION 'invalid_family' USING ERRCODE='23514'; END IF;
 INSERT INTO public.tf_participants(recovery_hash,name,city,age,owns_tfgun,gun_serial,consent_version)
 VALUES(p_hash,'FAMILY MEMBER','',NULL,false,NULL,1) RETURNING id INTO child;
 INSERT INTO tf_family.members(guardian_id,participant_id,alias,age_group,avatar) VALUES(p_guardian,child,p_alias,p_age_group,p_avatar) RETURNING id INTO mid;
 IF use_suns THEN INSERT INTO tf_suns.pilot_profiles(participant_id) VALUES(child); END IF;
 RETURN mid;
END $$;
CREATE FUNCTION tf_family.edit_member(p_guardian integer,p_member uuid,p_alias text,p_avatar text) RETURNS boolean
 LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
BEGIN
 PERFORM 1 FROM tf_family.pilot_guardians WHERE participant_id=p_guardian AND active FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'family_forbidden' USING ERRCODE='42501'; END IF;
 UPDATE tf_family.members SET alias=p_alias,avatar=p_avatar WHERE id=p_member AND guardian_id=p_guardian AND archived_at IS NULL;
 RETURN FOUND;
END $$;
CREATE FUNCTION tf_family.archive_member(p_guardian integer,p_member uuid) RETURNS boolean
 LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE child integer;
BEGIN
 PERFORM 1 FROM tf_family.pilot_guardians WHERE participant_id=p_guardian AND active FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'family_forbidden' USING ERRCODE='42501'; END IF;
 UPDATE tf_family.members SET archived_at=clock_timestamp() WHERE id=p_member AND guardian_id=p_guardian AND archived_at IS NULL RETURNING participant_id INTO child;
 IF NOT FOUND THEN RETURN false; END IF;
 UPDATE tf_suns.pilot_profiles SET active=false WHERE participant_id=child;
 RETURN true;
END $$;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA tf_family FROM PUBLIC,tf_training_preview_app;
GRANT EXECUTE ON FUNCTION tf_family.create_member(integer,text,text,text,text),tf_family.edit_member(integer,uuid,text,text),tf_family.archive_member(integer,uuid) TO tf_training_preview_app;
COMMIT;
