-- Junior competition candidate. Isolated QA only; not a family/public registration release.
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
 age_group text NOT NULL CHECK(age_group IN ('2+','5+','10+')),
 avatar text NOT NULL CHECK(avatar IN ('robot','alien','fox','owl','rocket','star','grandpa','punk')),
 created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 archived_at timestamptz,
 CHECK(guardian_id<>participant_id)
);
CREATE UNIQUE INDEX family_active_alias ON tf_family.members(guardian_id,lower(alias)) WHERE archived_at IS NULL;
CREATE INDEX family_guardian ON tf_family.members(guardian_id,created_at);

REVOKE ALL ON ALL TABLES IN SCHEMA tf_family FROM PUBLIC;
CREATE TABLE tf_community.club_junior_permissions (
 club_id uuid NOT NULL REFERENCES tf_community.clubs(id),
 member_id uuid NOT NULL REFERENCES tf_family.members(id),
 allowed boolean NOT NULL DEFAULT true,
 granted_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 PRIMARY KEY(club_id,member_id)
);
REVOKE ALL ON tf_community.club_junior_permissions FROM PUBLIC;
CREATE TABLE tf_community.club_junior_switch (id boolean PRIMARY KEY DEFAULT true CHECK(id),enabled boolean NOT NULL DEFAULT false);
INSERT INTO tf_community.club_junior_switch(id,enabled) VALUES(true,false);
REVOKE ALL ON tf_community.club_junior_switch FROM PUBLIC;
CREATE FUNCTION tf_community.club_junior_enabled() RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$ SELECT coalesce((SELECT enabled FROM tf_community.club_junior_switch WHERE id),false) AND coalesce(current_setting('tf.club_junior_enabled',true),'0')='1' $$;
CREATE FUNCTION tf_community.club_youth_qr_allowed(p_id integer) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$ SELECT tf_community.club_junior_enabled() AND tf_community.youth_club_member(p_id) $$;
REVOKE ALL ON FUNCTION tf_community.club_junior_enabled(),tf_community.club_youth_qr_allowed(integer) FROM PUBLIC;
CREATE FUNCTION tf_community.club_junior_allowed(p_club uuid,p_child integer) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
 SELECT tf_community.club_junior_enabled() AND EXISTS(SELECT 1 FROM tf_family.members j JOIN tf_family.pilot_guardians g ON g.participant_id=j.guardian_id AND g.active
 JOIN tf_community.club_junior_permissions p ON p.member_id=j.id AND p.club_id=p_club AND p.allowed
 JOIN tf_community.club_members m ON m.club_id=p_club AND m.participant_id=j.guardian_id AND m.state='accepted'
 WHERE j.participant_id=p_child AND j.archived_at IS NULL AND tf_community.club_qr_adult(j.guardian_id));
$$;
CREATE FUNCTION tf_community.club_junior_roster(p_club uuid) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
 SELECT coalesce(jsonb_agg(jsonb_build_object('id',j.participant_id,'nick',j.alias,'ageGroup',j.age_group,'role','MEMBER','allowAssignment',true,'self',false,'managed',true) ORDER BY j.alias,j.id),'[]'::jsonb)
 FROM tf_family.members j WHERE tf_community.club_junior_allowed(p_club,j.participant_id);
$$;
REVOKE ALL ON FUNCTION tf_community.club_junior_allowed(uuid,integer),tf_community.club_junior_roster(uuid) FROM PUBLIC;
-- Remove grants on guardian departure; rejoining never restores old permission.
CREATE FUNCTION tf_community.club_junior_reset() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
BEGIN
 IF TG_OP='DELETE' OR OLD.state IS DISTINCT FROM NEW.state OR OLD.accepted_at IS DISTINCT FROM NEW.accepted_at THEN
  UPDATE tf_community.club_junior_permissions p SET allowed=false FROM tf_family.members j WHERE p.member_id=j.id AND p.club_id=OLD.club_id AND j.guardian_id=OLD.participant_id;
 END IF;
 RETURN NULL;
END $$;
REVOKE ALL ON FUNCTION tf_community.club_junior_reset() FROM PUBLIC;
CREATE TRIGGER club_junior_reset AFTER UPDATE OF state,accepted_at OR DELETE ON tf_community.club_members FOR EACH ROW EXECUTE FUNCTION tf_community.club_junior_reset();
-- Revocation or re-approval never restores an old grant.
CREATE FUNCTION tf_community.club_junior_guardian_reset() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
BEGIN
 IF OLD.active IS DISTINCT FROM NEW.active THEN
  UPDATE tf_community.club_junior_permissions p SET allowed=false FROM tf_family.members j WHERE p.member_id=j.id AND j.guardian_id=OLD.participant_id;
 END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION tf_community.club_junior_guardian_reset() FROM PUBLIC;
