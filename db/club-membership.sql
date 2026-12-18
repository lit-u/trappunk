-- Additive, private adult club membership administration; does not open admissions.
BEGIN;
CREATE FUNCTION tf_community.club_membership(p_hash text,p_action text,p_club uuid,p_member integer) RETURNS jsonb
 LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE who integer; is_owner boolean; is_invited boolean; actor_age smallint; actor_group text; target integer; info jsonb; team_ids uuid[];
BEGIN
 IF p_hash IS NULL OR p_hash !~ '^[0-9a-f]{64}$' OR p_action IS NULL OR p_action NOT IN ('load','leave','remove')
 OR (p_action='load' AND (p_club IS NOT NULL OR p_member IS NOT NULL))
 OR (p_action='leave' AND (p_club IS NULL OR p_member IS NOT NULL))
 OR (p_action='remove' AND (p_club IS NULL OR p_member IS NULL OR p_member<=0))
 THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023'; END IF;
 PERFORM pg_advisory_xact_lock(827341,20261207);
 SELECT u.id,u.age,u.age_group INTO who,actor_age,actor_group FROM public.tf_participants u WHERE u.recovery_hash=p_hash FOR UPDATE;
 IF NOT FOUND OR (actor_age IS NOT NULL AND actor_age<18) THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
 SELECT EXISTS(SELECT 1 FROM tf_community.owner_club_pilot o WHERE o.participant_id=who AND o.active) AND (actor_group IS NULL OR actor_group IN ('18+','22+','60+')),
 EXISTS(SELECT 1 FROM tf_community.invited_profiles i JOIN tf_community.club_join_pilot j USING(participant_id) WHERE i.participant_id=who AND i.active AND j.active) AND coalesce(actor_group IN ('18+','22+','60+'),false)
 INTO is_owner,is_invited;
 IF NOT (is_owner OR is_invited) THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
 IF p_action<>'load' THEN
  IF NOT EXISTS(SELECT 1 FROM tf_community.clubs c JOIN tf_community.owner_club_pilot o ON o.club_id=c.id AND o.participant_id=c.founder_id AND o.active
    JOIN tf_community.club_members f ON f.club_id=c.id AND f.participant_id=c.founder_id AND f.state='accepted'
    JOIN tf_community.club_members m ON m.club_id=c.id AND m.participant_id=who AND m.state='accepted'
    WHERE c.id=p_club AND c.state='active' AND ((is_owner AND c.founder_id=who) OR (is_invited AND c.founder_id<>who))) THEN
    RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
  IF p_action='remove' THEN
   IF NOT is_owner OR p_member=who OR NOT EXISTS(SELECT 1 FROM tf_community.clubs c WHERE c.id=p_club AND c.founder_id=who) THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
   target:=p_member;
  ELSE
   IF NOT is_invited OR EXISTS(SELECT 1 FROM tf_community.clubs c WHERE c.id=p_club AND c.founder_id=who) THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
   target:=who;
  END IF;
  UPDATE tf_community.club_members SET state='former',charts_public=false
   WHERE club_id=p_club AND participant_id=target AND state='accepted';
  IF NOT FOUND THEN RAISE EXCEPTION 'not_available' USING ERRCODE='P0002'; END IF;
  SELECT coalesce(array_agg(t.id),ARRAY[]::uuid[]) INTO team_ids FROM tf_community.teams t JOIN tf_community.members m ON m.team_id=t.id
   WHERE t.club_id=p_club AND t.state<>'archived' AND m.participant_id=target AND m.state='accepted';
  UPDATE tf_community.teams SET state='archived',archived_at=clock_timestamp(),charts_public=false WHERE id=ANY(team_ids);
  UPDATE tf_community.members SET state='former',category=NULL WHERE team_id=ANY(team_ids) AND state IN ('accepted','invited');
  UPDATE tf_community.members m SET state='former',category=NULL FROM tf_community.teams t
   WHERE m.team_id=t.id AND t.club_id=p_club AND m.participant_id=target AND m.state IN ('accepted','invited');
  UPDATE tf_community.club_life_preferences SET share_since=NULL,birthday_md=NULL WHERE club_id=p_club AND participant_id=target;
  UPDATE tf_community.club_honors SET revoked_at=clock_timestamp() WHERE club_id=p_club AND participant_id=target AND revoked_at IS NULL;
  DELETE FROM tf_community.club_calendar_rsvp WHERE club_id=p_club AND participant_id=target;
  -- Preserve personal account, QR receipts, and prior club posts. No re-admission here.
 END IF;
 SELECT coalesce(jsonb_agg(to_jsonb(x) ORDER BY x.name,x.id),'[]'::jsonb) INTO info FROM (
  SELECT c.id,c.name,c.city,c.country,c.emblem,c.theme,(c.founder_id=who) AS owner,
   (SELECT coalesce(jsonb_agg(jsonb_build_object('self',r.participant_id=who,'founder',r.participant_id=c.founder_id,
    'handle',coalesce(f.handle,lower(replace(u.name,' ','-'))),'avatar',coalesce(f.avatar,'silhouette')) ||
    CASE WHEN c.founder_id=who AND r.participant_id<>who THEN jsonb_build_object('memberId',r.participant_id) ELSE '{}'::jsonb END
    ORDER BY (r.participant_id=c.founder_id) DESC,r.created_at,r.participant_id),'[]'::jsonb)
    FROM tf_community.club_members r JOIN public.tf_participants u ON u.id=r.participant_id
    LEFT JOIN public.tf_profile_preferences f ON f.participant_id=u.id WHERE r.club_id=c.id AND r.state='accepted') AS members
  FROM tf_community.clubs c JOIN tf_community.owner_club_pilot o ON o.club_id=c.id AND o.participant_id=c.founder_id AND o.active
  JOIN tf_community.club_members founder ON founder.club_id=c.id AND founder.participant_id=c.founder_id AND founder.state='accepted'
  JOIN tf_community.club_members own ON own.club_id=c.id AND own.participant_id=who AND own.state='accepted'
  WHERE c.state='active' AND ((is_owner AND c.founder_id=who) OR (is_invited AND c.founder_id<>who))
  ORDER BY c.name,c.id LIMIT 50
 ) x;
 RETURN jsonb_build_object('clubs',info);
END $$;
REVOKE ALL ON FUNCTION tf_community.club_membership(text,text,uuid,integer) FROM PUBLIC;
-- Explicit runtime EXECUTE grant after review; no direct club table grants.
COMMIT;
