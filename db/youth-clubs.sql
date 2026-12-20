-- Scoped 15–17 sports-club access. Disabled until release activation.
BEGIN;
CREATE TABLE tf_community.youth_club_switch (id boolean PRIMARY KEY CHECK(id), enabled boolean NOT NULL DEFAULT false);
INSERT INTO tf_community.youth_club_switch(id,enabled) VALUES(true,false);
REVOKE ALL ON tf_community.youth_club_switch FROM PUBLIC,tf_owner_pilot_app;
CREATE FUNCTION tf_community.youth_club_member(p_id integer) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$ SELECT coalesce((SELECT enabled FROM tf_community.youth_club_switch WHERE id),false) AND EXISTS(SELECT 1 FROM tf_community.youth_qr_profiles q JOIN public.tf_participants u ON u.id=q.participant_id WHERE q.participant_id=p_id AND q.active AND u.age_group='15+' AND u.age IS NULL) $$;
CREATE FUNCTION tf_community.youth_club_allowed(p_hash text) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$ SELECT EXISTS(SELECT 1 FROM public.tf_participants u WHERE u.recovery_hash=p_hash AND tf_community.youth_club_member(u.id)) $$;
REVOKE ALL ON FUNCTION tf_community.youth_club_member(integer),tf_community.youth_club_allowed(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION tf_community.youth_club_allowed(text) TO tf_owner_pilot_app;
CREATE OR REPLACE FUNCTION tf_community.owner_club(p_hash text,p_action text,p_name text,p_label text,p_city text,p_country text,p_emblem text,p_theme text,p_adult boolean) RETURNS jsonb
 LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE who integer; club uuid; output jsonb; can_create boolean; has_verified boolean; has_membership boolean;
BEGIN
 IF p_hash IS NULL OR p_hash !~ '^[0-9a-f]{64}$' OR p_action IS NULL OR p_action NOT IN ('load','create','edit') THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023'; END IF;
 PERFORM pg_advisory_xact_lock(827341,20261207);
 SELECT m.id,p.club_id INTO who,club
 FROM public.tf_participants m LEFT JOIN tf_community.owner_club_pilot p ON p.participant_id=m.id
 WHERE m.recovery_hash=p_hash AND (m.age IS NULL OR m.age>=18)
 AND (tf_community.youth_club_member(m.id) AND (p.participant_id IS NULL OR p.active) OR ((p.active AND (m.age_group IS NULL OR m.age_group IN ('18+','22+','60+')) AND NOT EXISTS(SELECT 1 FROM tf_community.invited_profiles i WHERE i.participant_id=m.id AND NOT i.active)) OR
      (p.participant_id IS NULL AND tf_community.invited_profile_allowed(p_hash))))
 FOR UPDATE OF m;
 IF NOT FOUND THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
 SELECT EXISTS(SELECT 1 FROM public.tf_attempt_owners a WHERE a.participant_id=who AND a.school_id IS NULL) INTO has_verified;
 SELECT EXISTS(SELECT 1 FROM tf_community.club_members cm JOIN tf_community.clubs c ON c.id=cm.club_id WHERE cm.participant_id=who AND cm.state='accepted' AND c.state='active') INTO has_membership;
 can_create:=club IS NULL AND has_verified AND NOT has_membership;
 IF p_action IN ('create','edit') THEN
  IF p_name IS NULL OR char_length(p_name) NOT BETWEEN 2 AND 40 OR p_label IS NULL OR p_label !~ '^[A-Z0-9][A-Z0-9 -]{0,19}$' OR p_city IS NULL OR char_length(p_city)>40 OR p_country IS NULL OR (p_country<>'' AND p_country !~ '^[A-Z]{2}$') OR p_emblem IS NULL OR p_emblem NOT IN ('clay','fox','owl','rocket','wave','bolt','crown','star','alien','stone','chili','skull','tooth','cockroach','mushroom','shrimp','ufo','lobster','underpants','troll') OR p_theme IS NULL OR p_theme NOT IN ('violet','ocean','forest','sunset','pink','lime','black') THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023'; END IF;
 END IF;
 IF p_action='create' AND club IS NULL THEN
  IF NOT can_create OR p_adult IS DISTINCT FROM true THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
  INSERT INTO tf_community.clubs(name,label,city,country,founder_id,emblem,theme) VALUES(p_name,p_label,p_city,p_country,who,p_emblem,p_theme) RETURNING id INTO club;
  INSERT INTO tf_community.club_members(club_id,participant_id,state,accepted_at) VALUES(club,who,'accepted',clock_timestamp());
  INSERT INTO tf_community.owner_club_pilot(participant_id,club_id) VALUES(who,club)
  ON CONFLICT(participant_id) DO UPDATE SET club_id=excluded.club_id WHERE tf_community.owner_club_pilot.active;
  can_create:=false;
  has_membership:=true;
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
 RETURN jsonb_build_object('club',output,'canCreate',can_create,'hasVerifiedSeries',has_verified,'hasMembership',has_membership);
END $$;
CREATE OR REPLACE FUNCTION tf_community.club_access(p_hash text,p_action text,p_listed boolean,p_invite_hash text) RETURNS jsonb
 LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE who integer; club uuid; inv tf_community.club_invites%ROWTYPE; info jsonb; age_ok boolean; pending integer;
BEGIN
 IF p_hash IS NULL OR p_hash !~ '^[0-9a-f]{64}$' OR p_action IS NULL OR p_action NOT IN ('load','listClub','issue','revokeAll','redeem','memberships') THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023'; END IF;
 PERFORM pg_advisory_xact_lock(827341,20261207);
 SELECT m.id,((m.age IS NULL OR m.age>=18) AND m.age_group IN ('18+','22+','60+')) INTO who,age_ok FROM public.tf_participants m WHERE m.recovery_hash=p_hash FOR UPDATE OF m;
 IF NOT FOUND THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
 IF p_action IN ('redeem','memberships') THEN
  IF NOT tf_community.youth_club_member(who) AND (age_ok IS DISTINCT FROM true OR NOT tf_community.invited_profile_allowed(p_hash) OR NOT EXISTS(SELECT 1 FROM tf_community.club_join_pilot p WHERE p.participant_id=who AND p.active)) THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
  IF p_action='redeem' THEN
   IF p_invite_hash IS NULL OR p_invite_hash !~ '^[0-9a-f]{64}$' THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023'; END IF;
   SELECT * INTO inv FROM tf_community.club_invites i WHERE i.token_hash=p_invite_hash FOR UPDATE;
   IF NOT FOUND OR inv.revoked_at IS NOT NULL OR (inv.redeemed_by IS NOT NULL AND inv.redeemed_by<>who)
    OR (inv.redeemed_by IS NULL AND inv.expires_at<=clock_timestamp())
    OR inv.issued_by=who
    OR NOT EXISTS(SELECT 1 FROM tf_community.clubs c JOIN tf_community.owner_club_pilot p ON p.club_id=c.id AND p.participant_id=c.founder_id AND p.active JOIN tf_community.club_members m ON m.club_id=c.id AND m.participant_id=c.founder_id AND m.state='accepted' WHERE c.id=inv.club_id AND c.state='active' AND c.founder_id=inv.issued_by)
   THEN RAISE EXCEPTION 'invite_unavailable' USING ERRCODE='P0002'; END IF;
   IF inv.redeemed_by IS NULL THEN
    IF EXISTS(SELECT 1 FROM tf_community.club_members cm JOIN tf_community.clubs c ON c.id=cm.club_id WHERE cm.participant_id=who AND cm.state='accepted' AND c.state='active') THEN RAISE EXCEPTION 'already_member' USING ERRCODE='23505'; END IF;
    IF EXISTS(SELECT 1 FROM tf_community.club_members m WHERE m.club_id=inv.club_id AND m.participant_id=who) THEN RAISE EXCEPTION 'already_member' USING ERRCODE='23505'; END IF;
    IF (SELECT count(*) FROM tf_community.club_members m WHERE m.club_id=inv.club_id AND m.state IN ('accepted','invited'))>=50 THEN RAISE EXCEPTION 'capacity' USING ERRCODE='23514'; END IF;
    INSERT INTO tf_community.club_members(club_id,participant_id,state,accepted_at) VALUES(inv.club_id,who,'accepted',clock_timestamp());
    UPDATE tf_community.club_invites SET redeemed_by=who,redeemed_at=clock_timestamp() WHERE token_hash=p_invite_hash;
   END IF;
  END IF;
  SELECT coalesce(jsonb_agg(to_jsonb(x) ORDER BY x.name),'[]'::jsonb) INTO info FROM (
   SELECT c.name,c.city,c.country,c.emblem,c.theme FROM tf_community.club_members m JOIN tf_community.clubs c ON c.id=m.club_id
   WHERE m.participant_id=who AND m.state='accepted' AND c.state='active' LIMIT 50
  ) x;
  RETURN jsonb_build_object('memberships',info);
 END IF;
 SELECT c.id INTO club FROM tf_community.owner_club_pilot p JOIN tf_community.clubs c ON c.id=p.club_id AND c.founder_id=p.participant_id
 JOIN tf_community.club_members m ON m.club_id=c.id AND m.participant_id=who AND m.state='accepted'
 JOIN public.tf_participants u ON u.id=who
 WHERE p.participant_id=who AND p.active AND c.state='active' AND (u.age IS NULL OR u.age>=18) AND ((u.age_group IS NULL OR u.age_group IN ('18+','22+','60+')) OR tf_community.youth_club_member(who));
 IF NOT FOUND THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
 IF p_action='listClub' THEN
  IF p_listed IS NULL THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023'; END IF;
  INSERT INTO tf_community.club_directory(club_id,listed) VALUES(club,p_listed) ON CONFLICT(club_id) DO UPDATE SET listed=excluded.listed;
 ELSIF p_action='issue' THEN
  IF p_invite_hash IS NULL OR p_invite_hash !~ '^[0-9a-f]{64}$' THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023'; END IF;
  IF (SELECT count(*) FROM tf_community.club_invites i WHERE i.club_id=club AND i.issued_at>clock_timestamp()-interval '24 hours')>=10 OR
     (SELECT count(*) FROM tf_community.club_invites i WHERE i.club_id=club AND i.revoked_at IS NULL AND i.redeemed_at IS NULL AND i.expires_at>clock_timestamp())>=10 THEN RAISE EXCEPTION 'capacity' USING ERRCODE='23514'; END IF;
  INSERT INTO tf_community.club_invites(token_hash,club_id,issued_by,expires_at) VALUES(p_invite_hash,club,who,clock_timestamp()+interval '7 days');
 ELSIF p_action='revokeAll' THEN
  UPDATE tf_community.club_invites SET revoked_at=clock_timestamp() WHERE club_id=club AND revoked_at IS NULL AND redeemed_at IS NULL;
 END IF;
 SELECT count(*)::int INTO pending FROM tf_community.club_invites i WHERE i.club_id=club AND i.revoked_at IS NULL AND i.redeemed_at IS NULL AND i.expires_at>clock_timestamp();
 RETURN jsonb_build_object('listed',coalesce((SELECT d.listed FROM tf_community.club_directory d WHERE d.club_id=club),false),'pending',pending);
END $$;
CREATE OR REPLACE FUNCTION tf_community.club_membership(p_hash text,p_action text,p_club uuid,p_member integer) RETURNS jsonb
 LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE who integer; is_owner boolean; is_invited boolean; actor_age smallint; actor_group text; target integer; info jsonb; team_ids uuid[];
BEGIN
 IF p_hash IS NULL OR p_hash !~ '^[0-9a-f]{64}$' OR p_action IS NULL OR p_action NOT IN ('load','leave','remove')
 OR (p_action='load' AND (p_club IS NOT NULL OR p_member IS NOT NULL))
 OR (p_action='leave' AND (p_club IS NULL OR p_member IS NOT NULL))
 OR (p_action='remove' AND (p_club IS NULL OR p_member IS NULL OR p_member<=0))
 THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023'; END IF;
 PERFORM pg_advisory_xact_lock(827341,20261207);
 SELECT u.id,u.age,u.age_group INTO who,actor_age,actor_group FROM public.tf_participants u WHERE u.recovery_hash=p_hash FOR UPDATE;
 IF NOT FOUND OR (actor_age IS NOT NULL AND actor_age<18) THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
 SELECT EXISTS(SELECT 1 FROM tf_community.owner_club_pilot o WHERE o.participant_id=who AND o.active) AND ((actor_group IS NULL OR actor_group IN ('18+','22+','60+')) OR tf_community.youth_club_member(who)),
 EXISTS(SELECT 1 FROM tf_community.invited_profiles i JOIN tf_community.club_join_pilot j USING(participant_id) WHERE i.participant_id=who AND i.active AND j.active) AND coalesce(actor_group IN ('18+','22+','60+'),false) OR tf_community.youth_club_member(who)
 INTO is_owner,is_invited;
 IF NOT (is_owner OR is_invited) THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
 IF p_action<>'load' THEN
  IF NOT EXISTS(SELECT 1 FROM tf_community.clubs c JOIN tf_community.owner_club_pilot o ON o.club_id=c.id AND o.participant_id=c.founder_id AND o.active
    JOIN tf_community.club_members f ON f.club_id=c.id AND f.participant_id=c.founder_id AND f.state='accepted'
    JOIN tf_community.club_members m ON m.club_id=c.id AND m.participant_id=who AND m.state='accepted'
    WHERE c.id=p_club AND c.state='active' AND ((is_owner AND c.founder_id=who) OR (is_invited AND c.founder_id<>who))) THEN
    RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
  IF p_action='remove' THEN
   IF NOT is_owner OR p_member=who OR NOT EXISTS(SELECT 1 FROM tf_community.clubs c WHERE c.id=p_club AND c.founder_id=who) THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
   target:=p_member;
  ELSE
   IF NOT is_invited OR EXISTS(SELECT 1 FROM tf_community.clubs c WHERE c.id=p_club AND c.founder_id=who) THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
   target:=who;
  END IF;
  UPDATE tf_community.club_members SET state='former',charts_public=false,stats_consent_join=NULL
   WHERE club_id=p_club AND participant_id=target AND state='accepted';
  IF NOT FOUND THEN RAISE EXCEPTION 'not_available' USING ERRCODE='P0002'; END IF;
  SELECT coalesce(array_agg(t.id),ARRAY[]::uuid[]) INTO team_ids FROM tf_community.teams t JOIN tf_community.members m ON m.team_id=t.id
   WHERE t.club_id=p_club AND t.state<>'archived' AND m.participant_id=target AND m.state='accepted';
  UPDATE tf_community.teams SET state='archived',archived_at=clock_timestamp(),charts_public=false WHERE id=ANY(team_ids);
  UPDATE tf_community.members SET state='former',category=NULL WHERE team_id=ANY(team_ids) AND state IN ('accepted','invited');
  UPDATE tf_community.members m SET state='former',category=NULL FROM tf_community.teams t
   WHERE m.team_id=t.id AND t.club_id=p_club AND m.participant_id=target AND m.state IN ('accepted','invited');
  UPDATE tf_community.club_life_preferences SET share_since=NULL,birthday_md=NULL WHERE club_id=p_club AND participant_id=target;
  UPDATE tf_community.club_honors SET revoked_at=clock_timestamp() WHERE club_id=p_club AND participant_id=target AND revoked_at IS NULL;
  DELETE FROM tf_community.club_calendar_rsvp WHERE club_id=p_club AND participant_id=target;
  -- Preserve personal account, QR receipts, and prior club posts. No re-admission here.
 END IF;
 SELECT coalesce(jsonb_agg(to_jsonb(x) ORDER BY x.name,x.id),'[]'::jsonb) INTO info FROM (
  SELECT c.id,c.name,c.city,c.country,c.emblem,c.theme,(c.founder_id=who) AS owner,
   (SELECT coalesce(jsonb_agg(jsonb_build_object('self',r.participant_id=who,'founder',r.participant_id=c.founder_id,
    'handle',coalesce(f.handle,lower(replace(u.name,' ','-'))),'avatar',coalesce(f.avatar,'silhouette')) ||
    CASE WHEN c.founder_id=who AND r.participant_id<>who THEN jsonb_build_object('memberId',r.participant_id) ELSE '{}'::jsonb END
    ORDER BY (r.participant_id=c.founder_id) DESC,r.created_at,r.participant_id),'[]'::jsonb)
    FROM tf_community.club_members r JOIN public.tf_participants u ON u.id=r.participant_id
    LEFT JOIN public.tf_profile_preferences f ON f.participant_id=u.id WHERE r.club_id=c.id AND r.state='accepted') AS members
  FROM tf_community.clubs c JOIN tf_community.owner_club_pilot o ON o.club_id=c.id AND o.participant_id=c.founder_id AND o.active
  JOIN tf_community.club_members founder ON founder.club_id=c.id AND founder.participant_id=c.founder_id AND founder.state='accepted'
  JOIN tf_community.club_members own ON own.club_id=c.id AND own.participant_id=who AND own.state='accepted'
  WHERE c.state='active' AND ((is_owner AND c.founder_id=who) OR (is_invited AND c.founder_id<>who))
  ORDER BY c.name,c.id LIMIT 50
 ) x;
 RETURN jsonb_build_object('clubs',info);
END $$;
CREATE OR REPLACE FUNCTION tf_community.multi_clubhome(p_hash text,p_action text,p jsonb,p_owner_allowed boolean) RETURNS jsonb
 LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE who integer; cid uuid; founder boolean; target integer; target_gender text; c tf_community.clubs%ROWTYPE; t tf_community.teams%ROWTYPE; e tf_community.club_calendar%ROWTYPE;
 grp text; gender text; self_handle text; self_avatar text; tid uuid; chosen_category text; share boolean; bd text; d date; today date:=CURRENT_DATE; items jsonb; info jsonb;
BEGIN
 IF p_hash IS NULL OR p_hash !~ '^[0-9a-f]{64}$' OR p_action IS NULL OR p_action NOT IN ('load','createTeam','inviteTeam','respondTeam','archiveTeam','leaveTeam','lifeLoad','post','calendarAdd','calendarCancel','rsvp','prefs','honor','honorRevoke','report','hidePost') OR p IS NULL OR jsonb_typeof(p)<>'object' THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023'; END IF;
 PERFORM pg_advisory_xact_lock(827341,20261207);
 SELECT u.id,u.gender,cl.id,u.age_group,(cl.founder_id=u.id) INTO who,gender,cid,grp,founder
 FROM public.tf_participants u
 JOIN tf_community.club_members cm ON cm.participant_id=u.id AND cm.state='accepted'
 JOIN tf_community.clubs cl ON cl.id=cm.club_id AND cl.state='active'
 JOIN tf_community.owner_club_pilot pilot ON pilot.club_id=cl.id AND pilot.participant_id=cl.founder_id AND pilot.active
 JOIN tf_community.club_members fm ON fm.club_id=cl.id AND fm.participant_id=cl.founder_id AND fm.state='accepted'
 WHERE u.recovery_hash=p_hash AND (u.age IS NULL OR u.age>=18)
 AND ((cl.founder_id=u.id AND p_owner_allowed IS TRUE AND ((u.age_group IS NULL OR u.age_group IN ('18+','22+','60+')) OR tf_community.youth_club_member(u.id)))
 OR (cl.founder_id<>u.id AND u.age_group IN ('18+','22+','60+') AND EXISTS(SELECT 1 FROM tf_community.invited_profiles i JOIN tf_community.club_join_pilot j USING(participant_id) WHERE i.participant_id=u.id AND i.active AND j.active)) OR (cl.founder_id<>u.id AND tf_community.youth_club_member(u.id)))
 AND (CASE WHEN p ? 'clubId' THEN cl.id=(p->>'clubId')::uuid ELSE cl.founder_id=u.id END)
 FOR UPDATE OF u,pilot,cl;
 IF NOT FOUND THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
 IF (grp='15+' OR EXISTS(SELECT 1 FROM tf_community.youth_qr_profiles y JOIN tf_community.clubs k ON k.founder_id=y.participant_id WHERE k.id=cid)) AND p_action NOT IN ('load','createTeam','inviteTeam','respondTeam','archiveTeam','leaveTeam') THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
 IF NOT founder AND (p_action IN ('createTeam','inviteTeam','archiveTeam','calendarAdd','calendarCancel','honor','honorRevoke','hidePost') OR (p_action='post' AND p->>'kind'='announcement')) THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
 SELECT * INTO c FROM tf_community.clubs WHERE id=cid;
 SELECT f.handle,f.avatar INTO self_handle,self_avatar FROM public.tf_profile_preferences f WHERE f.participant_id=who;
 IF p_action='createTeam' THEN
  IF p->>'format' IS NULL OR p->>'format' NOT IN ('x1+1','x2','x3','x5') OR p->>'name' IS NULL OR char_length(p->>'name') NOT BETWEEN 2 AND 40 THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023'; END IF;
  IF (SELECT count(*) FROM tf_community.teams WHERE club_id=cid AND state<>'archived')>=20 THEN RAISE EXCEPTION 'capacity' USING ERRCODE='23514'; END IF;
  INSERT INTO tf_community.teams(club_id,name,size,format,emblem,theme) VALUES(cid,p->>'name',CASE p->>'format' WHEN 'x3' THEN 3 WHEN 'x5' THEN 5 ELSE 2 END,p->>'format',p->>'emblem',p->>'theme');
 ELSIF p_action IN ('inviteTeam','respondTeam','archiveTeam','leaveTeam') THEN
  SELECT * INTO t FROM tf_community.teams WHERE id=(p->>'teamId')::uuid AND club_id=cid AND state<>'archived';
  IF NOT FOUND THEN RAISE EXCEPTION 'not_available' USING ERRCODE='P0002'; END IF;
  IF p_action='inviteTeam' THEN
   IF t.state<>'draft' THEN RAISE EXCEPTION 'not_available' USING ERRCODE='P0002'; END IF;
   IF p->'self'='true'::jsonb THEN target:=who;target_gender:=gender;
   ELSE
    SELECT u.id,u.gender INTO target,target_gender FROM tf_community.club_members cm JOIN public.tf_participants u ON u.id=cm.participant_id JOIN public.tf_profile_preferences fp ON fp.participant_id=u.id
    WHERE cm.club_id=cid AND cm.state='accepted' AND fp.handle=lower(ltrim(coalesce(p->>'handle',''),'@')) AND ((u.age IS NULL OR u.age>=18) AND u.age_group IN ('18+','22+','60+') AND EXISTS(SELECT 1 FROM tf_community.invited_profiles i JOIN tf_community.club_join_pilot j USING(participant_id) WHERE i.participant_id=u.id AND i.active AND j.active) OR tf_community.youth_club_member(u.id));
    IF NOT FOUND THEN RAISE EXCEPTION 'not_available' USING ERRCODE='P0002'; END IF;
   END IF;
   IF t.format='x1+1' AND (target_gender IS NULL OR target_gender NOT IN ('male','female')) THEN RAISE EXCEPTION 'mixed_category_required' USING ERRCODE='22023'; END IF;
   IF EXISTS(SELECT 1 FROM tf_community.members m WHERE m.team_id=t.id AND m.participant_id=target AND m.state IN ('invited','accepted')) THEN RAISE EXCEPTION 'already_member' USING ERRCODE='23505'; END IF;
   IF (SELECT count(*) FROM tf_community.members WHERE team_id=t.id AND state IN ('accepted','invited'))>=t.size THEN RAISE EXCEPTION 'capacity' USING ERRCODE='23514'; END IF;
   IF EXISTS(SELECT 1 FROM tf_community.members m WHERE m.participant_id=target AND m.format=t.format AND m.state='accepted') THEN RAISE EXCEPTION 'already_member' USING ERRCODE='23505'; END IF;
   INSERT INTO tf_community.members(team_id,size,format,participant_id,state) VALUES(t.id,t.size,t.format,target,'invited')
   ON CONFLICT(team_id,participant_id) DO UPDATE SET state='invited',category=NULL WHERE tf_community.members.state IN ('declined','former');
  ELSIF p_action='respondTeam' THEN
   IF p->'accept' IS NULL OR jsonb_typeof(p->'accept')<>'boolean' OR t.state<>'draft' THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023'; END IF;
   chosen_category:=CASE WHEN p->'accept'='true'::jsonb AND t.format='x1+1' THEN gender ELSE NULL END;
   IF t.format='x1+1' AND p->'accept'='true'::jsonb AND (chosen_category IS NULL OR chosen_category NOT IN ('male','female')) THEN RAISE EXCEPTION 'mixed_category_required' USING ERRCODE='22023'; END IF;
   IF p->'accept'='true'::jsonb AND (SELECT count(*) FROM tf_community.members WHERE team_id=t.id AND state='accepted')>=t.size THEN RAISE EXCEPTION 'capacity' USING ERRCODE='23514'; END IF;
   IF chosen_category IS NOT NULL AND EXISTS(SELECT 1 FROM tf_community.members WHERE team_id=t.id AND state='accepted' AND category=chosen_category) THEN RAISE EXCEPTION 'mixed_category_conflict' USING ERRCODE='22023'; END IF;
   UPDATE tf_community.members m SET state=CASE WHEN p->'accept'='true'::jsonb THEN 'accepted' ELSE 'declined' END,category=chosen_category WHERE m.team_id=t.id AND m.participant_id=who AND m.state='invited';
   IF NOT FOUND THEN RAISE EXCEPTION 'not_available' USING ERRCODE='P0002'; END IF;
   IF (SELECT count(*) FROM tf_community.members WHERE team_id=t.id AND state='accepted')=t.size THEN UPDATE tf_community.teams SET state='active' WHERE id=t.id; END IF;
  ELSE
   IF p_action='leaveTeam' AND NOT EXISTS(SELECT 1 FROM tf_community.members m WHERE m.team_id=t.id AND m.participant_id=who AND m.state='accepted') THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
   UPDATE tf_community.teams SET state='archived',archived_at=clock_timestamp(),charts_public=false WHERE id=t.id;
   UPDATE tf_community.members SET state='former',category=NULL WHERE team_id=t.id AND state IN ('accepted','invited');
  END IF;
 ELSIF p_action='post' THEN
  IF p->>'kind' IS NULL OR p->>'kind' NOT IN ('chat','announcement') OR p->>'text' IS NULL OR char_length(p->>'text') NOT BETWEEN 1 AND 1000 THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023'; END IF;
  IF (SELECT count(*) FROM tf_community.clubhouse_posts WHERE club_id=cid AND sender=who AND created_at>clock_timestamp()-interval '1 minute')>=12 OR (SELECT count(*) FROM tf_community.clubhouse_posts WHERE club_id=cid)>=1000 THEN RAISE EXCEPTION 'capacity' USING ERRCODE='23514'; END IF;
  INSERT INTO tf_community.clubhouse_posts(club_id,sender,kind,body) VALUES(cid,who,p->>'kind',p->>'text');
 ELSIF p_action='report' THEN
  IF p->>'reason' IS NULL OR p->>'reason' NOT IN ('abuse','spam','unsafe','other') OR NOT EXISTS(SELECT 1 FROM tf_community.clubhouse_posts m WHERE m.id=(p->>'postId')::uuid AND m.club_id=cid AND m.sender<>who AND m.hidden_at IS NULL) THEN RAISE EXCEPTION 'not_available' USING ERRCODE='P0002'; END IF;
  INSERT INTO tf_community.clubhouse_reports(post_id,reporter,reason) VALUES((p->>'postId')::uuid,who,p->>'reason') ON CONFLICT(post_id,reporter) DO NOTHING;
 ELSIF p_action='hidePost' THEN
  UPDATE tf_community.clubhouse_posts SET hidden_at=clock_timestamp() WHERE id=(p->>'postId')::uuid AND club_id=cid AND hidden_at IS NULL;
  IF NOT FOUND THEN RAISE EXCEPTION 'not_available' USING ERRCODE='P0002'; END IF;
 ELSIF p_action='calendarAdd' THEN
  d:=(p->>'date')::date;
  IF d IS NULL OR d<today OR d>today+3650 OR p->>'title' IS NULL OR char_length(p->>'title') NOT BETWEEN 1 AND 100 OR p->>'kind' IS NULL OR p->>'kind' NOT IN ('celebration','training','meeting','match') OR p->'annual' IS DISTINCT FROM 'false'::jsonb THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023'; END IF;
  IF (SELECT count(*) FROM tf_community.club_calendar WHERE club_id=cid AND cancelled_at IS NULL AND event_date>=today)>=100 THEN RAISE EXCEPTION 'capacity' USING ERRCODE='23514'; END IF;
  INSERT INTO tf_community.club_calendar(club_id,title,kind,event_date,annual,created_by) VALUES(cid,p->>'title',p->>'kind',d,false,who);
 ELSIF p_action='calendarCancel' THEN
  UPDATE tf_community.club_calendar SET cancelled_at=clock_timestamp() WHERE club_id=cid AND id=(p->>'eventId')::uuid AND cancelled_at IS NULL;
 ELSIF p_action='rsvp' THEN
  SELECT * INTO e FROM tf_community.club_calendar WHERE club_id=cid AND id=(p->>'eventId')::uuid AND cancelled_at IS NULL AND NOT annual AND event_date>=today;
  IF NOT FOUND OR (p->>'occurrence')::date IS DISTINCT FROM e.event_date OR p->>'response' IS NULL OR p->>'response' NOT IN ('yes','no','maybe') THEN RAISE EXCEPTION 'not_available' USING ERRCODE='P0002'; END IF;
  INSERT INTO tf_community.club_calendar_rsvp(club_id,event_id,participant_id,occurrence,response) VALUES(cid,e.id,who,e.event_date,p->>'response') ON CONFLICT(event_id,participant_id,occurrence) DO UPDATE SET response=excluded.response;
 ELSIF p_action='prefs' THEN
  IF p->'share' IS NULL OR jsonb_typeof(p->'share')<>'boolean' THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023'; END IF;
  share:=(p->>'share')::boolean;bd:=NULLIF(p->>'birthday','');
  IF bd IS NOT NULL THEN PERFORM ('2000-'||bd)::date;END IF;
  INSERT INTO tf_community.club_life_preferences(club_id,participant_id,share_since,birthday_md) VALUES(cid,who,CASE WHEN share THEN now() END,CASE WHEN share THEN bd END)
   ON CONFLICT(club_id,participant_id) DO UPDATE SET share_since=CASE WHEN share THEN coalesce(tf_community.club_life_preferences.share_since,now()) END,birthday_md=excluded.birthday_md;
 ELSIF p_action='honor' THEN
  SELECT f.participant_id INTO target FROM public.tf_profile_preferences f JOIN tf_community.club_members m ON m.participant_id=f.participant_id AND m.club_id=cid AND m.state='accepted' JOIN tf_community.club_life_preferences lp ON lp.club_id=cid AND lp.participant_id=f.participant_id AND lp.share_since IS NOT NULL WHERE f.handle=lower(ltrim(coalesce(p->>'handle',''),'@'));
  IF NOT FOUND OR p->>'kind' IS NULL OR p->>'kind' NOT IN ('founder','contribution','progress','fair_play','team_spirit') THEN RAISE EXCEPTION 'not_available' USING ERRCODE='P0002'; END IF;
  INSERT INTO tf_community.club_honors(club_id,participant_id,kind,note,granted_by) VALUES(cid,target,p->>'kind',coalesce(p->>'note',''),who);
 ELSIF p_action='honorRevoke' THEN
  UPDATE tf_community.club_honors SET revoked_at=clock_timestamp() WHERE club_id=cid AND id=(p->>'honorId')::uuid AND revoked_at IS NULL;
 END IF;
 IF p_action IN ('load','createTeam','inviteTeam','respondTeam','archiveTeam','leaveTeam') THEN
  SELECT coalesce(jsonb_agg(to_jsonb(x) ORDER BY x.created_at),'[]'::jsonb) INTO items FROM (
   SELECT tm.id,tm.name,tm.format,tm.size,tm.emblem,tm.theme,tm.state,false AS charts,tm.created_at,
   (SELECT count(*) FROM tf_community.members mm WHERE mm.team_id=tm.id AND mm.state='accepted') AS ready,
   (SELECT mm.state FROM tf_community.members mm WHERE mm.team_id=tm.id AND mm.participant_id=who) AS membership,
   (SELECT coalesce(jsonb_agg(jsonb_build_object('handle',fp.handle,'self',mm.participant_id=who,'state',mm.state) ORDER BY mm.created_at,mm.participant_id),'[]'::jsonb) FROM tf_community.members mm JOIN tf_community.club_members cm ON cm.club_id=cid AND cm.participant_id=mm.participant_id AND cm.state='accepted' LEFT JOIN public.tf_profile_preferences fp ON fp.participant_id=mm.participant_id WHERE mm.team_id=tm.id AND mm.state IN ('accepted','invited')) AS members
   FROM tf_community.teams tm WHERE tm.club_id=cid AND tm.state<>'archived' ORDER BY tm.created_at LIMIT 20
  ) x;
  RETURN jsonb_build_object('canCreate',false,'ownerPilot',true,'clubs',jsonb_build_array(jsonb_build_object('id',cid,'name',c.name,'city',c.city,'country',c.country,'emblem',c.emblem,'theme',c.theme,'owner',founder,'sportsOnly',(grp='15+' OR EXISTS(SELECT 1 FROM tf_community.youth_qr_profiles y WHERE y.participant_id=c.founder_id)),'membership','accepted','charts',false,
   'image',(SELECT replace(encode(a.jpeg,'base64'),chr(10),'') FROM tf_community.club_avatars a WHERE a.club_id=cid),
   'members',(SELECT coalesce(jsonb_agg(jsonb_build_object('self',m.participant_id=who,'handle',f.handle,'avatar',coalesce(f.avatar,'silhouette'),'state','accepted') || CASE WHEN founder AND m.participant_id<>who THEN jsonb_build_object('memberId',m.participant_id) ELSE '{}'::jsonb END ORDER BY (m.participant_id=c.founder_id) DESC,m.created_at,m.participant_id),'[]'::jsonb) FROM tf_community.club_members m LEFT JOIN public.tf_profile_preferences f ON f.participant_id=m.participant_id WHERE m.club_id=cid AND m.state='accepted'),'teams',items)));
 END IF;
 SELECT jsonb_build_object('share',lp.share_since IS NOT NULL,'birthday',coalesce(lp.birthday_md,'')) INTO info FROM tf_community.club_life_preferences lp WHERE lp.club_id=cid AND lp.participant_id=who;
 RETURN jsonb_build_object('owner',founder,'moderation',true,'rights',jsonb_build_object('chat',true,'events',true,'pm',false),
 'posts',(SELECT coalesce(jsonb_agg(to_jsonb(x) ORDER BY x."createdAt"),'[]'::jsonb) FROM (SELECT m.id,m.kind,m.body AS text,m.created_at AS "createdAt",(m.sender=who) AS self,CASE WHEN cm.state='accepted' THEN f.avatar ELSE NULL END AS avatar,CASE WHEN cm.state='accepted' THEN f.handle ELSE NULL END AS handle,CASE WHEN founder THEN (SELECT count(*) FROM tf_community.clubhouse_reports r WHERE r.post_id=m.id) ELSE 0 END AS reports FROM tf_community.clubhouse_posts m LEFT JOIN tf_community.club_members cm ON cm.club_id=cid AND cm.participant_id=m.sender LEFT JOIN public.tf_profile_preferences f ON f.participant_id=m.sender WHERE m.club_id=cid AND m.hidden_at IS NULL ORDER BY m.created_at DESC LIMIT 50)x),
 'events',(SELECT coalesce(jsonb_agg(to_jsonb(x) ORDER BY x.occurrence),'[]'::jsonb) FROM (SELECT ev.id,ev.title,ev.kind,to_char(ev.event_date,'YYYY-MM-DD') AS occurrence,(SELECT r.response FROM tf_community.club_calendar_rsvp r WHERE r.event_id=ev.id AND r.participant_id=who AND r.occurrence=ev.event_date) AS response FROM tf_community.club_calendar ev WHERE ev.club_id=cid AND ev.cancelled_at IS NULL AND NOT ev.annual AND ev.event_date>=today ORDER BY ev.event_date LIMIT 100)x),
 'honors',(SELECT coalesce(jsonb_agg(to_jsonb(x)),'[]'::jsonb) FROM (SELECT h.id,h.kind,h.note,f.handle FROM tf_community.club_honors h JOIN tf_community.club_life_preferences lp USING(club_id,participant_id) JOIN tf_community.club_members cm USING(club_id,participant_id) JOIN public.tf_profile_preferences f USING(participant_id) WHERE h.club_id=cid AND cm.state='accepted' AND h.revoked_at IS NULL AND lp.share_since IS NOT NULL LIMIT 50)x),
 'birthdayPrefs',(SELECT coalesce(jsonb_agg(jsonb_build_object('handle',f.handle,'birthday',lp.birthday_md)),'[]'::jsonb) FROM tf_community.club_life_preferences lp JOIN tf_community.club_members cm USING(club_id,participant_id) JOIN public.tf_profile_preferences f USING(participant_id) WHERE lp.club_id=cid AND cm.state='accepted' AND lp.share_since IS NOT NULL AND lp.birthday_md IS NOT NULL),'perfect',(SELECT coalesce(jsonb_agg(to_jsonb(x)),'[]'::jsonb) FROM (SELECT a.h,a.c,f.handle FROM public.tf_attempt_owners a JOIN tf_community.club_life_preferences lp ON lp.participant_id=a.participant_id AND lp.club_id=cid JOIN tf_community.club_members cm ON cm.club_id=cid AND cm.participant_id=a.participant_id JOIN public.tf_profile_preferences f ON f.participant_id=a.participant_id WHERE cm.state='accepted' AND a.school_id IS NULL AND a.score=25 AND lp.share_since IS NOT NULL AND a.claimed_at>=lp.share_since AND to_timestamp(a.ended_utc)>=lp.share_since ORDER BY a.claimed_at DESC LIMIT 20)x),'prefs',coalesce(info,'{"share":false,"birthday":""}'::jsonb));
END $$;
CREATE OR REPLACE FUNCTION tf_community.club_address(p_hash text,p_slug text) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE cid uuid; previous text; holder uuid; recent integer; skeleton text;
BEGIN
 IF p_hash IS NULL OR p_hash !~ '^[0-9a-f]{64}$' OR (p_slug IS NOT NULL AND p_slug !~ '^[a-z0-9][a-z0-9_-]{1,23}$') THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023'; END IF;
 PERFORM pg_advisory_xact_lock(827341,20261207);
 SELECT c.id,c.slug INTO cid,previous FROM public.tf_participants u
 JOIN tf_community.owner_club_pilot p ON p.participant_id=u.id AND p.active
 JOIN tf_community.clubs c ON c.id=p.club_id AND c.founder_id=u.id AND c.state='active'
 JOIN tf_community.club_members m ON m.club_id=c.id AND m.participant_id=u.id AND m.state='accepted'
 WHERE u.recovery_hash=p_hash AND (u.age IS NULL OR u.age>=18) AND ((u.age_group IS NULL OR u.age_group IN ('18+','22+','60+')) OR tf_community.youth_club_member(u.id))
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
CREATE OR REPLACE FUNCTION tf_community.club_avatar(p_hash text,p_action text,p_image bytea) RETURNS jsonb
 LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE cid uuid; image text;
BEGIN
 IF p_hash IS NULL OR p_hash !~ '^[0-9a-f]{64}$' OR p_action IS NULL OR p_action NOT IN ('load','save','remove') THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023'; END IF;
 PERFORM pg_advisory_xact_lock(827341,20261207);
 SELECT c.id INTO cid FROM public.tf_participants u
 JOIN tf_community.owner_club_pilot p ON p.participant_id=u.id AND p.active
 JOIN tf_community.clubs c ON c.id=p.club_id AND c.founder_id=u.id AND c.state='active'
 JOIN tf_community.club_members m ON m.club_id=c.id AND m.participant_id=u.id AND m.state='accepted'
 WHERE u.recovery_hash=p_hash AND (u.age IS NULL OR u.age>=18) AND ((u.age_group IS NULL OR u.age_group IN ('18+','22+','60+')) OR tf_community.youth_club_member(u.id))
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
CREATE OR REPLACE FUNCTION tf_community.withdraw_youth_qr(p_hash text) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE who integer;
BEGIN
 PERFORM pg_advisory_xact_lock(827341,20261207);
 SELECT id INTO who FROM public.tf_participants WHERE recovery_hash=p_hash FOR UPDATE;
 IF NOT FOUND THEN RETURN false; END IF;
 UPDATE tf_community.youth_qr_profiles SET active=false,withdrawn_at=clock_timestamp() WHERE participant_id=who AND active;
 IF NOT FOUND THEN RETURN false; END IF;
 UPDATE tf_community.clubs SET state='archived',charts_public=false,stats_public=false WHERE founder_id=who AND state='active';
 UPDATE tf_community.club_directory SET listed=false WHERE club_id IN (SELECT id FROM tf_community.clubs WHERE founder_id=who);
 UPDATE tf_community.owner_club_pilot SET active=false WHERE participant_id=who;
 UPDATE tf_community.club_invites SET revoked_at=clock_timestamp() WHERE revoked_at IS NULL AND redeemed_at IS NULL AND (issued_by=who OR club_id IN (SELECT id FROM tf_community.clubs WHERE founder_id=who));
 UPDATE tf_community.teams SET state='archived',archived_at=clock_timestamp(),charts_public=false WHERE state<>'archived' AND (club_id IN (SELECT id FROM tf_community.clubs WHERE founder_id=who) OR id IN (SELECT team_id FROM tf_community.members WHERE participant_id=who AND state='accepted'));
 UPDATE tf_community.members m SET state='former',category=NULL WHERE state IN ('accepted','invited') AND (participant_id=who OR team_id IN (SELECT id FROM tf_community.teams WHERE state='archived' AND (club_id IN (SELECT id FROM tf_community.clubs WHERE founder_id=who) OR id IN (SELECT team_id FROM tf_community.members WHERE participant_id=who))));
 UPDATE tf_community.club_members SET state='former',charts_public=false,stats_consent_join=NULL WHERE state IN ('accepted','invited') AND (participant_id=who OR club_id IN (SELECT id FROM tf_community.clubs WHERE founder_id=who));
 DELETE FROM tf_community.club_life_preferences WHERE participant_id=who;
 DELETE FROM tf_community.club_calendar_rsvp WHERE participant_id=who;
 UPDATE tf_community.club_honors SET revoked_at=clock_timestamp() WHERE participant_id=who AND revoked_at IS NULL;
 DELETE FROM tf_community.club_avatars WHERE club_id IN (SELECT id FROM tf_community.clubs WHERE founder_id=who);
 DELETE FROM tf_gallery.pilot_profiles WHERE participant_id=who;
 UPDATE public.tf_profile_preferences SET is_public=false,updated_at=now() WHERE participant_id=who;
 RETURN true;
END $$;
CREATE OR REPLACE FUNCTION tf_community.club_stats_settings(p_hash text,p_club uuid,p_member boolean,p_public boolean) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE who integer; out jsonb;
BEGIN
 IF p_hash IS NULL OR p_hash !~ '^[0-9a-f]{64}$' OR (p_club IS NULL AND (p_member IS NOT NULL OR p_public IS NOT NULL)) OR (p_club IS NOT NULL AND ((p_member IS NULL)=(p_public IS NULL))) THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023'; END IF;
 PERFORM pg_advisory_xact_lock(827341,20261207);
 SELECT u.id INTO who FROM public.tf_participants u WHERE u.recovery_hash=p_hash AND (tf_community.youth_club_member(u.id) OR ((u.age IS NULL OR u.age>=18) AND (u.age_group IS NULL OR u.age_group IN ('18+','22+','60+')) AND (EXISTS(SELECT 1 FROM tf_community.owner_club_pilot p WHERE p.participant_id=u.id AND p.active) OR tf_community.invited_profile_allowed(p_hash)) AND NOT EXISTS(SELECT 1 FROM tf_community.invited_profiles i WHERE i.participant_id=u.id AND NOT i.active))) FOR UPDATE OF u;
 IF NOT FOUND THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
 IF p_club IS NOT NULL THEN
  PERFORM 1 FROM tf_community.club_members m JOIN tf_community.clubs c ON c.id=m.club_id AND c.state='active' WHERE m.club_id=p_club AND m.participant_id=who AND m.state='accepted' FOR UPDATE OF m,c;
  IF NOT FOUND THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
  IF p_member IS NOT NULL THEN UPDATE tf_community.club_members SET stats_consent_join=CASE WHEN p_member THEN coalesce(accepted_at,created_at) ELSE NULL END WHERE club_id=p_club AND participant_id=who AND state='accepted';
  ELSE
   UPDATE tf_community.clubs c SET stats_public=p_public WHERE c.id=p_club AND c.founder_id=who AND EXISTS(SELECT 1 FROM tf_community.owner_club_pilot p WHERE p.club_id=c.id AND p.participant_id=who AND p.active);
   IF NOT FOUND THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
  END IF;
 END IF;
 SELECT coalesce(jsonb_agg(jsonb_build_object('id',c.id,'name',c.name,'memberConsent',coalesce(m.stats_consent_join=coalesce(m.accepted_at,m.created_at),false),'publicStats',c.stats_public,'owner',c.founder_id=who AND EXISTS(SELECT 1 FROM tf_community.owner_club_pilot p WHERE p.club_id=c.id AND p.participant_id=who AND p.active)) ORDER BY c.name,c.id),'[]'::jsonb) INTO out FROM tf_community.club_members m JOIN tf_community.clubs c ON c.id=m.club_id AND c.state='active' WHERE m.participant_id=who AND m.state='accepted';
 RETURN jsonb_build_object('clubs',out);
END $$;
CREATE OR REPLACE FUNCTION tf_community.club_directory_stats(p_slug text) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
WITH directory AS (
 SELECT j AS card,c.id,c.stats_public FROM jsonb_array_elements(tf_community.club_directory_public(p_slug)) j LEFT JOIN tf_community.clubs c ON c.slug=j->>'slug'
), eligible AS (
 SELECT d.id AS club_id,m.participant_id,coalesce(m.accepted_at,m.created_at) AS joined,m.stats_consent_join=coalesce(m.accepted_at,m.created_at) AS consent,u.owns_tfgun,u.gun_serial
 FROM directory d JOIN tf_community.club_members m ON m.club_id=d.id AND m.state='accepted' JOIN public.tf_participants u ON u.id=m.participant_id
 WHERE d.stats_public AND (tf_community.youth_club_member(u.id) OR ((u.age IS NULL OR u.age>=18) AND (u.age_group IS NULL OR u.age_group IN ('18+','22+','60+')) AND (EXISTS(SELECT 1 FROM tf_community.owner_club_pilot p WHERE p.participant_id=u.id AND p.active) OR EXISTS(SELECT 1 FROM tf_community.invited_profiles i WHERE i.participant_id=u.id AND i.active)) AND NOT EXISTS(SELECT 1 FROM tf_community.invited_profiles i WHERE i.participant_id=u.id AND NOT i.active)))
), receipts AS (
 SELECT e.club_id,e.participant_id,a.device,a.attempt,a.h,a.c,a.score,a.ended_utc
 FROM eligible e JOIN public.tf_attempt_owners a ON a.participant_id=e.participant_id
 WHERE e.consent AND a.school_id IS NULL AND a.claimed_at>=e.joined AND a.ended_utc>=extract(epoch FROM e.joined) AND a.score BETWEEN 0 AND 25 AND a.h BETWEEN 1 AND 3 AND a.c BETWEEN 1 AND 2
), counts AS (
 SELECT club_id,count(*)::int AS members,count(*) FILTER(WHERE consent)::int AS contributors,count(DISTINCT gun_serial) FILTER(WHERE consent AND owns_tfgun AND gun_serial IS NOT NULL AND gun_serial<>'')::int AS declared_devices FROM eligible GROUP BY club_id
), activity AS (
 SELECT club_id,count(*)::int AS qr_series,count(DISTINCT device)::int AS verified_devices FROM receipts GROUP BY club_id
), ranked AS (
 SELECT *,row_number() OVER(PARTITION BY club_id,participant_id,h,c ORDER BY ended_utc DESC,device,attempt DESC) AS n FROM receipts
), scores AS (
 SELECT club_id,participant_id,h,c,sum(score)::numeric/2 AS pct FROM ranked WHERE n<=8 GROUP BY club_id,participant_id,h,c HAVING count(*)=8
), divisions AS (
 SELECT club_id,h,c,count(*)::int AS qualified,CASE WHEN count(*)>=3 THEN jsonb_build_object('under50',count(*) FILTER(WHERE pct<50),'from50',count(*) FILTER(WHERE pct>=50 AND pct<75),'from75',count(*) FILTER(WHERE pct>=75 AND pct<90),'from90',count(*) FILTER(WHERE pct>=90),'topBand',CASE WHEN max(pct)>=90 THEN 90 WHEN max(pct)>=75 THEN 75 WHEN max(pct)>=50 THEN 50 ELSE 0 END,'medianBand',CASE WHEN percentile_cont(0.5) WITHIN GROUP(ORDER BY pct)>=90 THEN 90 WHEN percentile_cont(0.5) WITHIN GROUP(ORDER BY pct)>=75 THEN 75 WHEN percentile_cont(0.5) WITHIN GROUP(ORDER BY pct)>=50 THEN 50 ELSE 0 END) ELSE NULL END AS distribution
 FROM scores GROUP BY club_id,h,c
), per_club AS (
 SELECT club_id,jsonb_agg(jsonb_build_object('h',h,'c',c,'qualified',qualified,'distribution',distribution) ORDER BY h,c) AS divisions FROM divisions GROUP BY club_id
)
SELECT coalesce(jsonb_agg(d.card||CASE WHEN d.stats_public THEN jsonb_build_object('stats',jsonb_build_object('members',coalesce(n.members,0),'contributors',coalesce(n.contributors,0),'declaredDevices',coalesce(n.declared_devices,0),'verifiedDevices',coalesce(a.verified_devices,0),'qrSeries',coalesce(a.qr_series,0),'divisions',coalesce(p.divisions,'[]'::jsonb))) ELSE jsonb_build_object('stats',NULL) END ORDER BY d.card->>'country',d.card->>'city',d.card->>'name'),'[]'::jsonb)
FROM directory d LEFT JOIN counts n ON n.club_id=d.id LEFT JOIN activity a ON a.club_id=d.id LEFT JOIN per_club p ON p.club_id=d.id
$$;

COMMIT;
