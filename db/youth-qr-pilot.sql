-- Separate 15–17 scope. Disposable QA first; no production migration without release review.
BEGIN;
CREATE TABLE tf_community.youth_qr_profiles (
 participant_id integer PRIMARY KEY REFERENCES public.tf_participants(id),
 active boolean NOT NULL DEFAULT true,
 consent_version smallint NOT NULL CHECK(consent_version=1),
 registered_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 withdrawn_at timestamptz
);
REVOKE ALL ON tf_community.youth_qr_profiles FROM PUBLIC;
CREATE FUNCTION tf_community.youth_qr_allowed(p_hash text) RETURNS boolean
LANGUAGE sql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
 SELECT EXISTS(SELECT 1 FROM tf_community.youth_qr_profiles q JOIN public.tf_participants u ON u.id=q.participant_id
 WHERE q.active AND u.recovery_hash=p_hash AND u.age_group='15+' AND u.age IS NULL FOR SHARE OF q,u)
$$;
CREATE FUNCTION tf_community.register_youth_qr(p_hash text,p_name text,p_device text,p_key bigint,p_attempt bigint) RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE who integer;
BEGIN
 IF p_hash IS NULL OR p_hash !~ '^[0-9a-f]{64}$' OR p_name IS NULL OR p_name !~ '^[A-Z0-9][A-Z0-9 -]{2,19}$'
 OR p_device IS NULL OR p_device !~ '^[0-9a-f]{12}$' OR p_key IS NULL OR p_key NOT BETWEEN 1 AND 4294967294 OR p_attempt IS NULL OR p_attempt NOT BETWEEN 1 AND 4294967295
 THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023'; END IF;
 PERFORM pg_advisory_xact_lock(827341,20261207);
 IF NOT EXISTS(SELECT 1 FROM public.tf_result_devices d JOIN public.tf_result_keys k ON k.device=d.device WHERE d.device=p_device AND k.key_id=p_key AND d.enabled AND k.enabled AND d.school_id IS NULL) THEN RAISE EXCEPTION 'untrusted' USING ERRCODE='42501'; END IF;
 IF EXISTS(SELECT 1 FROM public.tf_attempt_owners WHERE device=p_device AND attempt=p_attempt) THEN RAISE EXCEPTION 'already_claimed' USING ERRCODE='23505'; END IF;
 IF EXISTS(SELECT 1 FROM public.tf_participants WHERE recovery_hash=p_hash) THEN RAISE EXCEPTION 'existing_profile' USING ERRCODE='23505'; END IF;
 IF (SELECT count(*) FROM tf_community.youth_qr_profiles)>=20 THEN RAISE EXCEPTION 'capacity' USING ERRCODE='23514'; END IF;
 INSERT INTO public.tf_participants(recovery_hash,name,city,age,age_group,owns_tfgun,gun_serial,consent_version)
 VALUES(p_hash,p_name,'',NULL,'15+',false,NULL,1) RETURNING id INTO who;
 INSERT INTO public.tf_profile_preferences(participant_id,handle,is_public,skin,avatar)
 VALUES(who,lower(replace(p_name,' ','-')),false,'play','silhouette');
 INSERT INTO tf_community.youth_qr_profiles(participant_id,consent_version) VALUES(who,1);
 RETURN who;
END $$;
CREATE FUNCTION tf_community.youth_minimal_card() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
BEGIN
 IF EXISTS(SELECT 1 FROM tf_community.youth_qr_profiles WHERE participant_id=OLD.id)
 AND (NEW.age_group IS DISTINCT FROM '15+' OR NEW.age IS NOT NULL OR NEW.city<>'' OR NEW.country_code IS NOT NULL OR NEW.country_public OR NEW.gender IS NOT NULL OR NEW.owns_tfgun OR NEW.gun_serial IS NOT NULL)
 THEN RAISE EXCEPTION 'youth_private_fields' USING ERRCODE='42501'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER tf_youth_minimal_card BEFORE UPDATE ON public.tf_participants FOR EACH ROW EXECUTE FUNCTION tf_community.youth_minimal_card();
CREATE FUNCTION tf_community.withdraw_youth_qr(p_hash text) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE who integer;
BEGIN
 SELECT id INTO who FROM public.tf_participants WHERE recovery_hash=p_hash FOR UPDATE;
 IF NOT FOUND THEN RETURN false; END IF;
 UPDATE tf_community.youth_qr_profiles SET active=false,withdrawn_at=clock_timestamp() WHERE participant_id=who AND active;
 IF NOT FOUND THEN RETURN false; END IF;
 UPDATE public.tf_profile_preferences SET is_public=false,updated_at=now() WHERE participant_id=who;
 RETURN true;
END $$;
REVOKE ALL ON FUNCTION tf_community.youth_qr_allowed(text),tf_community.register_youth_qr(text,text,text,bigint,bigint),tf_community.youth_minimal_card(),tf_community.withdraw_youth_qr(text) FROM PUBLIC;
COMMIT;
