-- Separate public club-card consent from ranking consent. Existing clubs private.
BEGIN;
CREATE TABLE tf_community.club_directory (
 club_id uuid PRIMARY KEY REFERENCES tf_community.clubs(id),
 listed boolean NOT NULL DEFAULT false
);
CREATE TABLE tf_community.club_join_pilot (
 participant_id integer PRIMARY KEY REFERENCES public.tf_participants(id),
 active boolean NOT NULL DEFAULT true
);
CREATE TABLE tf_community.club_invites (
 token_hash text PRIMARY KEY CHECK(token_hash ~ '^[0-9a-f]{64}$'),
 club_id uuid NOT NULL REFERENCES tf_community.clubs(id),
 issued_by integer NOT NULL REFERENCES public.tf_participants(id),
 issued_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 expires_at timestamptz NOT NULL,
 redeemed_by integer REFERENCES public.tf_participants(id),
 redeemed_at timestamptz,
 revoked_at timestamptz,
 CHECK((redeemed_by IS NULL)=(redeemed_at IS NULL))
);
CREATE INDEX club_invites_scope ON tf_community.club_invites(club_id,issued_at);
REVOKE ALL ON tf_community.club_directory,tf_community.club_join_pilot,tf_community.club_invites FROM PUBLIC;
CREATE FUNCTION tf_community.reset_listing_on_edit() RETURNS trigger
 LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
BEGIN
 IF (OLD.name,OLD.city,OLD.country,OLD.emblem,OLD.theme,OLD.state,OLD.founder_id)
 IS DISTINCT FROM (NEW.name,NEW.city,NEW.country,NEW.emblem,NEW.theme,NEW.state,NEW.founder_id) THEN
  UPDATE tf_community.club_directory SET listed=false WHERE club_id=NEW.id;
 END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION tf_community.reset_listing_on_edit() FROM PUBLIC;
CREATE TRIGGER club_directory_reset AFTER UPDATE OF name,city,country,emblem,theme,state,founder_id ON tf_community.clubs FOR EACH ROW EXECUTE FUNCTION tf_community.reset_listing_on_edit();
CREATE FUNCTION tf_community.public_clubs() RETURNS jsonb
 LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
 SELECT coalesce(jsonb_agg(to_jsonb(x) ORDER BY x.name,x.city),'[]'::jsonb) FROM (
 SELECT c.name,c.city,c.country,c.emblem,c.theme
 FROM tf_community.clubs c JOIN tf_community.club_directory d ON d.club_id=c.id AND d.listed
 JOIN tf_community.owner_club_pilot p ON p.club_id=c.id AND p.participant_id=c.founder_id AND p.active
 JOIN tf_community.club_members m ON m.club_id=c.id AND m.participant_id=c.founder_id AND m.state='accepted'
 WHERE c.state='active' ORDER BY c.name,c.city,c.id LIMIT 200
 ) x
$$;
CREATE FUNCTION tf_community.club_access(p_hash text,p_action text,p_listed boolean,p_invite_hash text) RETURNS jsonb
 LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE who integer; club uuid; inv tf_community.club_invites%ROWTYPE; info jsonb; age_ok boolean; pending integer;
BEGIN
 IF p_hash IS NULL OR p_hash !~ '^[0-9a-f]{64}$' OR p_action IS NULL OR p_action NOT IN ('load','listClub','issue','revokeAll','redeem','memberships') THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023'; END IF;
 PERFORM pg_advisory_xact_lock(827341,20261207);
 SELECT m.id,((m.age IS NULL OR m.age>=18) AND m.age_group IN ('18+','22+','60+')) INTO who,age_ok FROM public.tf_participants m WHERE m.recovery_hash=p_hash FOR UPDATE OF m;
 IF NOT FOUND THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
 IF p_action IN ('redeem','memberships') THEN
  IF age_ok IS DISTINCT FROM true OR NOT EXISTS(SELECT 1 FROM tf_community.club_join_pilot p WHERE p.participant_id=who AND p.active) THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
  IF p_action='redeem' THEN
   IF p_invite_hash IS NULL OR p_invite_hash !~ '^[0-9a-f]{64}$' THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023'; END IF;
   SELECT * INTO inv FROM tf_community.club_invites i WHERE i.token_hash=p_invite_hash FOR UPDATE;
   IF NOT FOUND OR inv.revoked_at IS NOT NULL OR (inv.redeemed_by IS NOT NULL AND inv.redeemed_by<>who)
    OR (inv.redeemed_by IS NULL AND inv.expires_at<=clock_timestamp())
    OR inv.issued_by=who
    OR NOT EXISTS(SELECT 1 FROM tf_community.clubs c JOIN tf_community.owner_club_pilot p ON p.club_id=c.id AND p.participant_id=c.founder_id AND p.active JOIN tf_community.club_members m ON m.club_id=c.id AND m.participant_id=c.founder_id AND m.state='accepted' WHERE c.id=inv.club_id AND c.state='active' AND c.founder_id=inv.issued_by)
   THEN RAISE EXCEPTION 'invite_unavailable' USING ERRCODE='P0002'; END IF;
   IF inv.redeemed_by IS NULL THEN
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
REVOKE ALL ON FUNCTION tf_community.public_clubs(),tf_community.club_access(text,text,boolean,text) FROM PUBLIC;
COMMIT;
