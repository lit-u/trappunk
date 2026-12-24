-- Club gallery candidate. Apply only to an isolated test database first.
BEGIN;
CREATE TABLE tf_community.club_photos (
 club_id uuid NOT NULL REFERENCES tf_community.clubs(id) ON DELETE CASCADE,
 id uuid NOT NULL,
 author_id integer NOT NULL REFERENCES public.tf_participants(id) ON DELETE CASCADE,
 caption text NOT NULL CHECK(char_length(caption)<=160),
 jpeg bytea NOT NULL CHECK(octet_length(jpeg) BETWEEN 4 AND 40000),
 requested_public boolean NOT NULL DEFAULT false,
 approved_public boolean NOT NULL DEFAULT false,
 created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 PRIMARY KEY(club_id,id),
 CHECK(NOT approved_public OR requested_public)
);
CREATE INDEX club_photos_order ON tf_community.club_photos(club_id,created_at DESC,id);
REVOKE ALL ON tf_community.club_photos FROM PUBLIC;
CREATE FUNCTION tf_community.club_gallery_adult(p_id integer) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
 SELECT EXISTS(SELECT 1 FROM public.tf_participants u WHERE u.id=p_id
 AND u.age_group IN ('18+','22+','60+') AND (u.age IS NULL OR u.age>=18)
 AND (EXISTS(SELECT 1 FROM tf_community.invited_profiles i WHERE i.participant_id=u.id AND i.active)
 OR EXISTS(SELECT 1 FROM tf_community.owner_club_pilot o WHERE o.participant_id=u.id AND o.active
 AND NOT EXISTS(SELECT 1 FROM tf_community.invited_profiles i WHERE i.participant_id=u.id AND NOT i.active))));
$$;
REVOKE ALL ON FUNCTION tf_community.club_gallery_adult(integer) FROM PUBLIC;
CREATE FUNCTION tf_community.club_gallery(p_hash text,p_club uuid,p_action text,p_id uuid,p_caption text,p_image bytea,p_share boolean,p_page integer) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE who integer; owner_ok boolean; member_ok boolean; total integer; result jsonb; saved tf_community.club_photos%ROWTYPE;
BEGIN
 IF p_hash IS NULL OR p_hash !~ '^[0-9a-f]{64}$' OR p_club IS NULL OR p_action IS NULL
 OR p_action NOT IN ('access','list','add','remove','share','approve') OR p_page IS NULL OR p_page NOT BETWEEN 0 AND 8
 OR (p_action IN ('add','remove','share','approve') AND p_id IS NULL)
 OR (p_action IN ('add','share','approve') AND p_share IS NULL) THEN
 RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023'; END IF;
 -- Use the same lock as existing club membership operations; recheck every mutation.
 PERFORM pg_advisory_xact_lock(827341,20261207);
 SELECT u.id INTO who FROM public.tf_participants u WHERE u.recovery_hash=p_hash;
 IF NOT FOUND OR NOT tf_community.club_gallery_adult(who) THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
 SELECT c.founder_id=who INTO owner_ok FROM tf_community.clubs c
 JOIN tf_community.club_members f ON f.club_id=c.id AND f.participant_id=c.founder_id AND f.state='accepted'
 JOIN tf_community.owner_club_pilot o ON o.club_id=c.id AND o.participant_id=c.founder_id AND o.active
 WHERE c.id=p_club AND c.state='active';
 member_ok:=FOUND AND EXISTS(SELECT 1 FROM tf_community.club_members m WHERE m.club_id=p_club AND m.participant_id=who AND m.state='accepted');
 IF NOT member_ok THEN
  -- A departing author may still remove their own photo, but gets no roster or gallery.
  IF p_action='remove' THEN DELETE FROM tf_community.club_photos WHERE club_id=p_club AND id=p_id AND author_id=who; RETURN jsonb_build_object('photos','[]'::jsonb,'total',0,'limit',100,'owner',false); END IF;
  RAISE EXCEPTION 'forbidden' USING ERRCODE='42501';
 END IF;
 IF p_action='access' THEN RETURN jsonb_build_object('allowed',true); END IF;
 IF p_action='add' THEN
  IF p_caption IS NULL OR char_length(p_caption)>160 OR p_caption ~ '[[:cntrl:]]' OR p_image IS NULL OR octet_length(p_image) NOT BETWEEN 4 AND 40000
  OR substring(p_image FROM 1 FOR 2)<>decode('ffd8','hex') OR substring(p_image FROM octet_length(p_image)-1 FOR 2)<>decode('ffd9','hex') THEN RAISE EXCEPTION 'invalid_photo' USING ERRCODE='22023'; END IF;
  SELECT * INTO saved FROM tf_community.club_photos WHERE club_id=p_club AND id=p_id;
  IF FOUND THEN
   IF saved.author_id<>who OR saved.jpeg<>p_image OR saved.caption<>p_caption OR saved.requested_public<>p_share THEN RAISE EXCEPTION 'photo_conflict' USING ERRCODE='23505'; END IF;
  ELSE
   IF (SELECT count(*) FROM tf_community.club_photos WHERE club_id=p_club)>=100 THEN RAISE EXCEPTION 'photo_limit' USING ERRCODE='23514'; END IF;
   INSERT INTO tf_community.club_photos(club_id,id,author_id,caption,jpeg,requested_public) VALUES(p_club,p_id,who,p_caption,p_image,p_share);
  END IF;
 ELSIF p_action='remove' THEN
  DELETE FROM tf_community.club_photos WHERE club_id=p_club AND id=p_id AND (author_id=who OR owner_ok);
 ELSIF p_action='share' THEN
  UPDATE tf_community.club_photos SET requested_public=p_share,approved_public=false WHERE club_id=p_club AND id=p_id AND author_id=who;
  IF NOT FOUND THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
 ELSIF p_action='approve' THEN
  IF NOT owner_ok THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
  UPDATE tf_community.club_photos SET approved_public=p_share WHERE club_id=p_club AND id=p_id AND (NOT p_share OR requested_public)
  AND tf_community.club_gallery_adult(author_id) AND EXISTS(SELECT 1 FROM tf_community.club_members m WHERE m.club_id=p_club AND m.participant_id=author_id AND m.state='accepted');
  IF NOT FOUND THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
 END IF;
 SELECT count(*)::int INTO total FROM tf_community.club_photos a WHERE a.club_id=p_club AND (owner_ok OR a.author_id=who OR (tf_community.club_gallery_adult(a.author_id) AND EXISTS(SELECT 1 FROM tf_community.club_members m WHERE m.club_id=p_club AND m.participant_id=a.author_id AND m.state='accepted')));
 SELECT coalesce(jsonb_agg(jsonb_build_object('id',a.id,'caption',a.caption,'image',replace(encode(a.jpeg,'base64'),chr(10),''),'mine',a.author_id=who,'requested',a.requested_public,'approved',a.approved_public,'canApprove',owner_ok AND tf_community.club_gallery_adult(a.author_id) AND EXISTS(SELECT 1 FROM tf_community.club_members m WHERE m.club_id=p_club AND m.participant_id=a.author_id AND m.state='accepted')) ORDER BY a.created_at DESC,a.id),'[]'::jsonb) INTO result
 FROM (SELECT * FROM tf_community.club_photos a WHERE a.club_id=p_club AND (owner_ok OR a.author_id=who OR (tf_community.club_gallery_adult(a.author_id) AND EXISTS(SELECT 1 FROM tf_community.club_members m WHERE m.club_id=p_club AND m.participant_id=a.author_id AND m.state='accepted'))) ORDER BY a.created_at DESC,a.id LIMIT 12 OFFSET p_page*12) a;
 RETURN jsonb_build_object('photos',result,'total',total,'limit',100,'owner',owner_ok);
