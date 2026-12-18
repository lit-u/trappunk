-- One private, sanitized, square avatar per existing owner club.
BEGIN;
CREATE TABLE tf_community.club_avatars (
 club_id uuid PRIMARY KEY REFERENCES tf_community.clubs(id) ON DELETE CASCADE,
 jpeg bytea NOT NULL CHECK(octet_length(jpeg) BETWEEN 4 AND 40000),
 updated_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
REVOKE ALL ON tf_community.club_avatars FROM PUBLIC;
CREATE FUNCTION tf_community.club_avatar(p_hash text,p_action text,p_image bytea) RETURNS jsonb
 LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE cid uuid; image text;
BEGIN
 IF p_hash IS NULL OR p_hash !~ '^[0-9a-f]{64}$' OR p_action IS NULL OR p_action NOT IN ('load','save','remove') THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023'; END IF;
 PERFORM pg_advisory_xact_lock(827341,20261207);
 SELECT c.id INTO cid FROM public.tf_participants u
 JOIN tf_community.owner_club_pilot p ON p.participant_id=u.id AND p.active
 JOIN tf_community.clubs c ON c.id=p.club_id AND c.founder_id=u.id AND c.state='active'
 JOIN tf_community.club_members m ON m.club_id=c.id AND m.participant_id=u.id AND m.state='accepted'
 WHERE u.recovery_hash=p_hash AND (u.age IS NULL OR u.age>=18) AND (u.age_group IS NULL OR u.age_group IN ('18+','22+','60+'))
 FOR UPDATE OF p,u,c;
 IF NOT FOUND THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
 IF p_action='save' THEN
  IF p_image IS NULL OR octet_length(p_image) NOT BETWEEN 4 AND 40000 OR substring(p_image FROM 1 FOR 2)<>decode('ffd8','hex') OR substring(p_image FROM octet_length(p_image)-1 FOR 2)<>decode('ffd9','hex') THEN RAISE EXCEPTION 'invalid_photo' USING ERRCODE='22023'; END IF;
  INSERT INTO tf_community.club_avatars(club_id,jpeg) VALUES(cid,p_image) ON CONFLICT(club_id) DO UPDATE SET jpeg=excluded.jpeg,updated_at=clock_timestamp();
 ELSIF p_action='remove' THEN
  DELETE FROM tf_community.club_avatars WHERE club_id=cid;
 END IF;
 SELECT replace(encode(a.jpeg,'base64'),chr(10),'') INTO image FROM tf_community.club_avatars a WHERE a.club_id=cid;
 RETURN jsonb_build_object('image',image);
END $$;
REVOKE ALL ON FUNCTION tf_community.club_avatar(text,text,bytea) FROM PUBLIC;
COMMIT;
