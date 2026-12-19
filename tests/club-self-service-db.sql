-- Synthetic fixtures on disposable CI database. No Production access.
BEGIN;
INSERT INTO public.tf_participants(recovery_hash,name,city,age_group,owns_tfgun,consent_version)
VALUES (repeat('a',64),'QA A','','22+',false,1),(repeat('b',64),'QA B','','22+',false,1),(repeat('c',64),'QA C','','15+',false,1),(repeat('d',64),'QA D','','22+',false,1);
INSERT INTO tf_community.invited_profiles(participant_id) SELECT id FROM public.tf_participants WHERE recovery_hash IN (repeat('a',64),repeat('b',64),repeat('c',64),repeat('d',64));
INSERT INTO tf_community.club_join_pilot(participant_id) SELECT participant_id FROM tf_community.invited_profiles;
INSERT INTO tf_community.qr_profiles(participant_id) SELECT participant_id FROM tf_community.invited_profiles;
INSERT INTO public.tf_result_devices(device,enabled) VALUES('010203040506',true);
INSERT INTO public.tf_attempt_owners(device,attempt,participant_id,proof_id,h,c,program,first_hits,second_hits,score,started_utc,ended_utc,outcomes)
SELECT '010203040506',id,id,repeat('e',64),1,1,1,25,0,25,100,150,array_fill(1::smallint,ARRAY[25]) FROM public.tf_participants WHERE recovery_hash IN (repeat('a',64),repeat('c',64),repeat('d',64));
SET LOCAL ROLE tf_owner_pilot_app;
DO $$
DECLARE a text:=repeat('a',64); b text:=repeat('b',64); c text:=repeat('c',64); d text:=repeat('d',64); x jsonb; club_a uuid; club_d uuid; 
BEGIN
 x:=tf_community.owner_club(a,'load',null,null,null,null,null,null,false);
 IF x->'canCreate' IS DISTINCT FROM 'true'::jsonb THEN RAISE EXCEPTION 'Verified QR, no TFGUN must qualify'; END IF;
 x:=tf_community.owner_club(b,'load',null,null,null,null,null,null,false);
 IF x->'canCreate' IS DISTINCT FROM 'false'::jsonb OR x->'hasVerifiedSeries' IS DISTINCT FROM 'false'::jsonb THEN RAISE EXCEPTION 'No receipt must not qualify'; END IF;
 BEGIN
 PERFORM tf_community.owner_club(b,'create','No QR','NO QR','','LT','alien','lime',true);
 RAISE EXCEPTION 'No-QR create allowed';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 BEGIN
 PERFORM tf_community.owner_club(c,'create','Minor','MINOR','','LT','alien','lime',true);
 RAISE EXCEPTION 'Minor create allowed';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 x:=tf_community.owner_club(a,'create','Club A','CLUB A','','LT','alien','lime',true);
 IF x->'club'->>'name' IS DISTINCT FROM 'Club A' THEN RAISE EXCEPTION 'Create failed'; END IF;
 PERFORM tf_community.owner_club(a,'create','Club A','CLUB A','','LT','alien','lime',true);
 x:=tf_community.multi_clubhome(a,'load','{}',true);
 club_a:=(x->'clubs'->0->>'id')::uuid;
 PERFORM tf_community.owner_club(d,'create','Club D','CLUB D','','LT','alien','lime',true);
 x:=tf_community.multi_clubhome(d,'load','{}',true);
 club_d:=(x->'clubs'->0->>'id')::uuid;
 IF club_a IS NULL OR club_d IS NULL OR club_a=club_d THEN RAISE EXCEPTION 'Independent founders failed'; END IF;
 BEGIN
 PERFORM tf_community.multi_clubhome(d,'load',jsonb_build_object('clubId',club_a),true);
 RAISE EXCEPTION 'Cross-club access allowed';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 IF jsonb_array_length(tf_community.public_clubs())<>0 THEN RAISE EXCEPTION 'Private default failed'; END IF;
 PERFORM tf_community.club_access(a,'listClub',true,null);
 IF jsonb_array_length(tf_community.public_clubs())<>1 THEN RAISE EXCEPTION 'Opt-in directory failed'; END IF;
 PERFORM tf_community.club_access(a,'issue',null,repeat('f',64));
 PERFORM tf_community.club_access(b,'redeem',null,repeat('f',64));
 x:=tf_community.multi_clubhome(b,'load',jsonb_build_object('clubId',club_a),false);
 IF x->'clubs'->0->'owner' IS DISTINCT FROM 'false'::jsonb THEN RAISE EXCEPTION 'Member role failed'; END IF;
 BEGIN
 PERFORM tf_community.multi_clubhome(b,'createTeam',jsonb_build_object('clubId',club_a,'name','No','format','x2','emblem','clay','theme','violet'),true);
 RAISE EXCEPTION 'Member became founder';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 BEGIN
 PERFORM 1 FROM tf_community.clubs;
 RAISE EXCEPTION 'Direct raw club access allowed';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 x:=tf_community.club_address(a,'jura2km');
 IF x->>'slug' IS DISTINCT FROM 'jura2km' OR x->>'slugChangesRemaining' IS DISTINCT FROM '3' THEN RAISE EXCEPTION 'Slug assignment failed'; END IF;
 IF jsonb_array_length(tf_community.club_directory_public('jura2km'))<>1 THEN RAISE EXCEPTION 'Public address missing'; END IF;
 PERFORM tf_community.owner_club(a,'edit','New Name','NEW NAME','','LT','alien','lime',false);
 IF tf_community.club_address(a,NULL)->>'slug' IS DISTINCT FROM 'jura2km' THEN RAISE EXCEPTION 'Name changed slug'; END IF;
 BEGIN
 PERFORM tf_community.club_address(d,'jura2km');
 RAISE EXCEPTION 'Duplicate slug allowed';
 EXCEPTION WHEN unique_violation THEN NULL; END;
 BEGIN
 PERFORM tf_community.club_address(b,'member');
 RAISE EXCEPTION 'Member assigned founder slug';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 PERFORM tf_community.club_access(a,'listClub',false,null);
 IF jsonb_array_length(tf_community.club_directory_public('jura2km'))<>0 THEN RAISE EXCEPTION 'Private club exposed'; END IF;
 PERFORM tf_community.club_address(a,'jura2km2');
 PERFORM tf_community.club_address(a,'jura2km3');
 x:=tf_community.club_address(a,'jura2km4');
 IF x->>'slugChangesRemaining' IS DISTINCT FROM '0' THEN RAISE EXCEPTION 'Quota not enforced'; END IF;
 BEGIN
 PERFORM tf_community.club_address(a,'jura2km5');
 RAISE EXCEPTION 'Fourth change allowed';
 EXCEPTION WHEN check_violation THEN NULL; END;
 BEGIN
 PERFORM tf_community.club_address(d,'jura2km');
 RAISE EXCEPTION 'Old address reassigned';
 EXCEPTION WHEN unique_violation THEN NULL; END;
 BEGIN
 PERFORM tf_community.club_address(d,'admin');
 RAISE EXCEPTION 'Reserved address assigned';
 EXCEPTION WHEN unique_violation THEN NULL; END;
 RAISE NOTICE 'PASS independent club address, uniqueness, private visibility, founder-only rights and quota';
 RAISE NOTICE 'PASS QR eligibility, no ownership requirement, idempotency, cross-club/member restrictions, directory opt-in and invite';
END $$;
ROLLBACK;
