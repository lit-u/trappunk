-- Private owner gallery, independent of clubs and public profile preferences.
BEGIN;
CREATE SCHEMA tf_gallery;
REVOKE ALL ON SCHEMA tf_gallery FROM PUBLIC;
CREATE TABLE tf_gallery.pilot_profiles (
 participant_id integer PRIMARY KEY REFERENCES public.tf_participants(id) ON DELETE CASCADE,
 active boolean NOT NULL DEFAULT true
);
CREATE TABLE tf_gallery.photos (
 participant_id integer NOT NULL REFERENCES tf_gallery.pilot_profiles(participant_id) ON DELETE CASCADE,
 id uuid NOT NULL,
 caption text NOT NULL CHECK(char_length(caption)<=160),
 jpeg bytea NOT NULL CHECK(octet_length(jpeg) BETWEEN 4 AND 40000),
 created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 PRIMARY KEY(participant_id,id)
);
CREATE INDEX gallery_order ON tf_gallery.photos(participant_id,created_at DESC,id);
REVOKE ALL ON ALL TABLES IN SCHEMA tf_gallery FROM PUBLIC;
CREATE FUNCTION tf_gallery.manage(p_hash text,p_action text,p_id uuid,p_caption text,p_image bytea) RETURNS jsonb
 LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE who integer; saved tf_gallery.photos%ROWTYPE; result jsonb;
BEGIN
 IF p_hash IS NULL OR p_hash !~ '^[0-9a-f]{64}$' OR p_action IS NULL OR p_action NOT IN ('list','add','edit','remove') THEN
  RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023';
 END IF;
 SELECT m.id INTO who FROM public.tf_participants m JOIN tf_gallery.pilot_profiles p ON p.participant_id=m.id AND p.active
 WHERE m.recovery_hash=p_hash AND (m.age IS NULL OR m.age>=18) AND (m.age_group IS NULL OR m.age_group IN ('18+','22+','60+'))
 FOR UPDATE OF p;
 IF NOT FOUND THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
 IF p_action<>'list' AND p_id IS NULL THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023'; END IF;
 IF p_action IN ('add','edit') AND (p_caption IS NULL OR char_length(p_caption)>160) THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023'; END IF;
 IF p_action='add' THEN
  IF p_image IS NULL OR octet_length(p_image) NOT BETWEEN 4 AND 40000 OR substring(p_image FROM 1 FOR 2)<>decode('ffd8','hex') OR substring(p_image FROM octet_length(p_image)-1 FOR 2)<>decode('ffd9','hex') THEN RAISE EXCEPTION 'invalid_photo' USING ERRCODE='22023'; END IF;
  SELECT * INTO saved FROM tf_gallery.photos WHERE participant_id=who AND id=p_id;
  IF FOUND THEN
   IF saved.jpeg<>p_image OR saved.caption<>p_caption THEN RAISE EXCEPTION 'photo_conflict' USING ERRCODE='23505'; END IF;
  ELSE
   IF (SELECT count(*) FROM tf_gallery.photos WHERE participant_id=who)>=12 THEN RAISE EXCEPTION 'photo_limit' USING ERRCODE='23514'; END IF;
   INSERT INTO tf_gallery.photos(participant_id,id,caption,jpeg) VALUES(who,p_id,p_caption,p_image);
  END IF;
 ELSIF p_action='edit' THEN
  UPDATE tf_gallery.photos SET caption=p_caption WHERE participant_id=who AND id=p_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'photo_not_found' USING ERRCODE='P0002'; END IF;
 ELSIF p_action='remove' THEN
  -- Idempotent removal of only the authenticated owner's selected photo.
  DELETE FROM tf_gallery.photos WHERE participant_id=who AND id=p_id;
 END IF;
 SELECT coalesce(jsonb_agg(jsonb_build_object('id',id,'caption',caption,'image',replace(encode(jpeg,'base64'),chr(10),'')) ORDER BY created_at DESC,id),'[]'::jsonb) INTO result FROM tf_gallery.photos WHERE participant_id=who;
 RETURN jsonb_build_object('photos',result,'limit',12);
END $$;
REVOKE ALL ON FUNCTION tf_gallery.manage(text,text,uuid,text,bytea) FROM PUBLIC;
COMMIT;
