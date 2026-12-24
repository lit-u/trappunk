-- Adult single-club delegated QR pilot. Isolated QA before any live migration.
BEGIN;
CREATE TABLE tf_community.club_qr_permissions (
 club_id uuid NOT NULL,
 participant_id integer NOT NULL,
 referee boolean NOT NULL DEFAULT false,
 allow_assignment boolean NOT NULL DEFAULT false,
 PRIMARY KEY(club_id,participant_id),
 FOREIGN KEY(club_id,participant_id) REFERENCES tf_community.club_members(club_id,participant_id) ON DELETE CASCADE
);
CREATE TABLE tf_community.club_qr_audit (
 device text NOT NULL,
 attempt bigint NOT NULL,
 club_id uuid NOT NULL REFERENCES tf_community.clubs(id),
 operator_id integer NOT NULL REFERENCES public.tf_participants(id),
 recipient_id integer NOT NULL REFERENCES public.tf_participants(id),
 assigned_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 PRIMARY KEY(device,attempt),
 FOREIGN KEY(device,attempt) REFERENCES public.tf_attempt_owners(device,attempt)
);
REVOKE ALL ON tf_community.club_qr_permissions,tf_community.club_qr_audit FROM PUBLIC;
CREATE FUNCTION tf_community.club_qr_reset_membership() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
BEGIN
 IF OLD.state IS DISTINCT FROM NEW.state OR OLD.accepted_at IS DISTINCT FROM NEW.accepted_at THEN
  DELETE FROM tf_community.club_qr_permissions WHERE club_id=OLD.club_id AND participant_id=OLD.participant_id;
 END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION tf_community.club_qr_reset_membership() FROM PUBLIC;
CREATE TRIGGER club_qr_reset_membership AFTER UPDATE OF state,accepted_at ON tf_community.club_members
 FOR EACH ROW EXECUTE FUNCTION tf_community.club_qr_reset_membership();
CREATE FUNCTION tf_community.club_qr_adult(p_id integer) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
 SELECT EXISTS(SELECT 1 FROM public.tf_participants u WHERE u.id=p_id AND u.age_group IN ('18+','22+','60+') AND (u.age IS NULL OR u.age>=18)
 AND (EXISTS(SELECT 1 FROM tf_community.invited_profiles i WHERE i.participant_id=u.id AND i.active)
 OR EXISTS(SELECT 1 FROM tf_community.owner_club_pilot o WHERE o.participant_id=u.id AND o.active AND NOT EXISTS(SELECT 1 FROM tf_community.invited_profiles i WHERE i.participant_id=u.id AND NOT i.active))));
