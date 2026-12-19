-- Independent club address, no name-derived slug or automatic publication.
BEGIN;
ALTER TABLE tf_community.clubs ADD COLUMN slug text UNIQUE CHECK(slug ~ '^[a-z0-9][a-z0-9_-]{1,23}$');
CREATE TABLE tf_community.club_slug_registry(slug text PRIMARY KEY CHECK(slug ~ '^[a-z0-9][a-z0-9_-]{1,23}$'),club_id uuid REFERENCES tf_community.clubs(id) ON DELETE SET NULL);
CREATE TABLE tf_community.club_slug_changes(club_id uuid NOT NULL REFERENCES tf_community.clubs(id),changed_at timestamptz NOT NULL DEFAULT clock_timestamp());
CREATE INDEX club_slug_changes_recent ON tf_community.club_slug_changes(club_id,changed_at);
REVOKE ALL ON tf_community.club_slug_registry,tf_community.club_slug_changes FROM PUBLIC;
CREATE FUNCTION tf_community.club_address(p_hash text,p_slug text) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE cid uuid; previous text; holder uuid; recent integer; skeleton text;
BEGIN
 IF p_hash IS NULL OR p_hash !~ '^[0-9a-f]{64}$' OR (p_slug IS NOT NULL AND p_slug !~ '^[a-z0-9][a-z0-9_-]{1,23}$') THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023'; END IF;
 PERFORM pg_advisory_xact_lock(827341,20261207);
 SELECT c.id,c.slug INTO cid,previous FROM public.tf_participants u
 JOIN tf_community.owner_club_pilot p ON p.participant_id=u.id AND p.active
 JOIN tf_community.clubs c ON c.id=p.club_id AND c.founder_id=u.id AND c.state='active'
 JOIN tf_community.club_members m ON m.club_id=c.id AND m.participant_id=u.id AND m.state='accepted'
 WHERE u.recovery_hash=p_hash AND (u.age IS NULL OR u.age>=18) AND (u.age_group IS NULL OR u.age_group IN ('18+','22+','60+'))
 AND NOT EXISTS(SELECT 1 FROM tf_community.invited_profiles i WHERE i.participant_id=u.id AND NOT i.active)
 FOR UPDATE OF c;
 IF NOT FOUND THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
 SELECT count(*)::int INTO recent FROM tf_community.club_slug_changes WHERE club_id=cid AND changed_at>clock_timestamp()-interval '12 months';
 IF p_slug IS NOT NULL AND p_slug IS DISTINCT FROM previous THEN
  skeleton:=regexp_replace(regexp_replace(p_slug,'[-_]','','g'),'[0-9]+$','');
  IF skeleton ~ '^(admin|administrator|moderator|official|staff|support|trapfan|trapfangun|tfgun|tfcompete|tflive|tfcoach|tfvj|tfdj|trappunk|25slingshot|4gyro|tfreferee|tfgateway)' OR EXISTS(SELECT 1 FROM public.tf_profile_handle_registry WHERE participant_id IS NULL AND (handle=p_slug OR (skeleton<>'' AND regexp_replace(regexp_replace(handle,'[-_]','','g'),'[0-9]+$','')=skeleton))) THEN RAISE EXCEPTION 'reserved' USING ERRCODE='23505'; END IF;
  IF previous IS NOT NULL AND recent>=3 THEN RAISE EXCEPTION 'capacity' USING ERRCODE='23514'; END IF;
  INSERT INTO tf_community.club_slug_registry(slug,club_id) VALUES(p_slug,cid) ON CONFLICT(slug) DO NOTHING;
  SELECT club_id INTO holder FROM tf_community.club_slug_registry WHERE slug=p_slug;
  IF holder IS DISTINCT FROM cid THEN RAISE EXCEPTION 'taken' USING ERRCODE='23505'; END IF;
  IF previous IS NOT NULL THEN INSERT INTO tf_community.club_slug_changes(club_id) VALUES(cid);recent:=recent+1; END IF;
  UPDATE tf_community.clubs SET slug=p_slug WHERE id=cid;
  previous:=p_slug;
 END IF;
 RETURN jsonb_build_object('slug',previous,'slugChangesRemaining',greatest(0,3-recent));
END $$;
CREATE FUNCTION tf_community.club_directory_public(p_slug text) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
 SELECT coalesce(jsonb_agg(to_jsonb(x) ORDER BY x.country,x.city,x.name),'[]'::jsonb) FROM (
 SELECT c.slug,c.name,c.city,c.country,c.emblem,c.theme
 FROM tf_community.clubs c JOIN tf_community.club_directory d ON d.club_id=c.id AND d.listed
 JOIN tf_community.owner_club_pilot p ON p.club_id=c.id AND p.participant_id=c.founder_id AND p.active
 JOIN tf_community.club_members m ON m.club_id=c.id AND m.participant_id=c.founder_id AND m.state='accepted'
 WHERE c.state='active' AND (p_slug IS NULL OR c.slug=p_slug) ORDER BY c.country,c.city,c.name,c.id LIMIT 200
 ) x
$$;
REVOKE ALL ON FUNCTION tf_community.club_address(text,text),tf_community.club_directory_public(text) FROM PUBLIC;
-- Explicit runtime EXECUTE grants required after review. No direct table grants.
COMMIT;
