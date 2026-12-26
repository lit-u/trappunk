-- Persistent adult club competition pilot. Apply after club-qr-delegation.sql, isolated QA only.
BEGIN;
CREATE TABLE tf_community.club_competitions (
 id uuid PRIMARY KEY,
 club_id uuid NOT NULL REFERENCES tf_community.clubs(id),
 name text NOT NULL CHECK(char_length(name) BETWEEN 1 AND 60),
 event_date date NOT NULL,
 category text NOT NULL CHECK(category IN ('all','18+','22+','60+')),
 h smallint NOT NULL CHECK(h BETWEEN 1 AND 3),
 c smallint NOT NULL CHECK(c BETWEEN 1 AND 2),
 programs smallint[] NOT NULL CHECK(cardinality(programs) BETWEEN 1 AND 8 AND array_position(programs,NULL::smallint) IS NULL AND programs <@ ARRAY[1,2,3,4,5,6,7,8,9,10]::smallint[]),
 state text NOT NULL DEFAULT 'draft' CHECK(state IN ('draft','running','finished','cancelled')),
 created_by integer NOT NULL REFERENCES public.tf_participants(id),
 created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 started_at timestamptz,
 ended_at timestamptz
);
CREATE UNIQUE INDEX club_competitions_one_running ON tf_community.club_competitions(club_id) WHERE state='running';
CREATE INDEX club_competitions_history ON tf_community.club_competitions(club_id,created_at DESC,id);
CREATE TABLE tf_community.club_competition_entries (
 event_id uuid NOT NULL REFERENCES tf_community.club_competitions(id),
 participant_id integer NOT NULL REFERENCES public.tf_participants(id),
 position integer NOT NULL CHECK(position BETWEEN 1 AND 64),
 PRIMARY KEY(event_id,participant_id),
 UNIQUE(event_id,position)
);
CREATE TABLE tf_community.club_competition_slots (
 event_id uuid NOT NULL,
 participant_id integer NOT NULL,
 round integer NOT NULL CHECK(round BETWEEN 1 AND 8),
 device text NOT NULL,
 attempt bigint NOT NULL,
 PRIMARY KEY(event_id,participant_id,round),
 UNIQUE(device,attempt),
 FOREIGN KEY(event_id,participant_id) REFERENCES tf_community.club_competition_entries(event_id,participant_id),
 FOREIGN KEY(device,attempt) REFERENCES tf_community.club_qr_audit(device,attempt)
);
REVOKE ALL ON tf_community.club_competitions,tf_community.club_competition_entries,tf_community.club_competition_slots FROM PUBLIC;
CREATE FUNCTION tf_community.club_competition_eligible(p_club uuid,p_id integer,p_category text) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
 SELECT EXISTS(SELECT 1 FROM tf_community.club_members m
 JOIN public.tf_participants u ON u.id=m.participant_id
 JOIN tf_community.club_qr_permissions g ON g.club_id=m.club_id AND g.participant_id=m.participant_id AND g.allow_assignment
 WHERE m.club_id=p_club AND m.participant_id=p_id AND m.state='accepted'
 AND tf_community.club_qr_adult(p_id) AND (p_category='all' OR u.age_group=p_category));