$$;
REVOKE ALL ON FUNCTION tf_community.club_qr_adult(integer) FROM PUBLIC;
CREATE FUNCTION tf_community.club_qr_permissions_action(p_hash text,p_club uuid,p_action text,p_target integer,p_value boolean) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE who integer; founder integer; official boolean; role_name text; roster jsonb; consent boolean;
BEGIN
 IF p_hash IS NULL OR p_hash !~ '^[0-9a-f]{64}$' OR p_club IS NULL OR p_action IS NULL OR p_action NOT IN ('load','consent','referee','authorize')
 OR (p_action='load' AND (p_target IS NOT NULL OR p_value IS NOT NULL))
 OR (p_action='consent' AND (p_target IS NOT NULL OR p_value IS NULL))
 OR (p_action='referee' AND (p_target IS NULL OR p_value IS NULL))
 OR (p_action='authorize' AND (p_target IS NULL OR p_value IS NOT NULL)) THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023'; END IF;
 PERFORM pg_advisory_xact_lock(827341,20261207);
 SELECT u.id INTO who FROM public.tf_participants u WHERE u.recovery_hash=p_hash FOR SHARE;
 IF NOT FOUND OR NOT tf_community.club_qr_adult(who) THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
 SELECT c.founder_id INTO founder FROM tf_community.clubs c JOIN tf_community.owner_club_pilot o ON o.club_id=c.id AND o.participant_id=c.founder_id AND o.active
 JOIN tf_community.club_members f ON f.club_id=c.id AND f.participant_id=c.founder_id AND f.state='accepted'
 JOIN tf_community.club_members m ON m.club_id=c.id AND m.participant_id=who AND m.state='accepted' WHERE c.id=p_club AND c.state='active' FOR SHARE OF c,o,f,m;
 IF NOT FOUND THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
 -- Lock enrollment rows while checking current permission, including in claim transaction.
 PERFORM 1 FROM tf_community.invited_profiles WHERE participant_id IN (who,p_target) FOR SHARE;
 PERFORM 1 FROM tf_community.owner_club_pilot WHERE participant_id IN (who,p_target) FOR SHARE;
 IF NOT tf_community.club_qr_adult(who) THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
 IF p_action IN ('referee','authorize') THEN
  PERFORM 1 FROM tf_community.club_members m JOIN public.tf_participants u ON u.id=m.participant_id WHERE m.club_id=p_club AND m.participant_id=p_target AND m.state='accepted' FOR SHARE OF m,u;
  IF NOT FOUND OR NOT tf_community.club_qr_adult(p_target) THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
 END IF;
 IF p_action='consent' THEN
  INSERT INTO tf_community.club_qr_permissions(club_id,participant_id,allow_assignment) VALUES(p_club,who,p_value)
  ON CONFLICT(club_id,participant_id) DO UPDATE SET allow_assignment=EXCLUDED.allow_assignment;
 ELSIF p_action='referee' THEN
  IF founder<>who OR p_target=who THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
  INSERT INTO tf_community.club_qr_permissions(club_id,participant_id,referee) VALUES(p_club,p_target,p_value)
  ON CONFLICT(club_id,participant_id) DO UPDATE SET referee=EXCLUDED.referee;
 END IF;
 official:=founder=who OR EXISTS(SELECT 1 FROM tf_community.club_qr_permissions WHERE club_id=p_club AND participant_id=who AND referee);
 role_name:=CASE WHEN founder=who THEN 'FOUNDER' WHEN official THEN 'REFEREE' ELSE 'MEMBER' END;
 IF p_action='authorize' THEN
  IF NOT official OR (p_target<>who AND NOT EXISTS(SELECT 1 FROM tf_community.club_qr_permissions WHERE club_id=p_club AND participant_id=p_target AND allow_assignment)) THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
  RETURN jsonb_build_object('operator',who,'recipient',p_target);
 END IF;
 SELECT coalesce((SELECT allow_assignment FROM tf_community.club_qr_permissions WHERE club_id=p_club AND participant_id=who),false) INTO consent;
 SELECT coalesce(jsonb_agg(jsonb_build_object('id',u.id,'nick',u.name,'ageGroup',u.age_group,'role',CASE WHEN u.id=founder THEN 'FOUNDER' WHEN coalesce(g.referee,false) THEN 'REFEREE' ELSE 'MEMBER' END,'allowAssignment',coalesce(g.allow_assignment,false),'self',u.id=who) ORDER BY u.name,u.id),'[]'::jsonb) INTO roster
 FROM tf_community.club_members m JOIN public.tf_participants u ON u.id=m.participant_id
 LEFT JOIN tf_community.club_qr_permissions g ON g.club_id=m.club_id AND g.participant_id=m.participant_id
 WHERE m.club_id=p_club AND m.state='accepted' AND tf_community.club_qr_adult(u.id)
 AND (u.id=who OR founder=who OR (official AND g.allow_assignment));
 RETURN jsonb_build_object('role',role_name,'allowAssignment',consent,'members',roster);
END $$;
REVOKE ALL ON FUNCTION tf_community.club_qr_permissions_action(text,uuid,text,integer,boolean) FROM PUBLIC;
CREATE FUNCTION tf_community.club_qr_record(p_hash text,p_club uuid,p_target integer,p_device text,p_attempt bigint,p_proof text,p_created boolean) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE a jsonb; saved tf_community.club_qr_audit%ROWTYPE;
BEGIN
 a:=tf_community.club_qr_permissions_action(p_hash,p_club,'authorize',p_target,NULL);
 IF NOT EXISTS(SELECT 1 FROM public.tf_attempt_owners x WHERE x.device=p_device AND x.attempt=p_attempt AND x.participant_id=p_target AND x.proof_id=p_proof AND x.school_id IS NULL) THEN RAISE EXCEPTION 'receipt_mismatch' USING ERRCODE='42501'; END IF;
 IF p_created IS TRUE THEN
 INSERT INTO tf_community.club_qr_audit(device,attempt,club_id,operator_id,recipient_id) VALUES(p_device,p_attempt,p_club,(a->>'operator')::integer,p_target)
 ON CONFLICT(device,attempt) DO NOTHING;
 END IF;
 SELECT * INTO saved FROM tf_community.club_qr_audit WHERE device=p_device AND attempt=p_attempt;
 IF NOT FOUND OR saved.club_id<>p_club OR saved.operator_id<>(a->>'operator')::integer OR saved.recipient_id<>p_target THEN RAISE EXCEPTION 'already_claimed' USING ERRCODE='23505'; END IF;
 RETURN true;
END $$;
REVOKE ALL ON FUNCTION tf_community.club_qr_record(text,uuid,integer,text,bigint,text,boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION tf_community.club_qr_permissions_action(text,uuid,text,integer,boolean) TO tf_owner_pilot_app;
GRANT EXECUTE ON FUNCTION tf_community.club_qr_record(text,uuid,integer,text,bigint,text,boolean) TO tf_owner_pilot_app;
COMMIT;
