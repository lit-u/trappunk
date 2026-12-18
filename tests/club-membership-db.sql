-- Synthetic fixtures only. Run after real schema migrations in a disposable local PostgreSQL DB.
BEGIN;
CREATE ROLE tf_club_membership_test NOLOGIN;
GRANT USAGE ON SCHEMA tf_community TO tf_club_membership_test;
GRANT EXECUTE ON FUNCTION tf_community.club_membership(text,text,uuid,integer),
 tf_community.club_access(text,text,boolean,text),tf_community.register_invited(text,text,text,text),
 tf_community.owner_club(text,text,text,text,text,text,text,text,boolean) TO tf_club_membership_test;
INSERT INTO public.tf_participants(recovery_hash,name,city,age,age_group,owns_tfgun,consent_version)
 VALUES(repeat('a',64),'QA OWNER A','',NULL,'22+',true,1),
 (repeat('b',64),'QA OWNER B','',NULL,'22+',true,1),
 (repeat('c',64),'QA MINOR','',15,'15+',false,1);
INSERT INTO tf_community.owner_club_pilot(participant_id)
 SELECT id FROM public.tf_participants WHERE name IN ('QA OWNER A','QA OWNER B','QA MINOR');
SET LOCAL ROLE tf_club_membership_test;
DO $$
DECLARE a uuid; b uuid; m integer; n integer; x jsonb; y jsonb;
BEGIN
 PERFORM tf_community.owner_club(repeat('a',64),'create','QA Club A','QA CLUB A','','','clay','violet',true);
 PERFORM tf_community.owner_club(repeat('b',64),'create','QA Club B','QA CLUB B','','','clay','violet',true);
 a:=(tf_community.club_membership(repeat('a',64),'load',NULL,NULL)->'clubs'->0->>'id')::uuid;
 b:=(tf_community.club_membership(repeat('b',64),'load',NULL,NULL)->'clubs'->0->>'id')::uuid;
 IF a IS NULL OR b IS NULL OR a=b THEN RAISE EXCEPTION 'fixture clubs'; END IF;
 PERFORM tf_community.club_access(repeat('a',64),'issue',NULL,repeat('1',64));
 PERFORM tf_community.club_access(repeat('a',64),'issue',NULL,repeat('2',64));
 PERFORM tf_community.club_access(repeat('b',64),'issue',NULL,repeat('3',64));
 x:=tf_community.register_invited(repeat('d',64),repeat('1',64),'QA MEMBER D','22+');
 IF NOT coalesce((x->>'registered')::boolean,false) OR jsonb_array_length(x->'memberships')<>1 THEN RAISE EXCEPTION 'register'; END IF;
 y:=tf_community.register_invited(repeat('d',64),repeat('1',64),'QA MEMBER D','22+');
 IF x<>y THEN RAISE EXCEPTION 'retry'; END IF;
 BEGIN PERFORM tf_community.register_invited(repeat('e',64),repeat('1',64),'QA REPLAY','22+'); RAISE EXCEPTION 'replay allowed'; EXCEPTION WHEN no_data_found THEN NULL; END;
 BEGIN PERFORM tf_community.register_invited(repeat('e',64),repeat('2',64),'QA MINOR E','15+'); RAISE EXCEPTION 'minor registration allowed'; EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
 PERFORM tf_community.register_invited(repeat('e',64),repeat('2',64),'QA MEMBER E','22+');
 PERFORM tf_community.register_invited(repeat('f',64),repeat('3',64),'QA MEMBER F','22+');
 x:=tf_community.club_membership(repeat('a',64),'load',NULL,NULL);
 IF jsonb_array_length(x->'clubs')<>1 OR jsonb_array_length(x->'clubs'->0->'members')<>3 THEN RAISE EXCEPTION 'owner roster'; END IF;
 SELECT (v->>'memberId')::int INTO m FROM jsonb_array_elements(x->'clubs'->0->'members') v WHERE v->>'handle'='qa-member-d';
 SELECT (v->>'memberId')::int INTO n FROM jsonb_array_elements(x->'clubs'->0->'members') v WHERE v->>'handle'='qa-member-e';
 IF m IS NULL OR n IS NULL OR m=n THEN RAISE EXCEPTION 'owner member ID'; END IF;
 x:=tf_community.club_membership(repeat('d',64),'load',NULL,NULL);
 IF jsonb_array_length(x->'clubs')<>1 OR (x->'clubs'->0->>'id')::uuid<>a OR (x->'clubs'->0->>'owner')::boolean OR jsonb_array_length(x->'clubs'->0->'members')<>3
 OR EXISTS(SELECT 1 FROM jsonb_array_elements(x->'clubs'->0->'members') v WHERE v ? 'memberId') THEN RAISE EXCEPTION 'member projection'; END IF;
 BEGIN PERFORM tf_community.club_membership(repeat('d',64),'remove',a,n); RAISE EXCEPTION 'member removed peer'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 BEGIN PERFORM tf_community.club_membership(repeat('a',64),'remove',b,m); RAISE EXCEPTION 'cross-club owner allowed'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 BEGIN PERFORM tf_community.club_membership(repeat('f',64),'leave',a,NULL); RAISE EXCEPTION 'cross-club member allowed'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 BEGIN PERFORM tf_community.club_membership(repeat('a',64),'leave',a,NULL); RAISE EXCEPTION 'founder leave allowed'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 BEGIN PERFORM tf_community.club_membership(repeat('c',64),'load',NULL,NULL); RAISE EXCEPTION 'minor allowed'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 BEGIN PERFORM tf_community.club_membership(repeat('9',64),'load',NULL,NULL); RAISE EXCEPTION 'unknown actor allowed'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 BEGIN PERFORM 1 FROM tf_community.club_members; RAISE EXCEPTION 'raw table allowed'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
