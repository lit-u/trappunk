-- Apply after QR signup, club-edit-v2 and multi-clubhome. No row changes at migration time.
-- Existing adults only; at least one signed standalone QR receipt to found a club; no TFGUN ownership, transfer or youth access.
BEGIN;
CREATE OR REPLACE FUNCTION tf_community.owner_club(p_hash text,p_action text,p_name text,p_label text,p_city text,p_country text,p_emblem text,p_theme text,p_adult boolean) RETURNS jsonb
 LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE who integer; club uuid; output jsonb; can_create boolean; has_verified boolean; has_membership boolean;
BEGIN
 IF p_hash IS NULL OR p_hash !~ '^[0-9a-f]{64}$' OR p_action IS NULL OR p_action NOT IN ('load','create','edit') THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023'; END IF;
 PERFORM pg_advisory_xact_lock(827341,20261207);
 SELECT m.id,p.club_id INTO who,club
 FROM public.tf_participants m LEFT JOIN tf_community.owner_club_pilot p ON p.participant_id=m.id
 WHERE m.recovery_hash=p_hash AND (m.age IS NULL OR m.age>=18)
 AND ((p.active AND (m.age_group IS NULL OR m.age_group IN ('18+','22+','60+')) AND NOT EXISTS(SELECT 1 FROM tf_community.invited_profiles i WHERE i.participant_id=m.id AND NOT i.active)) OR
      (p.participant_id IS NULL AND tf_community.invited_profile_allowed(p_hash)))
 FOR UPDATE OF m;
 IF NOT FOUND THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
 SELECT EXISTS(SELECT 1 FROM public.tf_attempt_owners a WHERE a.participant_id=who AND a.school_id IS NULL) INTO has_verified;
 SELECT EXISTS(SELECT 1 FROM tf_community.club_members cm JOIN tf_community.clubs c ON c.id=cm.club_id WHERE cm.participant_id=who AND cm.state='accepted' AND c.state='active') INTO has_membership;
 can_create:=club IS NULL AND has_verified AND NOT has_membership;
 IF p_action IN ('create','edit') THEN
  IF p_name IS NULL OR char_length(p_name) NOT BETWEEN 2 AND 40 OR p_label IS NULL OR p_label !~ '^[A-Z0-9][A-Z0-9 -]{0,19}$' OR p_city IS NULL OR char_length(p_city)>40 OR p_country IS NULL OR (p_country<>'' AND p_country !~ '^[A-Z]{2}$') OR p_emblem IS NULL OR p_emblem NOT IN ('clay','fox','owl','rocket','wave','bolt','crown','star','alien','stone','chili','skull','tooth','cockroach','mushroom','shrimp','ufo','lobster','underpants','troll') OR p_theme IS NULL OR p_theme NOT IN ('violet','ocean','forest','sunset','pink','lime','black') THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023'; END IF;
 END IF;
 IF p_action='create' AND club IS NULL THEN
  IF NOT can_create OR p_adult IS DISTINCT FROM true THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
  INSERT INTO tf_community.clubs(name,label,city,country,founder_id,emblem,theme) VALUES(p_name,p_label,p_city,p_country,who,p_emblem,p_theme) RETURNING id INTO club;
  INSERT INTO tf_community.club_members(club_id,participant_id,state,accepted_at) VALUES(club,who,'accepted',clock_timestamp());
  INSERT INTO tf_community.owner_club_pilot(participant_id,club_id) VALUES(who,club)
  ON CONFLICT(participant_id) DO UPDATE SET club_id=excluded.club_id WHERE tf_community.owner_club_pilot.active;
  can_create:=false;
  has_membership:=true;
 ELSIF p_action='edit' THEN
  UPDATE tf_community.clubs c SET name=p_name,label=p_label,city=p_city,country=p_country,emblem=p_emblem,theme=p_theme
  WHERE c.id=club AND c.founder_id=who AND c.state='active' AND EXISTS(SELECT 1 FROM tf_community.club_members m WHERE m.club_id=c.id AND m.participant_id=who AND m.state='accepted');
  IF NOT FOUND THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
 END IF;
 SELECT jsonb_build_object('name',c.name,'city',c.city,'country',c.country,'emblem',c.emblem,'theme',c.theme,
  'members',(SELECT count(*) FROM tf_community.club_members m WHERE m.club_id=c.id AND m.state='accepted'),
  'mySeries',(SELECT count(*) FROM public.tf_attempt_owners a WHERE a.participant_id=who AND a.school_id IS NULL))
 INTO output FROM tf_community.clubs c WHERE c.id=club AND c.founder_id=who AND c.state='active'
 AND EXISTS(SELECT 1 FROM tf_community.club_members m WHERE m.club_id=c.id AND m.participant_id=who AND m.state='accepted');
 RETURN jsonb_build_object('club',output,'canCreate',can_create,'hasVerifiedSeries',has_verified,'hasMembership',has_membership);
END $$;

CREATE OR REPLACE FUNCTION tf_community.club_access(p_hash text,p_action text,p_listed boolean,p_invite_hash text) RETURNS jsonb
 LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE who integer; club uuid; inv tf_community.club_invites%ROWTYPE; info jsonb; age_ok boolean; pending integer;
