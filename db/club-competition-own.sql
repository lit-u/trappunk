-- Add read-only personal club competition history. Existing adult access policy unchanged.
BEGIN;
CREATE FUNCTION tf_community.club_competition_own(p_hash text,p_club uuid,p_page integer) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE who integer; result jsonb;
BEGIN
 IF p_page IS NULL OR p_page NOT BETWEEN 0 AND 1000 THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023'; END IF;
 PERFORM tf_community.club_qr_permissions_action(p_hash,p_club,'load',NULL,NULL);
 SELECT id INTO who FROM public.tf_participants WHERE recovery_hash=p_hash;
 IF NOT tf_community.club_qr_adult(who) THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
 WITH events AS (
  SELECT e.id,e.name,e.event_date,e.category,e.h,e.c,e.programs FROM tf_community.club_competitions e WHERE e.club_id=p_club AND e.state='finished' AND EXISTS(SELECT 1 FROM tf_community.club_competition_entries x WHERE x.event_id=e.id AND x.participant_id=who)
 ), totals AS (
  SELECT e.id,s.participant_id,sum(a.score)::int AS total FROM events e JOIN tf_community.club_competition_slots s ON s.event_id=e.id JOIN public.tf_attempt_owners a USING(device,attempt) GROUP BY e.id,s.participant_id,e.programs HAVING count(*)=cardinality(e.programs)
 ), ranked AS (
  SELECT id,participant_id,total,rank() OVER(PARTITION BY id ORDER BY total DESC)::int AS place,count(*) OVER(PARTITION BY id)::int AS entrants FROM totals
 ), own AS (
  SELECT e.id,e.name,e.event_date AS date,e.category,e.h,e.c,cardinality(e.programs)*25 AS maximum,r.total,r.place,r.entrants FROM ranked r JOIN events e ON e.id=r.id WHERE r.participant_id=who ORDER BY e.event_date DESC,e.id LIMIT 50 OFFSET p_page*50
 )
 SELECT coalesce(jsonb_agg(to_jsonb(own) ORDER BY date DESC,id),'[]'::jsonb) INTO result FROM own;
 RETURN jsonb_build_object('results',result,'page',p_page);
END $$;
REVOKE ALL ON FUNCTION tf_community.club_competition_own(text,uuid,integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION tf_community.club_competition_own(text,uuid,integer) TO tf_owner_pilot_app;
COMMIT;