RESET ROLE;
-- Build synthetic club-scoped records to exercise all departure cleanup paths.
INSERT INTO tf_community.teams(club_id,name,size,format,state)
 SELECT id,'QA Team',2,'x2','active' FROM tf_community.clubs WHERE label='QA CLUB A';
INSERT INTO tf_community.members(team_id,size,format,participant_id,state)
 SELECT t.id,t.size,t.format,p.id,'accepted' FROM tf_community.teams t CROSS JOIN public.tf_participants p
 WHERE t.name='QA Team' AND p.name IN ('QA OWNER A','QA MEMBER D');
INSERT INTO tf_community.club_life_preferences(club_id,participant_id,share_since,birthday_md)
 SELECT c.id,p.id,now(),'01-01' FROM tf_community.clubs c CROSS JOIN public.tf_participants p WHERE c.label='QA CLUB A' AND p.name='QA MEMBER D';
INSERT INTO tf_community.club_honors(club_id,participant_id,kind,granted_by)
 SELECT c.id,p.id,'progress',c.founder_id FROM tf_community.clubs c CROSS JOIN public.tf_participants p WHERE c.label='QA CLUB A' AND p.name='QA MEMBER D';
INSERT INTO tf_community.club_calendar(club_id,title,kind,event_date,created_by)
 SELECT id,'QA Event','training',current_date+1,founder_id FROM tf_community.clubs WHERE label='QA CLUB A';
INSERT INTO tf_community.club_calendar_rsvp(club_id,event_id,participant_id,occurrence,response)
 SELECT e.club_id,e.id,p.id,e.event_date,'yes' FROM tf_community.club_calendar e CROSS JOIN public.tf_participants p WHERE e.title='QA Event' AND p.name='QA MEMBER D';
INSERT INTO tf_community.clubhouse_posts(club_id,sender,kind,body)
 SELECT c.id,p.id,'chat','Synthetic QA post' FROM tf_community.clubs c CROSS JOIN public.tf_participants p WHERE c.label='QA CLUB A' AND p.name='QA MEMBER D';