BEGIN
 IF p_hash IS NULL OR p_hash !~ '^[0-9a-f]{64}$' OR p_action IS NULL OR p_action NOT IN ('load','listClub','issue','revokeAll','redeem','memberships') THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023'; END IF;
 PERFORM pg_advisory_xact_lock(827341,20261207);
 SELECT m.id,((m.age IS NULL OR m.age>=18) AND m.age_group IN ('18+','22+','60+')) INTO who,age_ok FROM public.tf_participants m WHERE m.recovery_hash=p_hash FOR UPDATE OF m;
 IF NOT FOUND THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
 IF p_action IN ('redeem','memberships') THEN
  IF age_ok IS DISTINCT FROM true OR NOT tf_community.invited_profile_allowed(p_hash) OR NOT EXISTS(SELECT 1 FROM tf_community.club_join_pilot p WHERE p.participant_id=who AND p.active) THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
  IF p_action='redeem' THEN
   IF p_invite_hash IS NULL OR p_invite_hash !~ '^[0-9a-f]{64}$' THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023'; END IF;
   SELECT * INTO inv FROM tf_community.club_invites i WHERE i.token_hash=p_invite_hash FOR UPDATE;
   IF NOT FOUND OR inv.revoked_at IS NOT NULL OR (inv.redeemed_by IS NOT NULL AND inv.redeemed_by<>who)
    OR (inv.redeemed_by IS NULL AND inv.expires_at<=clock_timestamp())
    OR inv.issued_by=who
    OR NOT EXISTS(SELECT 1 FROM tf_community.clubs c JOIN tf_community.owner_club_pilot p ON p.club_id=c.id AND p.participant_id=c.founder_id AND p.active JOIN tf_community.club_members m ON m.club_id=c.id AND m.participant_id=c.founder_id AND m.state='accepted' WHERE c.id=inv.club_id AND c.state='active' AND c.founder_id=inv.issued_by)
   THEN RAISE EXCEPTION 'invite_unavailable' USING ERRCODE='P0002'; END IF;
   IF inv.redeemed_by IS NULL THEN
    IF EXISTS(SELECT 1 FROM tf_community.club_members cm JOIN tf_community.clubs c ON c.id=cm.club_id WHERE cm.participant_id=who AND cm.state='accepted' AND c.state='active') THEN RAISE EXCEPTION 'already_member' USING ERRCODE='23505'; END IF;
    IF EXISTS(SELECT 1 FROM tf_community.club_members m WHERE m.club_id=inv.club_id AND m.participant_id=who) THEN RAISE EXCEPTION 'already_member' USING ERRCODE='23505'; END IF;
    IF (SELECT count(*) FROM tf_community.club_members m WHERE m.club_id=inv.club_id AND m.state IN ('accepted','invited'))>=50 THEN RAISE EXCEPTION 'capacity' USING ERRCODE='23514'; END IF;
    INSERT INTO tf_community.club_members(club_id,participant_id,state,accepted_at) VALUES(inv.club_id,who,'accepted',clock_timestamp());
    UPDATE tf_community.club_invites SET redeemed_by=who,redeemed_at=clock_timestamp() WHERE token_hash=p_invite_hash;
   END IF;
  END IF;
  SELECT coalesce(jsonb_agg(to_jsonb(x) ORDER BY x.name),'[]'::jsonb) INTO info FROM (
   SELECT c.name,c.city,c.country,c.emblem,c.theme FROM tf_community.club_members m JOIN tf_community.clubs c ON c.id=m.club_id
   WHERE m.participant_id=who AND m.state='accepted' AND c.state='active' LIMIT 50
  ) x;
  RETURN jsonb_build_object('memberships',info);
 END IF;
 SELECT c.id INTO club FROM tf_community.owner_club_pilot p JOIN tf_community.clubs c ON c.id=p.club_id AND c.founder_id=p.participant_id
 JOIN tf_community.club_members m ON m.club_id=c.id AND m.participant_id=who AND m.state='accepted'
 JOIN public.tf_participants u ON u.id=who
 WHERE p.participant_id=who AND p.active AND c.state='active' AND (u.age IS NULL OR u.age>=18) AND (u.age_group IS NULL OR u.age_group IN ('18+','22+','60+'));
 IF NOT FOUND THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
 IF p_action='listClub' THEN
  IF p_listed IS NULL THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023'; END IF;
  INSERT INTO tf_community.club_directory(club_id,listed) VALUES(club,p_listed) ON CONFLICT(club_id) DO UPDATE SET listed=excluded.listed;
 ELSIF p_action='issue' THEN
  IF p_invite_hash IS NULL OR p_invite_hash !~ '^[0-9a-f]{64}$' THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023'; END IF;
  IF (SELECT count(*) FROM tf_community.club_invites i WHERE i.club_id=club AND i.issued_at>clock_timestamp()-interval '24 hours')>=10 OR
     (SELECT count(*) FROM tf_community.club_invites i WHERE i.club_id=club AND i.revoked_at IS NULL AND i.redeemed_at IS NULL AND i.expires_at>clock_timestamp())>=10 THEN RAISE EXCEPTION 'capacity' USING ERRCODE='23514'; END IF;
  INSERT INTO tf_community.club_invites(token_hash,club_id,issued_by,expires_at) VALUES(p_invite_hash,club,who,clock_timestamp()+interval '7 days');
 ELSIF p_action='revokeAll' THEN
  UPDATE tf_community.club_invites SET revoked_at=clock_timestamp() WHERE club_id=club AND revoked_at IS NULL AND redeemed_at IS NULL;
 END IF;
 SELECT count(*)::int INTO pending FROM tf_community.club_invites i WHERE i.club_id=club AND i.revoked_at IS NULL AND i.redeemed_at IS NULL AND i.expires_at>clock_timestamp();
 RETURN jsonb_build_object('listed',coalesce((SELECT d.listed FROM tf_community.club_directory d WHERE d.club_id=club),false),'pending',pending);
END $$;

COMMIT;
