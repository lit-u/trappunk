-- Isolated synthetic QA only. No real school or child enrollment. No seed data.
BEGIN;
CREATE SCHEMA tf_school;
REVOKE ALL ON SCHEMA tf_school FROM PUBLIC;
CREATE TABLE tf_school.approvals (
 school_id text NOT NULL CHECK(school_id ~ '^[a-z0-9-]{1,48}$'),
 teacher_id integer NOT NULL REFERENCES public.tf_participants(id),
 active boolean NOT NULL DEFAULT true,
 synthetic boolean NOT NULL CHECK(synthetic),
 PRIMARY KEY(school_id,teacher_id)
);
CREATE TABLE tf_school.schools (
 id text PRIMARY KEY CHECK(id ~ '^[a-z0-9-]{1,48}$'),
 name text NOT NULL CHECK(length(name) BETWEEN 2 AND 60),
 created_by integer NOT NULL REFERENCES public.tf_participants(id),
 created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE TABLE tf_school.classes (
 school_id text NOT NULL REFERENCES tf_school.schools(id),
 code text NOT NULL CHECK(code ~ '^(1[0-2]|[1-9])[A-Z]?$'),
 PRIMARY KEY(school_id,code)
);
CREATE TABLE tf_school.cards (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 school_id text NOT NULL,
 class_code text NOT NULL,
 participant_id integer NOT NULL UNIQUE REFERENCES public.tf_participants(id),
 alias text NOT NULL CHECK(length(alias) BETWEEN 2 AND 20),
 active boolean NOT NULL DEFAULT true,
 FOREIGN KEY(school_id,class_code) REFERENCES tf_school.classes(school_id,code)
);
CREATE UNIQUE INDEX school_card_alias ON tf_school.cards(school_id,class_code,lower(alias)) WHERE active;
CREATE TABLE tf_school.events (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 school_id text NOT NULL REFERENCES tf_school.schools(id),
 title text NOT NULL CHECK(length(title) BETWEEN 2 AND 60),
 class_code text,
 h smallint NOT NULL CHECK(h BETWEEN 1 AND 3),
 c smallint NOT NULL CHECK(c BETWEEN 1 AND 2),
 program smallint NOT NULL CHECK(program BETWEEN 1 AND 10),
 rounds smallint NOT NULL CHECK(rounds BETWEEN 1 AND 8),
 opened_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 closed_at timestamptz,
 FOREIGN KEY(school_id,class_code) REFERENCES tf_school.classes(school_id,code)
);
CREATE TABLE tf_school.roster (
 event_id uuid REFERENCES tf_school.events(id),
 card_id uuid REFERENCES tf_school.cards(id),
 class_code text NOT NULL,
 PRIMARY KEY(event_id,card_id)
);
CREATE TABLE tf_school.event_receipts (
 event_id uuid NOT NULL,
 card_id uuid NOT NULL,
 device text NOT NULL,
 attempt bigint NOT NULL,
 PRIMARY KEY(device,attempt),
 FOREIGN KEY(event_id,card_id) REFERENCES tf_school.roster(event_id,card_id),
 FOREIGN KEY(device,attempt) REFERENCES public.tf_attempt_owners(device,attempt)
);
REVOKE ALL ON ALL TABLES IN SCHEMA tf_school FROM PUBLIC;
-- Authorization comes from DB operator provisioning; never from an editable profile or ordinary club membership.
CREATE FUNCTION tf_school.teacher(p_hash text,p_school text) RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE who integer;
BEGIN
 SELECT u.id INTO who FROM public.tf_participants u JOIN tf_school.approvals a ON a.teacher_id=u.id
 WHERE u.recovery_hash=p_hash AND a.school_id=p_school AND a.active AND a.synthetic
 AND (u.age IS NULL OR u.age>=18) AND u.age_group IN ('18+','22+','60+') FOR SHARE OF u,a;
 IF NOT FOUND THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
 RETURN who;
END $$;
CREATE FUNCTION tf_school.key_for(p_hash text,p_school text,p_device text,p_key bigint)
RETURNS TABLE(public_der bytea) LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
BEGIN
 PERFORM tf_school.teacher(p_hash,p_school);
 RETURN QUERY SELECT k.public_der FROM public.tf_result_keys k JOIN public.tf_result_devices d ON d.device=k.device
 WHERE d.school_id=p_school AND d.enabled AND k.enabled AND k.device=p_device AND k.key_id=p_key FOR SHARE OF k,d;
END $$;
CREATE FUNCTION tf_school.manage(p_hash text,p_school text,p_action text,p jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE who integer; child integer; card tf_school.cards%ROWTYPE; event tf_school.events%ROWTYPE;
 eid uuid; mid uuid; class text; new_alias text; saved boolean; d text; a bigint; pid text;
 hits1 integer; hits2 integer; outcomes smallint[]; started bigint; ended bigint; old_school text; old_card uuid; old_event uuid;
BEGIN
 who:=tf_school.teacher(p_hash,p_school);
 -- Serialize all writes and event receipt counts in this school.
 PERFORM pg_advisory_xact_lock(hashtextextended('tf-school:'||p_school,0));
 IF p_action='createSchool' THEN
  INSERT INTO tf_school.schools(id,name,created_by) VALUES(p_school,p->>'name',who) ON CONFLICT(id) DO NOTHING;
 ELSIF p_action<>'load' AND NOT EXISTS(SELECT 1 FROM tf_school.schools WHERE id=p_school) THEN
  RAISE EXCEPTION 'not_found' USING ERRCODE='P0002';
 END IF;
 IF p_action='addClass' THEN
  IF (SELECT count(*) FROM tf_school.classes WHERE school_id=p_school)>=36 THEN RAISE EXCEPTION 'capacity' USING ERRCODE='23514'; END IF;
  INSERT INTO tf_school.classes VALUES(p_school,p->>'classCode') ON CONFLICT DO NOTHING;
 ELSIF p_action='addCard' THEN
  class:=p->>'classCode';new_alias:=p->>'alias';
  IF p->>'discardedHash' !~ '^[0-9a-f]{64}$' OR p->>'syntheticConsent'<>'true' OR NOT EXISTS(SELECT 1 FROM tf_school.classes WHERE school_id=p_school AND code=class) THEN
   RAISE EXCEPTION 'invalid' USING ERRCODE='22023'; END IF;
  IF (SELECT count(*) FROM tf_school.cards WHERE school_id=p_school)>=500 THEN RAISE EXCEPTION 'capacity' USING ERRCODE='23514'; END IF;
  INSERT INTO public.tf_participants(recovery_hash,name,city,age,owns_tfgun,consent_version)
  VALUES(p->>'discardedHash','SCHOOL CARD','',NULL,false,1) RETURNING id INTO child;
  INSERT INTO tf_school.cards(school_id,class_code,participant_id,alias) VALUES(p_school,class,child,new_alias);
  INSERT INTO public.tf_school_enrollment(participant_id,school_id,class_code,active) VALUES(child,p_school,class,true);
 ELSIF p_action='archiveCard' THEN
  UPDATE tf_school.cards SET active=false WHERE school_id=p_school AND id=(p->>'cardId')::uuid AND active RETURNING participant_id INTO child;
  IF NOT FOUND THEN RAISE EXCEPTION 'not_found' USING ERRCODE='P0002'; END IF;
  UPDATE public.tf_school_enrollment SET active=false WHERE school_id=p_school AND participant_id=child;
 ELSIF p_action='createEvent' THEN
  class:=nullif(p->>'classCode','');
  IF (SELECT count(*) FROM tf_school.events WHERE school_id=p_school)>=100 THEN RAISE EXCEPTION 'capacity' USING ERRCODE='23514'; END IF;
  IF NOT EXISTS(SELECT 1 FROM tf_school.cards WHERE school_id=p_school AND active AND (class IS NULL OR class_code=class)) THEN RAISE EXCEPTION 'empty_roster' USING ERRCODE='22023'; END IF;
  INSERT INTO tf_school.events(school_id,title,class_code,h,c,program,rounds)
   VALUES(p_school,p->>'title',class,(p->>'h')::smallint,(p->>'c')::smallint,(p->>'program')::smallint,(p->>'rounds')::smallint) RETURNING id INTO eid;
  INSERT INTO tf_school.roster SELECT eid,id,class_code FROM tf_school.cards WHERE school_id=p_school AND active AND (class IS NULL OR class_code=class);
 ELSIF p_action='closeEvent' THEN
  UPDATE tf_school.events SET closed_at=clock_timestamp() WHERE school_id=p_school AND id=(p->>'eventId')::uuid AND closed_at IS NULL;
  IF NOT FOUND THEN RAISE EXCEPTION 'not_found' USING ERRCODE='P0002'; END IF;
 ELSIF p_action='claim' THEN
  eid:=(p->>'eventId')::uuid;mid:=(p->>'cardId')::uuid;
  SELECT * INTO event FROM tf_school.events WHERE id=eid AND school_id=p_school;
  IF NOT FOUND THEN RAISE EXCEPTION 'not_found' USING ERRCODE='P0002'; END IF;
  SELECT x.* INTO card FROM tf_school.cards x JOIN tf_school.roster r ON r.card_id=x.id AND r.event_id=eid WHERE x.id=mid AND x.school_id=p_school;
  IF NOT FOUND THEN RAISE EXCEPTION 'not_found' USING ERRCODE='P0002'; END IF;
  d:=p->>'device';a:=(p->>'attempt')::bigint;pid:=p->>'proofId';
  IF NOT EXISTS(SELECT 1 FROM public.tf_result_keys k JOIN public.tf_result_devices v ON v.device=k.device WHERE v.school_id=p_school AND v.enabled AND k.enabled AND k.device=d AND k.key_id=(p->>'keyId')::bigint) THEN RAISE EXCEPTION 'untrusted' USING ERRCODE='42501'; END IF;
  SELECT r.event_id,r.card_id,o.school_id INTO old_event,old_card,old_school FROM public.tf_attempt_owners o LEFT JOIN tf_school.event_receipts r USING(device,attempt) WHERE o.device=d AND o.attempt=a;
  IF FOUND THEN
   IF old_event=eid AND old_card=mid AND old_school=p_school AND EXISTS(SELECT 1 FROM public.tf_attempt_owners o WHERE o.device=d AND o.attempt=a AND o.proof_id=pid) THEN saved:=false;
   ELSE RAISE EXCEPTION 'already_claimed' USING ERRCODE='23505'; END IF;
  ELSE
   IF event.closed_at IS NOT NULL OR NOT card.active THEN RAISE EXCEPTION 'closed' USING ERRCODE='42501'; END IF;
   IF event.h<>(p->>'h')::integer OR event.c<>(p->>'c')::integer OR event.program<>(p->>'program')::integer THEN RAISE EXCEPTION 'wrong_settings' USING ERRCODE='22023'; END IF;
   started:=(p->>'start')::bigint;ended:=(p->>'end')::bigint;
   IF started<floor(extract(epoch FROM event.opened_at)) OR ended>extract(epoch FROM clock_timestamp())+300 THEN RAISE EXCEPTION 'check_clock' USING ERRCODE='22023'; END IF;
   IF (SELECT count(*) FROM tf_school.event_receipts WHERE event_id=eid AND card_id=mid)>=event.rounds THEN RAISE EXCEPTION 'rounds_full' USING ERRCODE='23514'; END IF;
   SELECT array_agg(value::smallint ORDER BY ord) INTO outcomes FROM jsonb_array_elements_text(p->'outcomes') WITH ORDINALITY AS x(value,ord);
   SELECT count(*) FILTER(WHERE v=1),count(*) FILTER(WHERE v=2) INTO hits1,hits2 FROM unnest(outcomes) v;
   INSERT INTO public.tf_attempt_owners(device,attempt,participant_id,school_id,class_code,proof_id,h,c,program,first_hits,second_hits,score,started_utc,ended_utc,outcomes)
   VALUES(d,a,card.participant_id,p_school,card.class_code,pid,event.h,event.c,event.program,hits1,hits2,hits1+hits2,started,ended,outcomes);
   INSERT INTO tf_school.event_receipts VALUES(eid,mid,d,a);
   saved:=true;
  END IF;
 ELSIF p_action NOT IN ('load','createSchool') THEN RAISE EXCEPTION 'invalid' USING ERRCODE='22023';
 END IF;
 RETURN jsonb_build_object(
 'school',(SELECT jsonb_build_object('id',id,'name',name) FROM tf_school.schools WHERE id=p_school),
 'classes',coalesce((SELECT jsonb_agg(code ORDER BY substring(code FROM '^[0-9]+')::integer,code) FROM tf_school.classes WHERE school_id=p_school),'[]'::jsonb),
 'cards',coalesce((SELECT jsonb_agg(jsonb_build_object('id',x.id,'alias',x.alias,'classCode',x.class_code,'active',x.active) ORDER BY x.class_code,x.alias) FROM tf_school.cards x WHERE x.school_id=p_school),'[]'::jsonb),
 'events',coalesce((SELECT jsonb_agg(jsonb_build_object('id',e.id,'title',e.title,'classCode',e.class_code,'h',e.h,'c',e.c,'program',e.program,'rounds',e.rounds,'closed',e.closed_at IS NOT NULL,'players',
   coalesce((SELECT jsonb_agg(jsonb_build_object('cardId',z.card_id,'alias',z.alias,'classCode',z.class_code,'series',z.series,'score',z.score,'complete',z.series=e.rounds,'active',z.active) ORDER BY z.series=e.rounds DESC,z.score DESC,z.alias)
   FROM (SELECT r.card_id,x.alias,r.class_code,x.active,count(a.attempt)::integer AS series,coalesce(sum(a.score),0)::integer AS score
     FROM tf_school.roster r JOIN tf_school.cards x ON x.id=r.card_id LEFT JOIN tf_school.event_receipts er ON er.event_id=r.event_id AND er.card_id=r.card_id
     LEFT JOIN public.tf_attempt_owners a ON a.device=er.device AND a.attempt=er.attempt
     WHERE r.event_id=e.id GROUP BY r.card_id,x.alias,r.class_code,x.active) z),'[]'::jsonb)) ORDER BY e.opened_at DESC,e.id)
 FROM tf_school.events e WHERE e.school_id=p_school),'[]'::jsonb),
 'saved',saved);
END $$;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA tf_school FROM PUBLIC;
-- Explicit role grants are separate, only in disposable QA DB.
COMMIT;