CREATE TRIGGER club_junior_guardian_reset AFTER UPDATE OF active ON tf_family.pilot_guardians FOR EACH ROW EXECUTE FUNCTION tf_community.club_junior_guardian_reset();
CREATE FUNCTION tf_community.club_youth_qr_reset() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
BEGIN
 IF TG_OP='DELETE' OR OLD.active IS DISTINCT FROM NEW.active OR OLD.withdrawn_at IS DISTINCT FROM NEW.withdrawn_at THEN
  DELETE FROM tf_community.club_qr_permissions WHERE participant_id=OLD.participant_id;
 END IF;
 RETURN NULL;
END $$;
REVOKE ALL ON FUNCTION tf_community.club_youth_qr_reset() FROM PUBLIC;
CREATE TRIGGER club_youth_qr_reset AFTER UPDATE OF active,withdrawn_at OR DELETE ON tf_community.youth_qr_profiles FOR EACH ROW EXECUTE FUNCTION tf_community.club_youth_qr_reset();
CREATE OR REPLACE FUNCTION tf_community.club_qr_permissions_action(p_hash text,p_club uuid,p_action text,p_target integer,p_value boolean) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE who integer; founder integer; official boolean; adult_actor boolean; role_name text; roster jsonb; consent boolean;
BEGIN
 IF p_hash IS NULL OR p_hash !~ '^[0-9a-f]{64}$' OR p_club IS NULL OR p_action IS NULL OR p_action NOT IN ('load','consent','referee','authorize')
 OR (p_action='load' AND (p_target IS NOT NULL OR p_value IS NOT NULL))
 OR (p_action='consent' AND (p_target IS NOT NULL OR p_value IS NULL))
 OR (p_action='referee' AND (p_target IS NULL OR p_value IS NULL))
 OR (p_action='authorize' AND (p_target IS NULL OR p_value IS NOT NULL)) THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023'; END IF;
 PERFORM pg_advisory_xact_lock(827341,20261207);
 PERFORM 1 FROM tf_community.club_junior_switch WHERE id FOR SHARE;
 PERFORM 1 FROM tf_community.youth_club_switch WHERE id FOR SHARE;
 SELECT u.id INTO who FROM public.tf_participants u WHERE u.recovery_hash=p_hash FOR SHARE;
 IF NOT FOUND OR NOT (tf_community.club_qr_adult(who) OR tf_community.club_youth_qr_allowed(who)) THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
 SELECT c.founder_id INTO founder FROM tf_community.clubs c JOIN tf_community.owner_club_pilot o ON o.club_id=c.id AND o.participant_id=c.founder_id AND o.active
 JOIN tf_community.club_members f ON f.club_id=c.id AND f.participant_id=c.founder_id AND f.state='accepted'
 JOIN tf_community.club_members m ON m.club_id=c.id AND m.participant_id=who AND m.state='accepted' WHERE c.id=p_club AND c.state='active' FOR SHARE OF c,o,f,m;
 IF NOT FOUND THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
 -- Lock enrollment rows while checking current permission, including in claim transaction.
 PERFORM 1 FROM tf_community.invited_profiles WHERE participant_id IN (who,p_target) FOR SHARE;
 PERFORM 1 FROM tf_community.owner_club_pilot WHERE participant_id IN (who,p_target) FOR SHARE;
 PERFORM 1 FROM tf_community.youth_qr_profiles WHERE participant_id IN (who,p_target) FOR SHARE;
 IF p_action='authorize' THEN
  PERFORM 1 FROM tf_family.members j JOIN tf_family.pilot_guardians g ON g.participant_id=j.guardian_id JOIN tf_community.club_junior_permissions p ON p.member_id=j.id AND p.club_id=p_club JOIN tf_community.club_members m ON m.club_id=p_club AND m.participant_id=j.guardian_id JOIN public.tf_participants u ON u.id=j.guardian_id WHERE j.participant_id=p_target FOR SHARE OF j,g,p,m,u;
  PERFORM 1 FROM tf_community.invited_profiles WHERE participant_id IN (SELECT guardian_id FROM tf_family.members WHERE participant_id=p_target) FOR SHARE;
  PERFORM 1 FROM tf_community.owner_club_pilot WHERE participant_id IN (SELECT guardian_id FROM tf_family.members WHERE participant_id=p_target) FOR SHARE;
 END IF;
 adult_actor:=tf_community.club_qr_adult(who);
 IF NOT adult_actor AND (NOT tf_community.club_youth_qr_allowed(who) OR p_action NOT IN ('load','consent')) THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
 IF p_action='referee' OR (p_action='authorize' AND NOT tf_community.club_junior_allowed(p_club,p_target)) THEN
  PERFORM 1 FROM tf_community.club_members m JOIN public.tf_participants u ON u.id=m.participant_id WHERE m.club_id=p_club AND m.participant_id=p_target AND m.state='accepted' FOR SHARE OF m,u;
  IF NOT FOUND OR NOT (tf_community.club_qr_adult(p_target) OR (p_action='authorize' AND tf_community.club_youth_qr_allowed(p_target))) THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
 END IF;
 IF p_action='consent' THEN
  INSERT INTO tf_community.club_qr_permissions(club_id,participant_id,allow_assignment) VALUES(p_club,who,p_value)
  ON CONFLICT(club_id,participant_id) DO UPDATE SET allow_assignment=EXCLUDED.allow_assignment;
 ELSIF p_action='referee' THEN
  IF founder<>who OR p_target=who THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
  INSERT INTO tf_community.club_qr_permissions(club_id,participant_id,referee) VALUES(p_club,p_target,p_value)
  ON CONFLICT(club_id,participant_id) DO UPDATE SET referee=EXCLUDED.referee;
 END IF;
 official:=adult_actor AND (founder=who OR EXISTS(SELECT 1 FROM tf_community.club_qr_permissions WHERE club_id=p_club AND participant_id=who AND referee));
 role_name:=CASE WHEN adult_actor AND founder=who THEN 'FOUNDER' WHEN official THEN 'REFEREE' ELSE 'MEMBER' END;
 IF p_action='authorize' THEN
  IF NOT official OR (p_target<>who AND NOT tf_community.club_junior_allowed(p_club,p_target) AND NOT EXISTS(SELECT 1 FROM tf_community.club_qr_permissions WHERE club_id=p_club AND participant_id=p_target AND allow_assignment)) THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
  RETURN jsonb_build_object('operator',who,'recipient',p_target,'managed',tf_community.club_junior_allowed(p_club,p_target));
 END IF;
 SELECT coalesce((SELECT allow_assignment FROM tf_community.club_qr_permissions WHERE club_id=p_club AND participant_id=who),false) INTO consent;
 SELECT coalesce(jsonb_agg(jsonb_build_object('id',u.id,'nick',u.name,'ageGroup',u.age_group,'role',CASE WHEN u.id=founder THEN 'FOUNDER' WHEN coalesce(g.referee,false) THEN 'REFEREE' ELSE 'MEMBER' END,'allowAssignment',coalesce(g.allow_assignment,false),'self',u.id=who) ORDER BY u.name,u.id),'[]'::jsonb) INTO roster
 FROM tf_community.club_members m JOIN public.tf_participants u ON u.id=m.participant_id
 LEFT JOIN tf_community.club_qr_permissions g ON g.club_id=m.club_id AND g.participant_id=m.participant_id
 WHERE m.club_id=p_club AND m.state='accepted' AND (tf_community.club_qr_adult(u.id) OR tf_community.club_youth_qr_allowed(u.id))
 AND (u.id=who OR (adult_actor AND founder=who) OR (official AND g.allow_assignment));
 IF official THEN roster:=roster||tf_community.club_junior_roster(p_club); END IF;
 RETURN jsonb_build_object('role',role_name,'allowAssignment',consent,'members',roster,'juniorGuardian',tf_community.club_junior_enabled() AND adult_actor AND EXISTS(SELECT 1 FROM tf_family.pilot_guardians WHERE participant_id=who AND active));
