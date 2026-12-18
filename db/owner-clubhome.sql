-- Real, private owner clubhouse, using the existing community schema and UI contract.
-- No open registration, cross-member communications or public ranking permissions.
BEGIN;
CREATE TABLE IF NOT EXISTS tf_community.teams (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), club_id uuid REFERENCES tf_community.clubs(id),
 name text NOT NULL CHECK(char_length(name) BETWEEN 2 AND 40),
 size smallint NOT NULL CHECK(size IN (2,3,5)), format text NOT NULL,
 state text NOT NULL DEFAULT 'draft' CHECK(state IN ('draft','active','archived')),
 created_at timestamptz NOT NULL DEFAULT now(), archived_at timestamptz,
 charts_public boolean NOT NULL DEFAULT false,
 emblem text NOT NULL DEFAULT 'bolt' CHECK(emblem IN ('clay','fox','owl','rocket','wave','bolt','crown','star')),
 theme text NOT NULL DEFAULT 'ocean' CHECK(theme IN ('violet','ocean','forest','sunset')),
 CHECK((format IN ('x1+1','x2') AND size=2) OR (format='x3' AND size=3) OR (format='x5' AND size=5)),
 UNIQUE(id,size),UNIQUE(id,size,format)
);
CREATE UNIQUE INDEX IF NOT EXISTS tf_community_club_team_name ON tf_community.teams(club_id,lower(name),format) WHERE state<>'archived' AND club_id IS NOT NULL;
CREATE TABLE IF NOT EXISTS tf_community.members (
 team_id uuid NOT NULL, size smallint NOT NULL,format text NOT NULL,
 participant_id integer NOT NULL REFERENCES public.tf_participants(id),
 state text NOT NULL CHECK(state IN ('invited','accepted','declined','former')),
 category text CHECK(category IN ('male','female')),
 created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(team_id,participant_id),
 FOREIGN KEY(team_id,size,format) REFERENCES tf_community.teams(id,size,format),
 CHECK((format='x1+1' AND state IN ('accepted','former')) OR category IS NULL)
);
CREATE UNIQUE INDEX IF NOT EXISTS tf_community_member_format ON tf_community.members(participant_id,format) WHERE state='accepted';
CREATE TABLE IF NOT EXISTS tf_community.club_life_preferences (
 club_id uuid NOT NULL, participant_id integer NOT NULL,
 share_since timestamptz,
 birthday_md text CHECK(birthday_md ~ '^(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$'),
 PRIMARY KEY(club_id,participant_id),
 FOREIGN KEY(club_id,participant_id) REFERENCES tf_community.club_members(club_id,participant_id)
);
CREATE TABLE IF NOT EXISTS tf_community.club_calendar (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 club_id uuid NOT NULL REFERENCES tf_community.clubs(id),
 title text NOT NULL CHECK(char_length(title) BETWEEN 1 AND 100),
 kind text NOT NULL CHECK(kind IN ('celebration','training','meeting','match')),
 event_date date NOT NULL,
 annual boolean NOT NULL DEFAULT false CHECK(NOT annual OR kind='celebration'),
 created_by integer NOT NULL REFERENCES public.tf_participants(id),
 created_at timestamptz NOT NULL DEFAULT now(),
 cancelled_at timestamptz,
 UNIQUE(club_id,id)
);
CREATE INDEX IF NOT EXISTS etc_calendar_club ON tf_community.club_calendar(club_id,event_date);
CREATE TABLE IF NOT EXISTS tf_community.club_calendar_rsvp (
 club_id uuid NOT NULL, event_id uuid NOT NULL, participant_id integer NOT NULL,
 occurrence date NOT NULL,
 response text NOT NULL CHECK(response IN ('yes','no','maybe')),
 PRIMARY KEY(event_id,participant_id,occurrence),
 FOREIGN KEY(club_id,event_id) REFERENCES tf_community.club_calendar(club_id,id),
 FOREIGN KEY(club_id,participant_id) REFERENCES tf_community.club_members(club_id,participant_id)
);
CREATE TABLE IF NOT EXISTS tf_community.club_honors (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 club_id uuid NOT NULL, participant_id integer NOT NULL,
 kind text NOT NULL CHECK(kind IN ('founder','contribution','progress','fair_play','team_spirit')),
 note text NOT NULL DEFAULT '' CHECK(char_length(note)<=160),
 granted_by integer NOT NULL REFERENCES public.tf_participants(id),
 granted_at timestamptz NOT NULL DEFAULT now(), revoked_at timestamptz,
 FOREIGN KEY(club_id,participant_id) REFERENCES tf_community.club_members(club_id,participant_id)
);
CREATE UNIQUE INDEX IF NOT EXISTS etc_honors_active ON tf_community.club_honors(club_id,participant_id,kind) WHERE revoked_at IS NULL;
CREATE TABLE IF NOT EXISTS tf_community.clubhouse_posts (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 club_id uuid NOT NULL REFERENCES tf_community.clubs(id),
 sender integer NOT NULL REFERENCES public.tf_participants(id),
 kind text NOT NULL CHECK(kind IN ('chat','announcement')),
 body text NOT NULL CHECK(char_length(body) BETWEEN 1 AND 1000),
 created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE INDEX IF NOT EXISTS clubhouse_posts_club ON tf_community.clubhouse_posts(club_id,created_at DESC,id);
CREATE INDEX IF NOT EXISTS clubhouse_posts_sender ON tf_community.clubhouse_posts(sender,created_at DESC);
CREATE TABLE IF NOT EXISTS tf_community.clubhouse_reports (
 post_id uuid NOT NULL REFERENCES tf_community.clubhouse_posts(id),
 reporter integer NOT NULL REFERENCES public.tf_participants(id),
 reason text NOT NULL CHECK(reason IN ('abuse','spam','unsafe','other')),
 created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(post_id,reporter)
);

REVOKE ALL ON tf_community.teams,tf_community.members,tf_community.club_life_preferences,tf_community.club_calendar,tf_community.club_calendar_rsvp,tf_community.club_honors,tf_community.clubhouse_posts,tf_community.clubhouse_reports FROM PUBLIC;
CREATE FUNCTION tf_community.owner_clubhome(p_hash text,p_action text,p jsonb) RETURNS jsonb
 LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE who integer; cid uuid; c tf_community.clubs%ROWTYPE; t tf_community.teams%ROWTYPE; e tf_community.club_calendar%ROWTYPE;
 grp text; gender text; self_handle text; self_avatar text; tid uuid; chosen_category text; share boolean; bd text; d date; today date:=CURRENT_DATE; items jsonb; info jsonb;
BEGIN
 IF p_hash IS NULL OR p_hash !~ '^[0-9a-f]{64}$' OR p_action IS NULL OR p_action NOT IN ('load','createTeam','inviteTeam','respondTeam','archiveTeam','leaveTeam','lifeLoad','post','calendarAdd','calendarCancel','rsvp','prefs','honor','honorRevoke') OR p IS NULL OR jsonb_typeof(p)<>'object' THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023'; END IF;
 PERFORM pg_advisory_xact_lock(827341,20261207);
 SELECT u.id,u.gender,pilot.club_id,u.age_group INTO who,gender,cid,grp FROM public.tf_participants u
 JOIN tf_community.owner_club_pilot pilot ON pilot.participant_id=u.id AND pilot.active
 JOIN tf_community.clubs cl ON cl.id=pilot.club_id AND cl.founder_id=u.id AND cl.state='active'
 JOIN tf_community.club_members cm ON cm.club_id=cl.id AND cm.participant_id=u.id AND cm.state='accepted'
 WHERE u.recovery_hash=p_hash AND (u.age IS NULL OR u.age>=18) AND (u.age_group IS NULL OR u.age_group IN ('18+','22+','60+'))
 FOR UPDATE OF u,pilot,cl;
 IF NOT FOUND THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
 -- This release serves the single-owner club only, until multi-account moderation and revocation are tested.
 IF EXISTS(SELECT 1 FROM tf_community.club_members cm WHERE cm.club_id=cid AND cm.participant_id<>who AND cm.state IN ('accepted','invited')) THEN RAISE EXCEPTION 'multi_member_closed' USING ERRCODE='42501'; END IF;
 IF p ? 'clubId' AND (p->>'clubId')::uuid IS DISTINCT FROM cid THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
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
   IF p->'self' IS DISTINCT FROM 'true'::jsonb OR t.state<>'draft' THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
   IF t.format='x1+1' AND (gender IS NULL OR gender NOT IN ('male','female')) THEN RAISE EXCEPTION 'mixed_category_required' USING ERRCODE='22023'; END IF;
   INSERT INTO tf_community.members(team_id,size,format,participant_id,state) VALUES(t.id,t.size,t.format,who,'invited') ON CONFLICT(team_id,participant_id) DO NOTHING;
  ELSIF p_action='respondTeam' THEN
   IF p->'accept' IS NULL OR jsonb_typeof(p->'accept')<>'boolean' OR t.state<>'draft' THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023'; END IF;
   chosen_category:=CASE WHEN p->'accept'='true'::jsonb AND t.format='x1+1' THEN gender ELSE NULL END;
   IF t.format='x1+1' AND p->'accept'='true'::jsonb AND (chosen_category IS NULL OR chosen_category NOT IN ('male','female')) THEN RAISE EXCEPTION 'mixed_category_required' USING ERRCODE='22023'; END IF;
   UPDATE tf_community.members m SET state=CASE WHEN p->'accept'='true'::jsonb THEN 'accepted' ELSE 'declined' END,category=chosen_category WHERE m.team_id=t.id AND m.participant_id=who AND m.state='invited';
   IF NOT FOUND THEN RAISE EXCEPTION 'not_available' USING ERRCODE='P0002'; END IF;
  ELSE
   IF p_action='leaveTeam' AND NOT EXISTS(SELECT 1 FROM tf_community.members m WHERE m.team_id=t.id AND m.participant_id=who AND m.state='accepted') THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
   UPDATE tf_community.teams SET state='archived',archived_at=clock_timestamp(),charts_public=false WHERE id=t.id;
   UPDATE tf_community.members SET state='former',category=NULL WHERE team_id=t.id AND state IN ('accepted','invited');
  END IF;
 ELSIF p_action='post' THEN
  IF p->>'kind' IS NULL OR p->>'kind' NOT IN ('chat','announcement') OR p->>'text' IS NULL OR char_length(p->>'text') NOT BETWEEN 1 AND 1000 THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023'; END IF;
  IF (SELECT count(*) FROM tf_community.clubhouse_posts WHERE club_id=cid AND sender=who AND created_at>clock_timestamp()-interval '1 minute')>=12 OR (SELECT count(*) FROM tf_community.clubhouse_posts WHERE club_id=cid)>=1000 THEN RAISE EXCEPTION 'capacity' USING ERRCODE='23514'; END IF;
  INSERT INTO tf_community.clubhouse_posts(club_id,sender,kind,body) VALUES(cid,who,p->>'kind',p->>'text');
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
  IF p->>'kind' IS NULL OR p->>'kind' NOT IN ('founder','contribution','progress','fair_play','team_spirit') OR self_handle IS NULL OR lower(ltrim(coalesce(p->>'handle',''),'@'))<>self_handle OR NOT EXISTS(SELECT 1 FROM tf_community.club_life_preferences lp WHERE lp.club_id=cid AND lp.participant_id=who AND lp.share_since IS NOT NULL) THEN RAISE EXCEPTION 'not_available' USING ERRCODE='P0002'; END IF;
  INSERT INTO tf_community.club_honors(club_id,participant_id,kind,note,granted_by) VALUES(cid,who,p->>'kind',coalesce(p->>'note',''),who);
 ELSIF p_action='honorRevoke' THEN
  UPDATE tf_community.club_honors SET revoked_at=clock_timestamp() WHERE club_id=cid AND participant_id=who AND id=(p->>'honorId')::uuid AND revoked_at IS NULL;
 END IF;
 IF p_action IN ('load','createTeam','inviteTeam','respondTeam','archiveTeam','leaveTeam') THEN
  SELECT coalesce(jsonb_agg(to_jsonb(x) ORDER BY x.created_at),'[]'::jsonb) INTO items FROM (
   SELECT tm.id,tm.name,tm.format,tm.size,tm.emblem,tm.theme,tm.state,false AS charts,tm.created_at,
   (SELECT count(*) FROM tf_community.members mm WHERE mm.team_id=tm.id AND mm.state='accepted') AS ready,
   (SELECT mm.state FROM tf_community.members mm WHERE mm.team_id=tm.id AND mm.participant_id=who) AS membership
   FROM tf_community.teams tm WHERE tm.club_id=cid AND tm.state<>'archived' ORDER BY tm.created_at LIMIT 20
  ) x;
  RETURN jsonb_build_object('canCreate',false,'ownerPilot',true,'clubs',jsonb_build_array(jsonb_build_object('id',cid,'name',c.name,'city',c.city,'country',c.country,'emblem',c.emblem,'theme',c.theme,'owner',true,'membership','accepted','charts',false,
   'image',(SELECT replace(encode(a.jpeg,'base64'),chr(10),'') FROM tf_community.club_avatars a WHERE a.club_id=cid),
   'members',jsonb_build_array(jsonb_build_object('self',true,'handle',self_handle,'avatar',self_avatar,'state','accepted')),'teams',items)));
 END IF;
 SELECT jsonb_build_object('share',lp.share_since IS NOT NULL,'birthday',coalesce(lp.birthday_md,'')) INTO info FROM tf_community.club_life_preferences lp WHERE lp.club_id=cid AND lp.participant_id=who;
 RETURN jsonb_build_object('owner',true,'rights',jsonb_build_object('chat',true,'events',true,'pm',false),
 'posts',(SELECT coalesce(jsonb_agg(to_jsonb(x) ORDER BY x."createdAt"),'[]'::jsonb) FROM (SELECT m.id,m.kind,m.body AS text,m.created_at AS "createdAt",true AS self,self_avatar AS avatar FROM tf_community.clubhouse_posts m WHERE m.club_id=cid AND m.sender=who ORDER BY m.created_at DESC LIMIT 50)x),
 'events',(SELECT coalesce(jsonb_agg(to_jsonb(x) ORDER BY x.occurrence),'[]'::jsonb) FROM (SELECT ev.id,ev.title,ev.kind,to_char(ev.event_date,'YYYY-MM-DD') AS occurrence,(SELECT r.response FROM tf_community.club_calendar_rsvp r WHERE r.event_id=ev.id AND r.participant_id=who AND r.occurrence=ev.event_date) AS response FROM tf_community.club_calendar ev WHERE ev.club_id=cid AND ev.cancelled_at IS NULL AND NOT ev.annual AND ev.event_date>=today ORDER BY ev.event_date LIMIT 100)x),
 'honors',(SELECT coalesce(jsonb_agg(to_jsonb(x)),'[]'::jsonb) FROM (SELECT h.id,h.kind,h.note,self_handle AS handle FROM tf_community.club_honors h JOIN tf_community.club_life_preferences lp USING(club_id,participant_id) WHERE h.club_id=cid AND h.participant_id=who AND h.revoked_at IS NULL AND lp.share_since IS NOT NULL LIMIT 50)x),
 'birthdays','[]'::jsonb,'selfHandle',self_handle,'perfect',(SELECT coalesce(jsonb_agg(to_jsonb(x)),'[]'::jsonb) FROM (SELECT a.h,a.c,self_handle AS handle FROM public.tf_attempt_owners a JOIN tf_community.club_life_preferences lp ON lp.participant_id=a.participant_id AND lp.club_id=cid WHERE a.participant_id=who AND a.school_id IS NULL AND a.score=25 AND lp.share_since IS NOT NULL AND a.claimed_at>=lp.share_since AND to_timestamp(a.ended_utc)>=lp.share_since ORDER BY a.claimed_at DESC LIMIT 20)x),'prefs',coalesce(info,'{"share":false,"birthday":""}'::jsonb));
END $$;
REVOKE ALL ON FUNCTION tf_community.owner_clubhome(text,text,jsonb) FROM PUBLIC;
COMMIT;
