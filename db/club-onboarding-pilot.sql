-- Invite-only independent private adult accounts; no changes to existing owner credential.
BEGIN;
CREATE TABLE tf_community.invited_profiles (
 participant_id integer PRIMARY KEY REFERENCES public.tf_participants(id),
 active boolean NOT NULL DEFAULT true,
 registered_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
REVOKE ALL ON tf_community.invited_profiles FROM PUBLIC;
CREATE FUNCTION tf_community.invited_profile_allowed(p_hash text) RETURNS boolean
 LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
BEGIN
 PERFORM 1 FROM tf_community.invited_profiles p JOIN public.tf_participants m ON m.id=p.participant_id
 WHERE p.active AND m.recovery_hash=p_hash AND (m.age IS NULL OR m.age>=18) AND m.age_group IN ('18+','22+','60+') FOR SHARE OF p,m;
 RETURN FOUND;
END $$;
CREATE FUNCTION tf_community.register_invited(p_hash text,p_invite text,p_name text,p_age_group text) RETURNS jsonb
 LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE who integer; inv tf_community.club_invites%ROWTYPE; result jsonb;
BEGIN
 IF p_hash IS NULL OR p_hash !~ '^[0-9a-f]{64}$' OR p_invite IS NULL OR p_invite !~ '^[0-9a-f]{64}$' OR p_name IS NULL OR p_name !~ '^[A-Z0-9][A-Z0-9 -]{2,19}$' OR p_age_group IS NULL OR p_age_group NOT IN ('18+','22+','60+') THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023'; END IF;
 PERFORM pg_advisory_xact_lock(827341,20261207);
 SELECT * INTO inv FROM tf_community.club_invites WHERE token_hash=p_invite FOR UPDATE;
 IF NOT FOUND OR inv.revoked_at IS NOT NULL OR (inv.redeemed_by IS NULL AND inv.expires_at<=clock_timestamp()) OR NOT EXISTS(
 SELECT 1 FROM tf_community.clubs c JOIN tf_community.owner_club_pilot p ON p.club_id=c.id AND p.participant_id=c.founder_id AND p.active
 JOIN tf_community.club_members m ON m.club_id=c.id AND m.participant_id=c.founder_id AND m.state='accepted'
 WHERE c.id=inv.club_id AND c.state='active' AND c.founder_id=inv.issued_by)
 THEN RAISE EXCEPTION 'invite_unavailable' USING ERRCODE='P0002'; END IF;
 SELECT id INTO who FROM public.tf_participants WHERE recovery_hash=p_hash FOR UPDATE;
 IF FOUND THEN
  IF inv.redeemed_by IS DISTINCT FROM who OR NOT tf_community.invited_profile_allowed(p_hash) THEN RAISE EXCEPTION 'existing_profile' USING ERRCODE='23505'; END IF;
 ELSE
  IF inv.redeemed_by IS NOT NULL THEN RAISE EXCEPTION 'invite_unavailable' USING ERRCODE='P0002'; END IF;
  IF (SELECT count(*) FROM tf_community.invited_profiles)>=50 THEN RAISE EXCEPTION 'capacity' USING ERRCODE='23514'; END IF;
  INSERT INTO public.tf_participants(recovery_hash,name,city,age,age_group,owns_tfgun,gun_serial,consent_version)
  VALUES(p_hash,p_name,'',NULL,p_age_group,false,NULL,1) RETURNING id INTO who;
  INSERT INTO public.tf_profile_preferences(participant_id,handle,is_public,skin,avatar)
  VALUES(who,lower(replace(p_name,' ','-')),false,'play','silhouette');
  INSERT INTO tf_community.invited_profiles(participant_id) VALUES(who);
  INSERT INTO tf_community.club_join_pilot(participant_id) VALUES(who);
 END IF;
 result:=tf_community.club_access(p_hash,'redeem',NULL,p_invite);
 RETURN result||jsonb_build_object('registered',true);
END $$;
REVOKE ALL ON FUNCTION tf_community.invited_profile_allowed(text),tf_community.register_invited(text,text,text,text) FROM PUBLIC;
COMMIT;