END $$;
REVOKE ALL ON FUNCTION tf_community.club_gallery(text,uuid,text,uuid,text,bytea,boolean,integer) FROM PUBLIC;
CREATE FUNCTION tf_community.club_gallery_public(p_slug text,p_page integer) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
 WITH permitted AS (
 SELECT a.caption,a.jpeg,a.created_at,a.id FROM tf_community.club_photos a
 JOIN tf_community.clubs c ON c.id=a.club_id
 JOIN tf_community.club_members m ON m.club_id=c.id AND m.participant_id=a.author_id AND m.state='accepted'
 WHERE p_slug ~ '^[a-z0-9][a-z0-9_-]{1,23}$' AND p_page BETWEEN 0 AND 8 AND c.slug=p_slug AND c.state='active'
 AND a.requested_public AND a.approved_public AND tf_community.club_gallery_adult(a.author_id)
 AND EXISTS(SELECT 1 FROM jsonb_array_elements(tf_community.club_directory_public(p_slug)) d WHERE d->>'slug'=p_slug)
 ), page AS (SELECT * FROM permitted ORDER BY created_at DESC,id LIMIT 12 OFFSET greatest(0,least(8,coalesce(p_page,0)))*12)
 SELECT jsonb_build_object('photos',coalesce((SELECT jsonb_agg(jsonb_build_object('caption',caption,'image',replace(encode(jpeg,'base64'),chr(10),'')) ORDER BY created_at DESC,id) FROM page),'[]'::jsonb),'total',(SELECT count(*) FROM permitted),'limit',100);
$$;
REVOKE ALL ON FUNCTION tf_community.club_gallery_public(text,integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION tf_community.club_gallery(text,uuid,text,uuid,text,bytea,boolean,integer) TO tf_owner_pilot_app;
GRANT EXECUTE ON FUNCTION tf_community.club_gallery_public(text,integer) TO tf_owner_pilot_app;
COMMIT;
