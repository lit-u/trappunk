-- Synthetic stats consent and latest-eight aggregation. Run on disposable QA database only.
BEGIN;
INSERT INTO public.tf_participants(recovery_hash,name,city,age_group,owns_tfgun,gun_serial,consent_version)
VALUES (repeat('1',64),'STAT A','','22+',true,'001',1),(repeat('2',64),'STAT B','','22+',true,'001',1),(repeat('3',64),'STAT C','','22+',false,null,1),(repeat('4',64),'STAT D','','22+',false,null,1),(repeat('5',64),'STAT E','','15+',false,null,1);
INSERT INTO tf_community.invited_profiles(participant_id) SELECT id FROM public.tf_participants WHERE name LIKE 'STAT %';
INSERT INTO tf_community.club_join_pilot(participant_id) SELECT id FROM public.tf_participants WHERE name LIKE 'STAT %';
INSERT INTO tf_community.qr_profiles(participant_id) SELECT id FROM public.tf_participants WHERE name LIKE 'STAT %';
INSERT INTO public.tf_result_devices(device,enabled) VALUES('010203040506',true),('010203040507',true);
INSERT INTO public.tf_attempt_owners(device,attempt,participant_id,proof_id,h,c,program,first_hits,second_hits,score,started_utc,ended_utc,outcomes)
SELECT '010203040506',id,id,repeat('e',64),1,1,1,25,0,25,100,150,array_fill(1::smallint,ARRAY[25]) FROM public.tf_participants WHERE name='STAT A';
DO $$
DECLARE cid uuid; a text:=repeat('1',64); x jsonb; uid integer;
BEGIN
 PERFORM tf_community.owner_club(a,'create','Stats Club','STATS CLUB','','LT','alien','lime',true);
 SELECT p.club_id INTO cid FROM tf_community.owner_club_pilot p JOIN public.tf_participants u ON u.id=p.participant_id WHERE u.recovery_hash=a;
 INSERT INTO tf_community.club_members(club_id,participant_id,state,accepted_at)
 SELECT cid,id,'accepted',clock_timestamp()-interval '2 hours' FROM public.tf_participants WHERE name IN ('STAT B','STAT C','STAT D','STAT E');
 UPDATE tf_community.club_members SET accepted_at=clock_timestamp()-interval '2 hours' WHERE club_id=cid;
 PERFORM tf_community.club_address(a,'statsclub');
 PERFORM tf_community.club_access(a,'listClub',true,NULL);
 IF (tf_community.club_directory_stats('statsclub')->0->'stats') IS DISTINCT FROM 'null'::jsonb THEN RAISE EXCEPTION 'Default statistics not private'; END IF;
 PERFORM tf_community.club_stats_settings(a,cid,NULL,true);
 PERFORM tf_community.club_stats_settings(a,cid,true,NULL);
 PERFORM tf_community.club_stats_settings(repeat('2',64),cid,true,NULL);
 PERFORM tf_community.club_stats_settings(repeat('3',64),cid,true,NULL);
 -- Simulate legacy consent for A; then explicitly expand to full history.
 UPDATE tf_community.club_members SET stats_history_join=NULL WHERE club_id=cid AND participant_id=(SELECT id FROM public.tf_participants WHERE recovery_hash=a);
 -- Latest eight: A=100%, B=80%, C=60%. Ninth attempt does not alter latest-eight.
 INSERT INTO public.tf_attempt_owners(device,attempt,participant_id,proof_id,h,c,program,first_hits,second_hits,score,started_utc,ended_utc,outcomes,claimed_at)
 SELECT CASE WHEN p.name='STAT C' THEN '010203040507' ELSE '010203040506' END,
  p.id::bigint*100+g,p.id,repeat('e',64),1,1,1,CASE p.name WHEN 'STAT A' THEN 25 WHEN 'STAT B' THEN 20 ELSE 15 END,0,CASE p.name WHEN 'STAT A' THEN 25 WHEN 'STAT B' THEN 20 ELSE 15 END,
  extract(epoch FROM clock_timestamp()-interval '1 hour')::bigint+g*60-30,extract(epoch FROM clock_timestamp()-interval '1 hour')::bigint+g*60,
  array_fill(1::smallint,ARRAY[CASE p.name WHEN 'STAT A' THEN 25 WHEN 'STAT B' THEN 20 ELSE 15 END])||array_fill(3::smallint,ARRAY[CASE p.name WHEN 'STAT A' THEN 0 WHEN 'STAT B' THEN 5 ELSE 10 END]),clock_timestamp()
 FROM public.tf_participants p CROSS JOIN generate_series(1,8) g WHERE p.name LIKE 'STAT %';
 INSERT INTO public.tf_attempt_owners(device,attempt,participant_id,proof_id,h,c,program,first_hits,second_hits,score,started_utc,ended_utc,outcomes,claimed_at)
 SELECT '010203040506',p.id::bigint*100+99,p.id,repeat('e',64),1,1,1,0,0,0,
  extract(epoch FROM clock_timestamp()-interval '90 minutes')::bigint-30,extract(epoch FROM clock_timestamp()-interval '90 minutes')::bigint,array_fill(3::smallint,ARRAY[25]),clock_timestamp() FROM public.tf_participants p WHERE p.name='STAT A';
 x:=tf_community.club_directory_stats('statsclub')->0->'stats';
 IF x->>'members'<>'4' OR x->>'contributors'<>'3' OR x->>'qrSeries'<>'25' OR x->>'verifiedDevices'<>'2' OR x->>'declaredDevices'<>'1' THEN RAISE EXCEPTION 'Wrong aggregate %',x; END IF;
 IF x->'performances' IS DISTINCT FROM '[{"h":1,"c":1,"best":25,"approx":80,"series":25}]'::jsonb THEN RAISE EXCEPTION 'BEST/APPROX aggregate failed %',x; END IF;
 IF x->'divisions'->0->>'qualified'<>'3' OR x->'divisions'->0->'distribution' IS DISTINCT FROM '{"under50":0,"from50":1,"from75":1,"from90":1,"topBand":90,"medianBand":75}'::jsonb THEN RAISE EXCEPTION 'Wrong score distribution %',x; END IF;
 PERFORM tf_community.club_stats_settings(a,cid,true,NULL);
 x:=tf_community.club_directory_stats('statsclub')->0->'stats';
 IF x->>'qrSeries'<>'26' OR x->'performances' IS DISTINCT FROM '[{"h":1,"c":1,"best":25,"approx":80,"series":26}]'::jsonb THEN RAISE EXCEPTION 'Full history expansion failed %',x; END IF;
 -- Remove old synthetic receipt to test exact 4/3 qualification boundaries below.
 DELETE FROM public.tf_attempt_owners WHERE participant_id=(SELECT id FROM public.tf_participants WHERE recovery_hash=a) AND ended_utc=150;
 BEGIN
 PERFORM tf_community.club_stats_settings(repeat('2',64),cid,NULL,false);
 RAISE EXCEPTION 'Non-founder changed publication';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 BEGIN
 PERFORM tf_community.club_stats_settings(repeat('5',64),cid,true,NULL);
 RAISE EXCEPTION 'Youth included without access';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 PERFORM tf_community.club_stats_settings(repeat('2',64),cid,false,NULL);
 x:=tf_community.club_directory_stats('statsclub')->0->'stats';
 IF x->>'contributors'<>'2' OR x->'divisions'->0->>'qualified'<>'2' THEN RAISE EXCEPTION 'Consent withdrawal failed %',x; END IF;
 PERFORM tf_community.club_stats_settings(repeat('3',64),cid,false,NULL);
 x:=tf_community.club_directory_stats('statsclub')->0->'stats';
 IF x->>'contributors'<>'1' OR x->'divisions'->0->'distribution' IS DISTINCT FROM '{"under50":0,"from50":0,"from75":0,"from90":1,"topBand":90,"medianBand":90}'::jsonb THEN RAISE EXCEPTION 'Single contributor failed %',x; END IF;
 -- Keep only four latest valid receipts for A. Pre-join fixture already removed.
 DELETE FROM public.tf_attempt_owners WHERE participant_id=(SELECT id FROM public.tf_participants WHERE recovery_hash=a) AND attempt IN (SELECT id::bigint*100+g FROM public.tf_participants CROSS JOIN generate_series(1,4) g WHERE recovery_hash=a UNION ALL SELECT id::bigint*100+99 FROM public.tf_participants WHERE recovery_hash=a);
 x:=tf_community.club_directory_stats('statsclub')->0->'stats';
 IF x->'performances' IS DISTINCT FROM '[{"h":1,"c":1,"best":25,"approx":100,"series":4}]'::jsonb THEN RAISE EXCEPTION 'Four series performance failed %',x; END IF;
 IF x->>'qrSeries'<>'4' OR x->'divisions'->0->>'qualified'<>'1' OR x->'divisions'->0->'distribution' IS DISTINCT FROM '{"under50":0,"from50":0,"from75":0,"from90":1,"topBand":90,"medianBand":90}'::jsonb THEN RAISE EXCEPTION 'Four-series qualification failed %',x; END IF;
 DELETE FROM public.tf_attempt_owners WHERE participant_id=(SELECT id FROM public.tf_participants WHERE recovery_hash=a) AND attempt=(SELECT id::bigint*100+5 FROM public.tf_participants WHERE recovery_hash=a);
 x:=tf_community.club_directory_stats('statsclub')->0->'stats';
 IF x->'performances' IS DISTINCT FROM '[{"h":1,"c":1,"best":25,"approx":null,"series":3}]'::jsonb THEN RAISE EXCEPTION 'Best with three series failed %',x; END IF;
 IF x->>'qrSeries'<>'3' OR x->'divisions' IS DISTINCT FROM '[]'::jsonb THEN RAISE EXCEPTION 'Three-series exclusion failed %',x; END IF;
 PERFORM tf_community.club_stats_settings(a,cid,false,NULL);
 x:=tf_community.club_directory_stats('statsclub')->0->'stats';
 IF x->'performances' IS DISTINCT FROM '[]'::jsonb THEN RAISE EXCEPTION 'Opt-out performance exposed %',x; END IF;
 IF x->>'contributors'<>'0' OR x->'divisions' IS DISTINCT FROM '[]'::jsonb THEN RAISE EXCEPTION 'No consent failed %',x; END IF;
 PERFORM tf_community.club_stats_settings(a,cid,NULL,false);
 IF (tf_community.club_directory_stats('statsclub')->0->'stats') IS DISTINCT FROM 'null'::jsonb THEN RAISE EXCEPTION 'Club opt-out failed'; END IF;
 PERFORM tf_community.club_access(a,'listClub',false,NULL);
 IF jsonb_array_length(tf_community.club_directory_stats('statsclub'))<>0 THEN RAISE EXCEPTION 'Private club exposed'; END IF;
 RAISE NOTICE 'PASS statistics defaults, adult consent, distinct devices, latest eight, legacy consent and full-history expansion, distribution, opt-out and privacy';
END $$;
ROLLBACK;
