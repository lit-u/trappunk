-- Additive QR registration pilot. Apply after club-onboarding-pilot and profile handles/quota.
-- Existing adult private-account allowlist is shared; no club membership is created.
BEGIN;
CREATE TABLE tf_community.qr_profiles (
 participant_id integer PRIMARY KEY REFERENCES public.tf_participants(id),
 registered_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
REVOKE ALL ON tf_community.qr_profiles FROM PUBLIC;
CREATE FUNCTION tf_community.qr_profile_allowed(p_hash text) RETURNS boolean
 LANGUAGE sql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
 SELECT EXISTS(SELECT 1 FROM tf_community.qr_profiles q JOIN public.tf_participants u ON u.id=q.participant_id
 JOIN tf_community.invited_profiles i ON i.participant_id=u.id AND i.active
 WHERE u.recovery_hash=p_hash AND (u.age IS NULL OR u.age>=18) AND u.age_group IN ('18+','22+','60+'))
$$;
CREATE FUNCTION tf_community.register_qr_profile(p_hash text,p_name text,p_age_group text,p_device text,p_key bigint,p_attempt bigint) RETURNS integer
 LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE who integer;
BEGIN
 IF p_hash IS NULL OR p_hash !~ '^[0-9a-f]{64}$' OR p_name IS NULL OR p_name !~ '^[A-Z0-9][A-Z0-9 -]{2,19}$' OR p_age_group IS NULL OR p_age_group NOT IN ('18+','22+','60+')
 OR p_device IS NULL OR p_device !~ '^[0-9a-f]{12}$' OR p_key IS NULL OR p_key NOT BETWEEN 1 AND 4294967294 OR p_attempt IS NULL OR p_attempt NOT BETWEEN 1 AND 4294967295
 THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023'; END IF;
 PERFORM pg_advisory_xact_lock(827341,20261207);
 -- Application verifies the signature; DB independently restricts enrollment to an active standalone key.
 IF NOT EXISTS(SELECT 1 FROM public.tf_result_devices d JOIN public.tf_result_keys k ON k.device=d.device WHERE d.device=p_device AND k.key_id=p_key AND d.enabled AND k.enabled AND d.school_id IS NULL) THEN RAISE EXCEPTION 'untrusted' USING ERRCODE='42501'; END IF;
 IF EXISTS(SELECT 1 FROM public.tf_attempt_owners WHERE device=p_device AND attempt=p_attempt) THEN RAISE EXCEPTION 'already_claimed' USING ERRCODE='23505'; END IF;
 IF EXISTS(SELECT 1 FROM public.tf_participants WHERE recovery_hash=p_hash) THEN RAISE EXCEPTION 'existing_profile' USING ERRCODE='23505'; END IF;
 IF (SELECT count(*) FROM tf_community.qr_profiles)>=50 THEN RAISE EXCEPTION 'capacity' USING ERRCODE='23514'; END IF;
 INSERT INTO public.tf_participants(recovery_hash,name,city,age,age_group,owns_tfgun,gun_serial,consent_version)
 VALUES(p_hash,p_name,'',NULL,p_age_group,false,NULL,1) RETURNING id INTO who;
 INSERT INTO public.tf_profile_preferences(participant_id,handle,is_public,skin,avatar)
 VALUES(who,lower(replace(p_name,' ','-')),false,'play','silhouette');
 INSERT INTO tf_community.invited_profiles(participant_id) VALUES(who);
 INSERT INTO tf_community.club_join_pilot(participant_id) VALUES(who);
 INSERT INTO tf_community.qr_profiles(participant_id) VALUES(who);
 RETURN who;
END $$;
REVOKE ALL ON FUNCTION tf_community.qr_profile_allowed(text),tf_community.register_qr_profile(text,text,text,text,bigint,bigint) FROM PUBLIC;
COMMIT;