$$;
REVOKE ALL ON FUNCTION tf_community.club_competition_eligible(uuid,integer,text) FROM PUBLIC;
-- Internal view, never grant directly. Only current consented entrants are identifiable.
CREATE FUNCTION tf_community.club_competition_view(p_event uuid) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
 WITH e AS (SELECT * FROM tf_community.club_competitions WHERE id=p_event),
 cells AS (
  SELECT x.position,x.participant_id,u.name,
   tf_community.club_competition_eligible(e.club_id,x.participant_id,e.category) AS eligible,
   g.round,g.program,a.score
  FROM e JOIN tf_community.club_competition_entries x ON x.event_id=e.id
  JOIN public.tf_participants u ON u.id=x.participant_id
  CROSS JOIN LATERAL unnest(e.programs) WITH ORDINALITY AS g(program,round)
  LEFT JOIN tf_community.club_competition_slots s ON s.event_id=e.id AND s.participant_id=x.participant_id AND s.round=g.round
  LEFT JOIN public.tf_attempt_owners a ON a.device=s.device AND a.attempt=s.attempt
 ), rows AS (
  SELECT position,participant_id,name,eligible,jsonb_agg(CASE WHEN eligible THEN score ELSE NULL END ORDER BY round) AS scores,
    CASE WHEN eligible THEN sum(score)::integer ELSE NULL END AS total,eligible AND bool_and(score IS NOT NULL) AS complete
  FROM cells GROUP BY position,participant_id,name,eligible
 ), ranks AS (SELECT participant_id,rank() OVER(ORDER BY total DESC)::integer AS rank FROM rows WHERE complete),
 nxt AS (SELECT participant_id,round,program,position,name FROM cells WHERE eligible AND score IS NULL ORDER BY round,position LIMIT 1)
 SELECT jsonb_build_object('id',e.id,'name',e.name,'date',e.event_date,'category',e.category,'h',e.h,'c',e.c,'programs',e.programs,'state',e.state,
 'rows',(SELECT coalesce(jsonb_agg(jsonb_build_object('position',r.position,'id',CASE WHEN r.eligible THEN r.participant_id END,'nick',CASE WHEN r.eligible THEN r.name END,'eligible',r.eligible,'scores',r.scores,'total',r.total,'complete',r.complete,'rank',k.rank) ORDER BY r.position),'[]'::jsonb) FROM rows r LEFT JOIN ranks k USING(participant_id)),
 'next',CASE WHEN e.state='running' THEN (SELECT jsonb_build_object('id',participant_id,'round',round,'program',program,'position',position,'nick',name) FROM nxt) ELSE NULL END)
 FROM e;
