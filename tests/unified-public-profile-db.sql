\set ON_ERROR_STOP on
CREATE ROLE tf_owner_pilot_app LOGIN;
CREATE SCHEMA tf_gallery;
CREATE SCHEMA tf_community;
GRANT USAGE ON SCHEMA tf_gallery TO tf_owner_pilot_app;
CREATE TABLE public.tf_participants(id int PRIMARY KEY,age_group text,age int,recovery_hash text);
CREATE TABLE public.tf_profile_preferences(participant_id int PRIMARY KEY,handle text,is_public boolean DEFAULT false,share_history boolean DEFAULT false,share_charts boolean DEFAULT false);
CREATE TABLE tf_gallery.pilot_profiles(participant_id int PRIMARY KEY,active boolean NOT NULL);
CREATE TABLE tf_gallery.photos(participant_id int,id int,caption text,jpeg bytea,created_at timestamptz DEFAULT now());
CREATE FUNCTION tf_community.youth_qr_allowed(text) RETURNS boolean LANGUAGE sql AS $$ SELECT $1='active-youth' $$;
INSERT INTO public.tf_participants VALUES(1,'22+',NULL,'adult'),(2,'15+',NULL,'active-youth'),(3,'15+',NULL,'withdrawn-youth'),(4,'10+',NULL,'under15');
INSERT INTO public.tf_profile_preferences VALUES(1,'test-adult',true,true,true),(2,'test-youth',true,false,false),(3,'test-withdrawn',true,false,false),(4,'test-under15',true,false,false);
INSERT INTO tf_gallery.pilot_profiles VALUES(1,true),(2,true),(3,true),(4,true);
INSERT INTO tf_gallery.photos(participant_id,id,caption,jpeg) SELECT id,id,'Synthetic photo',decode('ffd8ffd9','hex') FROM public.tf_participants;
CREATE TABLE tf_community.clubs(id int PRIMARY KEY,slug text);
CREATE TABLE tf_community.club_members(club_id int,participant_id int,state text);
INSERT INTO tf_community.clubs VALUES(1,'public-club'),(2,'private-club');
INSERT INTO tf_community.club_members VALUES(1,1,'accepted'),(1,2,'accepted'),(1,3,'accepted'),(1,4,'accepted'),(2,1,'accepted');
CREATE FUNCTION tf_community.qr_profile_allowed(text) RETURNS boolean LANGUAGE sql AS $$ SELECT $1='adult' $$;
CREATE FUNCTION tf_community.club_directory_public(text) RETURNS jsonb LANGUAGE sql AS $$ SELECT CASE WHEN $1 IS NULL OR $1='public-club' THEN '[{"slug":"public-club"}]'::jsonb ELSE '[]'::jsonb END $$;
\ir ../db/unified-public-profile.sql
DO $$ BEGIN
 IF tf_community.public_club_members(NULL,'adult',true,true)<>'{"public-club":[]}'::jsonb THEN RAISE EXCEPTION 'legacy members leaked'; END IF;
 IF EXISTS(SELECT 1 FROM public.tf_profile_preferences WHERE share_gallery) THEN RAISE EXCEPTION 'legacy consent expanded'; END IF;
 IF tf_gallery.public_photos('test-adult')<>'[]'::jsonb OR tf_gallery.public_photos('test-youth')<>'[]'::jsonb THEN RAISE EXCEPTION 'old photos leaked'; END IF;
END $$;
UPDATE public.tf_profile_preferences SET share_gallery=true;
DO $$ BEGIN
 IF EXISTS(SELECT 1 FROM public.tf_profile_preferences WHERE NOT share_history OR NOT share_charts) THEN RAISE EXCEPTION 'not unified'; END IF;
 IF tf_gallery.public_photos('test-adult')<>'[{"caption":"Synthetic photo","image":"/9j/2Q=="}]'::jsonb OR tf_gallery.public_photos('test-youth')<>tf_gallery.public_photos('test-adult') THEN RAISE EXCEPTION 'public projection mismatch'; END IF;
 IF tf_gallery.public_photos('test-withdrawn')<>'[]'::jsonb OR tf_gallery.public_photos('test-under15')<>'[]'::jsonb THEN RAISE EXCEPTION 'ineligible profile leaked'; END IF;
END $$;
DO $$ BEGIN
 IF tf_community.public_club_members(NULL,'adult',true,true)<>'{"public-club":[{"handle":"test-adult"},{"handle":"test-youth"}]}'::jsonb THEN RAISE EXCEPTION 'roster mismatch'; END IF;
 IF tf_community.public_club_members('private-club','adult',true,true)<>'{}'::jsonb THEN RAISE EXCEPTION 'private club leaked'; END IF;
 IF tf_community.public_club_members(NULL,'adult',true,false)<>'{"public-club":[{"handle":"test-adult"}]}'::jsonb THEN RAISE EXCEPTION 'youth flag bypass'; END IF;
END $$;
GRANT USAGE ON SCHEMA tf_community TO tf_owner_pilot_app;
SET ROLE tf_owner_pilot_app;
DO $$ BEGIN
 IF tf_community.public_club_members(NULL,'adult',true,true)<>'{"public-club":[{"handle":"test-adult"},{"handle":"test-youth"}]}'::jsonb THEN RAISE EXCEPTION 'runtime roster failed'; END IF;
 IF tf_gallery.public_photos('test-youth')='[]'::jsonb THEN RAISE EXCEPTION 'runtime read unavailable'; END IF;
 IF has_table_privilege(current_user,'tf_gallery.photos','SELECT') THEN RAISE EXCEPTION 'direct table read granted'; END IF;
END $$;
RESET ROLE;
UPDATE public.tf_profile_preferences SET is_public=false WHERE participant_id IN (1,2);
DO $$ BEGIN
 IF EXISTS(SELECT 1 FROM public.tf_profile_preferences WHERE participant_id IN (1,2) AND (share_gallery OR share_history OR share_charts)) THEN RAISE EXCEPTION 'revocation failed'; END IF;
 IF tf_gallery.public_photos('test-adult')<>'[]'::jsonb OR tf_gallery.public_photos('test-youth')<>'[]'::jsonb THEN RAISE EXCEPTION 'revoked photos leaked'; END IF;
END $$;
DO $$ BEGIN
 IF tf_community.public_club_members(NULL,'adult',true,true)<>'{"public-club":[]}'::jsonb THEN RAISE EXCEPTION 'revoked roster leaked'; END IF;
END $$;
SELECT 'UNIFIED PUBLIC GALLERY AND ROSTER SQL PASS' AS result;