INSERT INTO public.tf_result_devices(device) VALUES('123456789abc');
INSERT INTO public.tf_attempt_owners(device,attempt,participant_id,proof_id,h,c,program,first_hits,second_hits,score,started_utc,ended_utc,outcomes)
 SELECT '123456789abc',1,id,repeat('8',64),3,2,1,25,0,25,1700000000,1700000300,array_fill(1::smallint,ARRAY[25]) FROM public.tf_participants WHERE name='QA MEMBER D';
SET LOCAL ROLE tf_club_membership_test;
DO $$
DECLARE a uuid; m integer; x jsonb;
BEGIN
 x:=tf_community.club_membership(repeat('a',64),'load',NULL,NULL);
 a:=(x->'clubs'->0->>'id')::uuid;
 SELECT (v->>'memberId')::int INTO m FROM jsonb_array_elements(x->'clubs'->0->'members') v WHERE v->>'handle'='qa-member-d';
 x:=tf_community.club_membership(repeat('a',64),'remove',a,m);
 IF jsonb_array_length(x->'clubs'->0->'members')<>2 THEN RAISE EXCEPTION 'remove'; END IF;
 IF jsonb_array_length(tf_community.club_membership(repeat('d',64),'load',NULL,NULL)->'clubs')<>0 THEN RAISE EXCEPTION 'removed can read'; END IF;
 BEGIN PERFORM tf_community.club_membership(repeat('d',64),'leave',a,NULL); RAISE EXCEPTION 'removed can mutate'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 IF jsonb_array_length(tf_community.register_invited(repeat('d',64),repeat('1',64),'QA MEMBER D','22+')->'memberships')<>0 THEN RAISE EXCEPTION 'redeemed invite re-admitted removed user'; END IF;
 IF jsonb_array_length(tf_community.club_membership(repeat('e',64),'leave',a,NULL)->'clubs')<>0 THEN RAISE EXCEPTION 'leave'; END IF;
 IF jsonb_array_length(tf_community.club_membership(repeat('a',64),'load',NULL,NULL)->'clubs'->0->'members')<>1 THEN RAISE EXCEPTION 'remaining roster'; END IF;
 IF jsonb_array_length(tf_community.club_membership(repeat('f',64),'load',NULL,NULL)->'clubs'->0->'members')<>2 THEN RAISE EXCEPTION 'other club altered'; END IF;
END $$;
RESET ROLE;
DO $$
BEGIN
 IF NOT EXISTS(SELECT 1 FROM tf_community.teams WHERE name='QA Team' AND state='archived' AND NOT charts_public)
 OR EXISTS(SELECT 1 FROM tf_community.members m JOIN tf_community.teams t ON t.id=m.team_id WHERE t.name='QA Team' AND m.state<>'former')
 OR EXISTS(SELECT 1 FROM tf_community.club_life_preferences WHERE share_since IS NOT NULL OR birthday_md IS NOT NULL)
 OR EXISTS(SELECT 1 FROM tf_community.club_honors WHERE revoked_at IS NULL)
 OR EXISTS(SELECT 1 FROM tf_community.club_calendar_rsvp)
 OR (SELECT count(*) FROM public.tf_attempt_owners)<>1
 OR (SELECT count(*) FROM tf_community.clubhouse_posts)<>1
 OR (SELECT count(*) FROM public.tf_participants)<>6 THEN RAISE EXCEPTION 'cleanup or personal history preservation'; END IF;
END $$;
ROLLBACK;
DO $$ BEGIN IF EXISTS(SELECT 1 FROM public.tf_participants) OR EXISTS(SELECT 1 FROM tf_community.clubs) THEN RAISE EXCEPTION 'fixture residue'; END IF; END $$;
SELECT 'PASS real PostgreSQL: invite registration/retry/replay/minor; scoped rosters; remove/leave; revoked access; team cleanup; QR and history preserved; rollback clean' AS result;