END $$;

-- Only an operator-reviewed guardian can create or grant a managed player. The child has no login.
CREATE FUNCTION tf_community.club_junior_action(p_hash text,p_club uuid,p_action text,p_config jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE who integer; child integer; mid uuid; nm text; grp text; auth jsonb; out jsonb;
BEGIN
 auth:=tf_community.club_qr_permissions_action(p_hash,p_club,'load',NULL,NULL);
 IF auth->>'juniorGuardian'<>'true' OR p_action IS NULL OR p_action NOT IN ('list','create','grant','revoke') OR p_config IS NULL OR jsonb_typeof(p_config)<>'object' THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
 SELECT id INTO who FROM public.tf_participants WHERE recovery_hash=p_hash;
 PERFORM 1 FROM tf_family.pilot_guardians WHERE participant_id=who AND active FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
 IF p_action='create' THEN
  nm:=upper(btrim(p_config->>'alias'));grp:=p_config->>'ageGroup';
  IF nm IS NULL OR nm !~ '^[A-Z0-9][A-Z0-9 -]{0,19}$' OR grp IS NULL OR grp NOT IN ('2+','5+','10+') OR p_config->'guardianConsent' IS DISTINCT FROM 'true'::jsonb OR (SELECT count(*) FROM tf_family.members WHERE guardian_id=who)>=6 THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023'; END IF;
  INSERT INTO public.tf_participants(recovery_hash,name,city,age,owns_tfgun,consent_version) VALUES(encode(sha256(convert_to(gen_random_uuid()::text||gen_random_uuid()::text,'UTF8')),'hex'),'FAMILY MEMBER','',NULL,false,1) RETURNING id INTO child;
  INSERT INTO tf_family.members(guardian_id,participant_id,alias,age_group,avatar) VALUES(who,child,nm,grp,'robot') RETURNING id INTO mid;
  INSERT INTO tf_community.club_junior_permissions(club_id,member_id) VALUES(p_club,mid);
 ELSIF p_action IN ('grant','revoke') THEN
  mid:=(p_config->>'memberId')::uuid;
  PERFORM 1 FROM tf_family.members WHERE id=mid AND guardian_id=who AND archived_at IS NULL FOR UPDATE;
  IF NOT FOUND OR (p_action='grant' AND p_config->'guardianConsent' IS DISTINCT FROM 'true'::jsonb) THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
  INSERT INTO tf_community.club_junior_permissions(club_id,member_id,allowed) VALUES(p_club,mid,p_action='grant') ON CONFLICT(club_id,member_id) DO UPDATE SET allowed=EXCLUDED.allowed,granted_at=clock_timestamp();
 END IF;
 SELECT coalesce(jsonb_agg(jsonb_build_object('id',j.id,'nick',j.alias,'ageGroup',j.age_group,'allowed',coalesce(p.allowed,false)) ORDER BY j.created_at),'[]'::jsonb) INTO out FROM tf_family.members j LEFT JOIN tf_community.club_junior_permissions p ON p.member_id=j.id AND p.club_id=p_club WHERE j.guardian_id=who AND j.archived_at IS NULL;
 RETURN jsonb_build_object('members',out);
END $$;
REVOKE ALL ON FUNCTION tf_community.club_junior_action(text,uuid,text,jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION tf_community.club_junior_action(text,uuid,text,jsonb) TO tf_owner_pilot_app;
ALTER TABLE tf_community.club_competitions DROP CONSTRAINT club_competitions_category_check;
ALTER TABLE tf_community.club_competitions ADD CONSTRAINT club_competitions_category_check CHECK(category IN ('all','2+','5+','10+','15+','18+','22+','60+'));
CREATE OR REPLACE FUNCTION tf_community.club_competition_eligible(p_club uuid,p_id integer,p_category text) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
 SELECT EXISTS(SELECT 1 FROM tf_community.club_members m
 JOIN public.tf_participants u ON u.id=m.participant_id
 JOIN tf_community.club_qr_permissions g ON g.club_id=m.club_id AND g.participant_id=m.participant_id AND g.allow_assignment
 WHERE m.club_id=p_club AND m.participant_id=p_id AND m.state='accepted'
 AND ((tf_community.club_qr_adult(p_id) AND (p_category='all' OR u.age_group=p_category)) OR (tf_community.club_youth_qr_allowed(p_id) AND p_category='15+')))
 OR EXISTS(SELECT 1 FROM tf_family.members j WHERE j.participant_id=p_id AND j.age_group=p_category AND tf_community.club_junior_allowed(p_club,p_id));
$$;
REVOKE ALL ON FUNCTION tf_community.club_competition_eligible(uuid,integer,text) FROM PUBLIC;
-- Internal view, never grant directly. Only current consented entrants are identifiable.
CREATE OR REPLACE FUNCTION tf_community.club_competition_view(p_event uuid) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
 WITH e AS (SELECT * FROM tf_community.club_competitions WHERE id=p_event),
 cells AS (
  SELECT x.position,x.participant_id,coalesce(j.alias,u.name) AS name,
   tf_community.club_competition_eligible(e.club_id,x.participant_id,e.category) AS eligible,
   g.round,g.program,a.score
  FROM e JOIN tf_community.club_competition_entries x ON x.event_id=e.id
  JOIN public.tf_participants u ON u.id=x.participant_id
  LEFT JOIN tf_family.members j ON j.participant_id=x.participant_id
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
CREATE OR REPLACE FUNCTION tf_community.club_competition_action(p_hash text,p_club uuid,p_action text,p_event uuid,p_config jsonb) RETURNS jsonb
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
  RETURN jsonb_build_object('events',result,'page',page,'members',auth->'members','active',(SELECT id FROM tf_community.club_competitions WHERE club_id=p_club AND state='running'),'juniorEnabled',tf_community.club_junior_enabled());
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
   OR cat IS NULL OR cat NOT IN ('all','2+','5+','10+','15+','18+','22+','60+') OR hh IS NULL OR hh NOT BETWEEN 1 AND 3 OR cc IS NULL OR cc NOT BETWEEN 1 AND 2
   OR ps IS NULL OR cardinality(ps) NOT BETWEEN 1 AND 8 OR array_position(ps,NULL::smallint) IS NOT NULL OR NOT ps <@ ARRAY[1,2,3,4,5,6,7,8,9,10]::smallint[]
   OR ids IS NULL OR cardinality(ids) NOT BETWEEN 1 AND 64 OR cardinality(ids)<>(SELECT count(DISTINCT id) FROM unnest(ids) id)
   THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023'; END IF;
  IF (cat IN ('2+','5+') AND hh<>3) OR (cat='10+' AND hh<>2) OR (cat='15+' AND hh=3) THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023'; END IF;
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
CREATE OR REPLACE FUNCTION tf_community.club_competition_record(p_hash text,p_club uuid,p_event uuid,p_target integer,p_round integer,p_device text,p_attempt bigint,p_proof text,p_created boolean) RETURNS jsonb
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

-- Private own/guardian result list. Ranking uses all completed slots, not the current visible roster.
CREATE FUNCTION tf_community.club_competition_personal(p_hash text,p_club uuid,p_page integer) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE auth jsonb; who integer; result jsonb;
BEGIN
 IF p_page IS NULL OR p_page NOT BETWEEN 0 AND 1000 THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023'; END IF;
 auth:=tf_community.club_qr_permissions_action(p_hash,p_club,'load',NULL,NULL);
 SELECT id INTO who FROM public.tf_participants WHERE recovery_hash=p_hash;
 WITH targets AS (
  SELECT who AS id,NULL::text AS alias
  UNION ALL SELECT j.participant_id,j.alias FROM tf_family.members j WHERE j.guardian_id=who AND j.archived_at IS NULL AND tf_community.club_junior_allowed(p_club,j.participant_id)
 ), events AS (
  SELECT e.id,e.name,e.event_date,e.category,e.h,e.c,e.programs FROM tf_community.club_competitions e WHERE e.club_id=p_club AND e.state='finished' AND EXISTS(SELECT 1 FROM tf_community.club_competition_entries x JOIN targets t ON t.id=x.participant_id WHERE x.event_id=e.id)
 ), totals AS (
  SELECT e.id,s.participant_id,sum(a.score)::int AS total FROM events e JOIN tf_community.club_competition_slots s ON s.event_id=e.id JOIN public.tf_attempt_owners a USING(device,attempt) GROUP BY e.id,s.participant_id HAVING count(*)=(SELECT cardinality(programs) FROM events WHERE id=e.id)
 ), ranked AS (
  SELECT id,participant_id,total,rank() OVER(PARTITION BY id ORDER BY total DESC)::int AS place,count(*) OVER(PARTITION BY id)::int AS entrants FROM totals
 ), own AS (
  SELECT e.id,e.name,e.event_date AS date,e.category,e.h,e.c,cardinality(e.programs)*25 AS maximum,r.total,r.place,r.entrants,t.alias FROM ranked r JOIN events e ON e.id=r.id JOIN targets t ON t.id=r.participant_id ORDER BY e.event_date DESC,e.id,r.participant_id LIMIT 50 OFFSET p_page*50
 )
 SELECT coalesce(jsonb_agg(to_jsonb(own) ORDER BY date DESC,id),'[]'::jsonb) INTO result FROM own;
 RETURN jsonb_build_object('results',result,'page',p_page);
END $$;
REVOKE ALL ON FUNCTION tf_community.club_competition_personal(text,uuid,integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION tf_community.club_competition_personal(text,uuid,integer) TO tf_owner_pilot_app;
COMMIT;