$$;
REVOKE ALL ON FUNCTION tf_community.club_competition_view(uuid) FROM PUBLIC;
CREATE FUNCTION tf_community.club_competition_action(p_hash text,p_club uuid,p_action text,p_event uuid,p_config jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE auth jsonb; who integer; e tf_community.club_competitions%ROWTYPE; new_event uuid; nm text; dt date; cat text; hh smallint; cc smallint; ps smallint[]; ids integer[]; page integer; result jsonb;
BEGIN
 IF p_action IS NULL OR p_action NOT IN ('list','load','prepare','copy','start','cancel') OR p_config IS NULL OR jsonb_typeof(p_config)<>'object'
 OR (p_action='list' AND p_event IS NOT NULL) OR (p_action<>'list' AND p_event IS NULL) THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023'; END IF;
 auth:=tf_community.club_qr_permissions_action(p_hash,p_club,'load',NULL,NULL);
 IF auth->>'role' NOT IN ('FOUNDER','REFEREE') THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
 SELECT u.id INTO who FROM public.tf_participants u WHERE u.recovery_hash=p_hash;
 IF p_action='list' THEN
  page:=coalesce((p_config->>'page')::integer,0);
  IF page NOT BETWEEN 0 AND 1000 THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023'; END IF;
  SELECT coalesce(jsonb_agg(to_jsonb(x) ORDER BY x.created_at DESC,x.id),'[]'::jsonb) INTO result FROM (
    SELECT id,name,event_date AS date,state,created_at FROM tf_community.club_competitions WHERE club_id=p_club ORDER BY created_at DESC,id LIMIT 50 OFFSET page*50
  ) x;
  RETURN jsonb_build_object('events',result,'page',page,'members',auth->'members','active',(SELECT id FROM tf_community.club_competitions WHERE club_id=p_club AND state='running'));
 END IF;
 IF p_action<>'prepare' THEN
  SELECT * INTO e FROM tf_community.club_competitions WHERE id=p_event AND club_id=p_club FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
 END IF;
 IF p_action IN ('prepare','copy') THEN
  IF p_action='prepare' THEN
   new_event:=p_event; nm:=btrim(p_config->>'name'); dt:=(p_config->>'date')::date; cat:=p_config->>'category'; hh:=(p_config->>'h')::smallint; cc:=(p_config->>'c')::smallint;
   IF jsonb_typeof(p_config->'programs') IS DISTINCT FROM 'array' OR jsonb_typeof(p_config->'roster') IS DISTINCT FROM 'array' THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023'; END IF;
   SELECT array_agg(v::smallint ORDER BY i) INTO ps FROM jsonb_array_elements_text(p_config->'programs') WITH ORDINALITY AS a(v,i);
   SELECT array_agg(v::integer ORDER BY i) INTO ids FROM jsonb_array_elements_text(p_config->'roster') WITH ORDINALITY AS a(v,i);
  ELSE
   new_event:=(p_config->>'newId')::uuid; nm:=e.name; dt:=(p_config->>'date')::date; cat:=e.category; hh:=e.h; cc:=e.c; ps:=e.programs;
   SELECT array_agg(participant_id ORDER BY position) INTO ids FROM tf_community.club_competition_entries WHERE event_id=e.id;
  END IF;
  IF new_event IS NULL OR nm IS NULL OR char_length(nm) NOT BETWEEN 1 AND 60 OR nm ~ '[[:cntrl:]]' OR dt IS NULL OR dt NOT BETWEEN DATE '2020-01-01' AND DATE '2100-12-31'
   OR cat IS NULL OR cat NOT IN ('all','18+','22+','60+') OR hh IS NULL OR hh NOT BETWEEN 1 AND 3 OR cc IS NULL OR cc NOT BETWEEN 1 AND 2
   OR ps IS NULL OR cardinality(ps) NOT BETWEEN 1 AND 8 OR array_position(ps,NULL::smallint) IS NOT NULL OR NOT ps <@ ARRAY[1,2,3,4,5,6,7,8,9,10]::smallint[]
   OR ids IS NULL OR cardinality(ids) NOT BETWEEN 1 AND 64 OR cardinality(ids)<>(SELECT count(DISTINCT id) FROM unnest(ids) id)
   THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023'; END IF;
  IF EXISTS(SELECT 1 FROM unnest(ids) id WHERE NOT tf_community.club_competition_eligible(p_club,id,cat)) THEN RAISE EXCEPTION 'ineligible_roster' USING ERRCODE='42501'; END IF;
  INSERT INTO tf_community.club_competitions(id,club_id,name,event_date,category,h,c,programs,created_by) VALUES(new_event,p_club,nm,dt,cat,hh,cc,ps,who);
  INSERT INTO tf_community.club_competition_entries(event_id,participant_id,position) SELECT new_event,id,i::integer FROM unnest(ids) WITH ORDINALITY AS a(id,i);
  RETURN tf_community.club_competition_view(new_event);
 ELSIF p_action='start' THEN
  IF e.state<>'draft' THEN RAISE EXCEPTION 'event_state' USING ERRCODE='55000'; END IF;
  IF EXISTS(SELECT 1 FROM tf_community.club_competitions WHERE club_id=p_club AND state='running') THEN RAISE EXCEPTION 'event_running' USING ERRCODE='55000'; END IF;
  IF EXISTS(SELECT 1 FROM tf_community.club_competition_entries x WHERE x.event_id=e.id AND NOT tf_community.club_competition_eligible(p_club,x.participant_id,e.category)) THEN RAISE EXCEPTION 'ineligible_roster' USING ERRCODE='42501'; END IF;
  UPDATE tf_community.club_competitions SET state='running',started_at=clock_timestamp() WHERE id=e.id;
 ELSIF p_action='cancel' THEN
  IF e.state NOT IN ('draft','running') THEN RAISE EXCEPTION 'event_state' USING ERRCODE='55000'; END IF;
  UPDATE tf_community.club_competitions SET state='cancelled',ended_at=clock_timestamp() WHERE id=e.id;
 END IF;
 RETURN tf_community.club_competition_view(e.id);
END $$;
REVOKE ALL ON FUNCTION tf_community.club_competition_action(text,uuid,text,uuid,jsonb) FROM PUBLIC;
-- Must run in the same transaction as signature verification, canonical insert and delegated audit.
CREATE FUNCTION tf_community.club_competition_record(p_hash text,p_club uuid,p_event uuid,p_target integer,p_round integer,p_device text,p_attempt bigint,p_proof text,p_created boolean) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE auth jsonb; e tf_community.club_competitions%ROWTYPE; a public.tf_attempt_owners%ROWTYPE; prior tf_community.club_competition_slots%ROWTYPE; first_missing integer;
BEGIN
 auth:=tf_community.club_qr_permissions_action(p_hash,p_club,'authorize',p_target,NULL);
 SELECT * INTO e FROM tf_community.club_competitions WHERE id=p_event AND club_id=p_club FOR UPDATE;
 IF NOT FOUND OR NOT tf_community.club_competition_eligible(p_club,p_target,e.category) OR NOT EXISTS(SELECT 1 FROM tf_community.club_competition_entries WHERE event_id=p_event AND participant_id=p_target) THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
 IF p_round IS NULL OR p_round NOT BETWEEN 1 AND cardinality(e.programs) THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023'; END IF;
 SELECT x.* INTO a FROM public.tf_attempt_owners x JOIN tf_community.club_qr_audit q USING(device,attempt)
 WHERE x.device=p_device AND x.attempt=p_attempt AND x.participant_id=p_target AND x.proof_id=p_proof AND x.school_id IS NULL
 AND q.club_id=p_club AND q.operator_id=(auth->>'operator')::integer AND q.recipient_id=p_target;
 IF NOT FOUND THEN RAISE EXCEPTION 'receipt_mismatch' USING ERRCODE='42501'; END IF;
 SELECT * INTO prior FROM tf_community.club_competition_slots WHERE device=p_device AND attempt=p_attempt;
 IF FOUND THEN
  IF prior.event_id<>p_event OR prior.participant_id<>p_target OR prior.round<>p_round THEN RAISE EXCEPTION 'already_claimed' USING ERRCODE='23505'; END IF;
  RETURN tf_community.club_competition_view(p_event);
 END IF;
 IF p_created IS DISTINCT FROM true THEN RAISE EXCEPTION 'already_claimed' USING ERRCODE='23505'; END IF;
 IF e.state<>'running' THEN RAISE EXCEPTION 'event_state' USING ERRCODE='55000'; END IF;
 SELECT min(i) INTO first_missing FROM generate_series(1,cardinality(e.programs)) i
 WHERE NOT EXISTS(SELECT 1 FROM tf_community.club_competition_slots s WHERE s.event_id=p_event AND s.participant_id=p_target AND s.round=i);
 IF first_missing IS DISTINCT FROM p_round THEN RAISE EXCEPTION 'slot_changed' USING ERRCODE='55000'; END IF;
 IF a.h<>e.h OR a.c<>e.c OR a.program<>e.programs[p_round] THEN RAISE EXCEPTION 'settings_mismatch' USING ERRCODE='22023'; END IF;
 INSERT INTO tf_community.club_competition_slots(event_id,participant_id,round,device,attempt) VALUES(p_event,p_target,p_round,p_device,p_attempt);
 IF (SELECT count(*) FROM tf_community.club_competition_slots WHERE event_id=p_event)=(SELECT count(*) FROM tf_community.club_competition_entries WHERE event_id=p_event)*cardinality(e.programs) THEN
  UPDATE tf_community.club_competitions SET state='finished',ended_at=clock_timestamp() WHERE id=p_event;
 END IF;
 RETURN tf_community.club_competition_view(p_event);
END $$;
REVOKE ALL ON FUNCTION tf_community.club_competition_record(text,uuid,uuid,integer,integer,text,bigint,text,boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION tf_community.club_competition_action(text,uuid,text,uuid,jsonb) TO tf_owner_pilot_app;
GRANT EXECUTE ON FUNCTION tf_community.club_competition_record(text,uuid,uuid,integer,integer,text,bigint,text,boolean) TO tf_owner_pilot_app;
COMMIT;
