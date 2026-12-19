-- Additive choice expansion, retain all existing emblem/theme values and function privileges.
BEGIN;
ALTER TABLE tf_community.clubs DROP CONSTRAINT clubs_emblem_check, ADD CONSTRAINT clubs_emblem_check CHECK(emblem IN ('clay','fox','owl','rocket','wave','bolt','crown','star','alien','stone','chili','skull','tooth','cockroach','mushroom','shrimp','ufo','lobster','underpants','troll')), DROP CONSTRAINT clubs_theme_check, ADD CONSTRAINT clubs_theme_check CHECK(theme IN ('violet','ocean','forest','sunset','pink','lime','black'));
CREATE OR REPLACE FUNCTION tf_community.owner_club(p_hash text,p_action text,p_name text,p_label text,p_city text,p_country text,p_emblem text,p_theme text,p_adult boolean) RETURNS jsonb
 LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE who integer; owned boolean; declared_age integer; club uuid; output jsonb; can_create boolean;
BEGIN
 IF p_hash IS NULL OR p_hash !~ '^[0-9a-f]{64}$' OR p_action IS NULL OR p_action NOT IN ('load','create','edit') THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023'; END IF;
 PERFORM pg_advisory_xact_lock(827341,20261207);
 SELECT m.id,m.owns_tfgun,m.age,p.club_id INTO who,owned,declared_age,club
 FROM public.tf_participants m JOIN tf_community.owner_club_pilot p ON p.participant_id=m.id AND p.active
 WHERE m.recovery_hash=p_hash FOR UPDATE OF p,m;
 IF NOT FOUND OR (declared_age IS NOT NULL AND declared_age<18) THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
 can_create:=owned AND club IS NULL;
 IF p_action IN ('create','edit') THEN
  IF p_name IS NULL OR char_length(p_name) NOT BETWEEN 2 AND 40 OR p_label IS NULL OR p_label !~ '^[A-Z0-9][A-Z0-9 -]{0,19}$' OR p_city IS NULL OR char_length(p_city)>40 OR p_country IS NULL OR (p_country<>'' AND p_country !~ '^[A-Z]{2}$') OR p_emblem IS NULL OR p_emblem NOT IN ('clay','fox','owl','rocket','wave','bolt','crown','star','alien','stone','chili','skull','tooth','cockroach','mushroom','shrimp','ufo','lobster','underpants','troll') OR p_theme IS NULL OR p_theme NOT IN ('violet','ocean','forest','sunset','pink','lime','black') THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023'; END IF;
 END IF;
 IF p_action='create' AND club IS NULL THEN
  IF NOT owned OR p_adult IS DISTINCT FROM true THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
  INSERT INTO tf_community.clubs(name,label,city,country,founder_id,emblem,theme) VALUES(p_name,p_label,p_city,p_country,who,p_emblem,p_theme) RETURNING id INTO club;
  INSERT INTO tf_community.club_members(club_id,participant_id,state,accepted_at) VALUES(club,who,'accepted',clock_timestamp());
  UPDATE tf_community.owner_club_pilot SET club_id=club WHERE participant_id=who;
  can_create:=false;
 ELSIF p_action='edit' THEN
  UPDATE tf_community.clubs c SET name=p_name,label=p_label,city=p_city,country=p_country,emblem=p_emblem,theme=p_theme
  WHERE c.id=club AND c.founder_id=who AND c.state='active' AND EXISTS(SELECT 1 FROM tf_community.club_members m WHERE m.club_id=c.id AND m.participant_id=who AND m.state='accepted');
  IF NOT FOUND THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
 END IF;
 SELECT jsonb_build_object('name',c.name,'city',c.city,'country',c.country,'emblem',c.emblem,'theme',c.theme,
  'members',(SELECT count(*) FROM tf_community.club_members m WHERE m.club_id=c.id AND m.state='accepted'),
  'mySeries',(SELECT count(*) FROM public.tf_attempt_owners a WHERE a.participant_id=who AND a.school_id IS NULL))
 INTO output FROM tf_community.clubs c WHERE c.id=club AND c.founder_id=who AND c.state='active'
 AND EXISTS(SELECT 1 FROM tf_community.club_members m WHERE m.club_id=c.id AND m.participant_id=who AND m.state='accepted');
 RETURN jsonb_build_object('club',output,'canCreate',can_create);
END $$;
COMMIT;
