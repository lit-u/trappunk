BEGIN;
ALTER TABLE tf_community.youth_club_switch ADD COLUMN pm_enabled boolean NOT NULL DEFAULT false;
CREATE TABLE tf_community.youth_pm_pairs(
 club_id uuid NOT NULL REFERENCES tf_community.clubs(id),low_id integer NOT NULL REFERENCES public.tf_participants(id),high_id integer NOT NULL REFERENCES public.tf_participants(id),requested_by integer NOT NULL,accepted boolean NOT NULL DEFAULT false,created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(club_id,low_id,high_id),CHECK(low_id<high_id),CHECK(requested_by IN (low_id,high_id)));
CREATE TABLE tf_community.youth_pm_blocks(actor integer REFERENCES public.tf_participants(id),peer integer REFERENCES public.tf_participants(id),PRIMARY KEY(actor,peer),CHECK(actor<>peer));
CREATE TABLE tf_community.youth_pm_messages(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),club_id uuid NOT NULL,low_id integer NOT NULL,high_id integer NOT NULL,sender integer NOT NULL,body text NOT NULL CHECK(char_length(body) BETWEEN 1 AND 500),created_at timestamptz NOT NULL DEFAULT now(),CHECK(sender IN (low_id,high_id)),
 FOREIGN KEY(club_id,low_id,high_id) REFERENCES tf_community.youth_pm_pairs ON DELETE CASCADE);
CREATE TABLE tf_community.youth_pm_reports(
 message_id uuid PRIMARY KEY,club_id uuid NOT NULL REFERENCES tf_community.clubs(id),reporter integer NOT NULL REFERENCES public.tf_participants(id),sender integer NOT NULL REFERENCES public.tf_participants(id),body text NOT NULL,created_at timestamptz NOT NULL DEFAULT now());
REVOKE ALL ON tf_community.youth_pm_pairs,tf_community.youth_pm_blocks,tf_community.youth_pm_messages,tf_community.youth_pm_reports FROM PUBLIC,tf_owner_pilot_app;
CREATE FUNCTION tf_community.youth_pm_leave_cleanup() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
BEGIN
 IF OLD.state='accepted' AND (TG_OP='DELETE' OR NEW.state IS DISTINCT FROM 'accepted') THEN
  DELETE FROM tf_community.youth_pm_pairs WHERE club_id=OLD.club_id AND (low_id=OLD.participant_id OR high_id=OLD.participant_id);
 END IF;
 RETURN NULL;
END $$;
REVOKE ALL ON FUNCTION tf_community.youth_pm_leave_cleanup() FROM PUBLIC,tf_owner_pilot_app;
CREATE TRIGGER youth_pm_membership_cleanup AFTER UPDATE OF state OR DELETE ON tf_community.club_members FOR EACH ROW EXECUTE FUNCTION tf_community.youth_pm_leave_cleanup();
CREATE FUNCTION tf_community.youth_pm(p_hash text,p_action text,p jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE who integer; other_id integer; cid uuid; lo integer; hi integer; pair tf_community.youth_pm_pairs%ROWTYPE; msg tf_community.youth_pm_messages%ROWTYPE; result jsonb;
BEGIN
 PERFORM pg_advisory_xact_lock(827341,20261207);
 IF NOT EXISTS(SELECT 1 FROM tf_community.youth_club_switch WHERE id AND enabled AND chat_mixed_enabled AND pm_enabled) THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
 IF p_action NOT IN ('pmLoad','pmRequest','pmAccept','pmDecline','pmSend','pmBlock','pmUnblock','pmReport') THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023'; END IF;
 cid:=(p->>'clubId')::uuid;
 SELECT u.id INTO who FROM public.tf_participants u JOIN tf_community.club_members m ON m.participant_id=u.id AND m.club_id=cid AND m.state='accepted' JOIN tf_community.clubs c ON c.id=cid AND c.state='active' WHERE u.recovery_hash=p_hash AND tf_community.youth_club_member(u.id);
 IF NOT FOUND THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
 -- Remove expired messages and stale conversations on each use. No background retention job is implied.
 DELETE FROM tf_community.youth_pm_messages WHERE created_at<clock_timestamp()-interval '30 days';
 DELETE FROM tf_community.youth_pm_reports WHERE created_at<clock_timestamp()-interval '30 days';
 DELETE FROM tf_community.youth_pm_pairs q WHERE q.club_id=cid AND (q.low_id=who OR q.high_id=who) AND (NOT EXISTS(SELECT 1 FROM tf_community.club_members m WHERE m.club_id=cid AND m.participant_id=q.low_id AND m.state='accepted') OR NOT EXISTS(SELECT 1 FROM tf_community.club_members m WHERE m.club_id=cid AND m.participant_id=q.high_id AND m.state='accepted') OR NOT tf_community.youth_club_member(q.low_id) OR NOT tf_community.youth_club_member(q.high_id) OR (NOT q.accepted AND q.created_at<clock_timestamp()-interval '7 days'));
 IF p_action<>'pmLoad' THEN
  SELECT u.id INTO other_id FROM public.tf_participants u JOIN public.tf_profile_preferences f ON f.participant_id=u.id JOIN tf_community.club_members m ON m.participant_id=u.id AND m.club_id=cid AND m.state='accepted' WHERE f.handle=p->>'handle' AND u.id<>who AND tf_community.youth_club_member(u.id);
  IF NOT FOUND THEN RAISE EXCEPTION 'not_available' USING ERRCODE='P0002'; END IF;
  lo:=least(who,other_id);hi:=greatest(who,other_id);
  SELECT * INTO pair FROM tf_community.youth_pm_pairs q WHERE q.club_id=cid AND q.low_id=lo AND q.high_id=hi;
  IF p_action='pmBlock' THEN
   INSERT INTO tf_community.youth_pm_blocks VALUES(who,other_id) ON CONFLICT DO NOTHING;
   DELETE FROM tf_community.youth_pm_pairs WHERE low_id=lo AND high_id=hi;
  ELSIF p_action='pmUnblock' THEN
   DELETE FROM tf_community.youth_pm_blocks WHERE actor=who AND peer=other_id;
  ELSE
   IF EXISTS(SELECT 1 FROM tf_community.youth_pm_blocks z WHERE (z.actor=who AND z.peer=other_id) OR (z.actor=other_id AND z.peer=who)) THEN RAISE EXCEPTION 'not_available' USING ERRCODE='P0002'; END IF;
   IF p_action='pmRequest' THEN
    IF (SELECT count(*) FROM tf_community.youth_pm_pairs q WHERE q.requested_by=who AND NOT q.accepted)>=10 THEN RAISE EXCEPTION 'capacity' USING ERRCODE='23514'; END IF;
    INSERT INTO tf_community.youth_pm_pairs(club_id,low_id,high_id,requested_by) VALUES(cid,lo,hi,who) ON CONFLICT DO NOTHING;
   ELSIF p_action='pmAccept' THEN
    UPDATE tf_community.youth_pm_pairs SET accepted=true WHERE club_id=cid AND low_id=lo AND high_id=hi AND requested_by=other_id AND NOT accepted;
    IF NOT FOUND THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
   ELSIF p_action='pmDecline' THEN
    DELETE FROM tf_community.youth_pm_pairs WHERE club_id=cid AND low_id=lo AND high_id=hi;
   ELSIF p_action='pmSend' THEN
    IF pair.accepted IS DISTINCT FROM true THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
    IF (SELECT count(*) FROM tf_community.youth_pm_messages z WHERE z.sender=who AND z.created_at>clock_timestamp()-interval '1 minute')>=6 OR (SELECT count(*) FROM tf_community.youth_pm_messages z WHERE z.club_id=cid AND z.low_id=lo AND z.high_id=hi)>=500 THEN RAISE EXCEPTION 'capacity' USING ERRCODE='23514'; END IF;
    INSERT INTO tf_community.youth_pm_messages(club_id,low_id,high_id,sender,body) VALUES(cid,lo,hi,who,p->>'text');
   ELSIF p_action='pmReport' THEN
    SELECT * INTO msg FROM tf_community.youth_pm_messages z WHERE z.id=(p->>'messageId')::uuid AND z.club_id=cid AND z.low_id=lo AND z.high_id=hi AND z.sender=other_id;
    IF NOT FOUND THEN RAISE EXCEPTION 'not_available' USING ERRCODE='P0002'; END IF;
    INSERT INTO tf_community.youth_pm_reports(message_id,club_id,reporter,sender,body) VALUES(msg.id,cid,who,other_id,msg.body) ON CONFLICT DO NOTHING;
    INSERT INTO tf_community.youth_pm_blocks VALUES(who,other_id) ON CONFLICT DO NOTHING;
    DELETE FROM tf_community.youth_pm_pairs WHERE low_id=lo AND high_id=hi;
   END IF;
  END IF;
 END IF;
 SELECT coalesce(jsonb_agg(jsonb_build_object('handle',x.handle,'state',x.state,'messages',CASE WHEN x.state='accepted' THEN (SELECT coalesce(jsonb_agg(to_jsonb(z) ORDER BY z."createdAt"),'[]'::jsonb) FROM (SELECT m.id,m.body AS text,m.sender=who AS self,m.created_at AS "createdAt" FROM tf_community.youth_pm_messages m WHERE m.club_id=cid AND m.low_id=least(who,x.peer) AND m.high_id=greatest(who,x.peer) ORDER BY m.created_at DESC LIMIT 50)z) ELSE '[]'::jsonb END) ORDER BY x.handle),'[]'::jsonb) INTO result FROM (
  SELECT u.id AS peer,f.handle,CASE WHEN EXISTS(SELECT 1 FROM tf_community.youth_pm_blocks z WHERE z.actor=who AND z.peer=u.id) THEN 'blocked' WHEN q.accepted THEN 'accepted' WHEN q.requested_by=who THEN 'outgoing' WHEN q.requested_by=u.id THEN 'incoming' ELSE 'none' END AS state
  FROM tf_community.club_members m JOIN public.tf_participants u ON u.id=m.participant_id JOIN public.tf_profile_preferences f ON f.participant_id=u.id
  LEFT JOIN tf_community.youth_pm_pairs q ON q.club_id=cid AND q.low_id=least(who,u.id) AND q.high_id=greatest(who,u.id)
  WHERE m.club_id=cid AND m.state='accepted' AND u.id<>who AND f.handle IS NOT NULL AND tf_community.youth_club_member(u.id) AND NOT EXISTS(SELECT 1 FROM tf_community.youth_pm_blocks z WHERE z.actor=u.id AND z.peer=who)
 )x;
 RETURN jsonb_build_object('peers',result);
END $$;
REVOKE ALL ON FUNCTION tf_community.youth_pm(text,text,jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION tf_community.youth_pm(text,text,jsonb) TO tf_owner_pilot_app;
CREATE OR REPLACE FUNCTION tf_community.multi_clubhome(p_hash text,p_action text,p jsonb,p_owner_allowed boolean) RETURNS jsonb
 LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE who integer; cid uuid; founder boolean; target integer; target_gender text; c tf_community.clubs%ROWTYPE; t tf_community.teams%ROWTYPE; e tf_community.club_calendar%ROWTYPE;
 grp text; gender text; limited boolean; social boolean; self_handle text; self_avatar text; tid uuid; chosen_category text; share boolean; bd text; d date; today date:=CURRENT_DATE; items jsonb; info jsonb;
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
 limited:=grp='15+' OR EXISTS(SELECT 1 FROM tf_community.youth_qr_profiles y JOIN tf_community.clubs k ON k.founder_id=y.participant_id WHERE k.id=cid);
 SELECT enabled AND chat_mixed_enabled INTO social FROM tf_community.youth_club_switch WHERE id;
 IF limited AND p_action NOT IN ('load','createTeam','inviteTeam','respondTeam','archiveTeam','leaveTeam') AND NOT (social AND p_action IN ('lifeLoad','post','report','hidePost')) THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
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
   IF t.format='x1+1' AND (target_gender IS NULL OR target_gender NOT IN ('male','female')) AND NOT (social AND tf_community.youth_club_member(target)) THEN RAISE EXCEPTION 'mixed_category_required' USING ERRCODE='22023'; END IF;
   IF EXISTS(SELECT 1 FROM tf_community.members m WHERE m.team_id=t.id AND m.participant_id=target AND m.state IN ('invited','accepted')) THEN RAISE EXCEPTION 'already_member' USING ERRCODE='23505'; END IF;
   IF (SELECT count(*) FROM tf_community.members WHERE team_id=t.id AND state IN ('accepted','invited'))>=t.size THEN RAISE EXCEPTION 'capacity' USING ERRCODE='23514'; END IF;
   IF EXISTS(SELECT 1 FROM tf_community.members m WHERE m.participant_id=target AND m.format=t.format AND m.state='accepted') THEN RAISE EXCEPTION 'already_member' USING ERRCODE='23505'; END IF;
   INSERT INTO tf_community.members(team_id,size,format,participant_id,state) VALUES(t.id,t.size,t.format,target,'invited')
   ON CONFLICT(team_id,participant_id) DO UPDATE SET state='invited',category=NULL WHERE tf_community.members.state IN ('declined','former');
  ELSIF p_action='respondTeam' THEN
   IF p->'accept' IS NULL OR jsonb_typeof(p->'accept')<>'boolean' OR t.state<>'draft' THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023'; END IF;
   IF p ? 'category' AND NOT (social AND grp='15+' AND t.format='x1+1' AND p->'accept'='true'::jsonb) THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023'; END IF;
   chosen_category:=CASE WHEN p->'accept'='true'::jsonb AND t.format='x1+1' THEN CASE WHEN social AND grp='15+' THEN p->>'category' ELSE gender END ELSE NULL END;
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
  RETURN jsonb_build_object('canCreate',false,'ownerPilot',true,'clubs',jsonb_build_array(jsonb_build_object('id',cid,'name',c.name,'city',c.city,'country',c.country,'emblem',c.emblem,'theme',c.theme,'owner',founder,'sportsOnly',limited,'chatOnly',limited AND social,'mixedChoice',grp='15+' AND social,'peerPm',grp='15+' AND social AND (SELECT pm_enabled FROM tf_community.youth_club_switch WHERE id),'membership','accepted','charts',false,
   'image',(SELECT replace(encode(a.jpeg,'base64'),chr(10),'') FROM tf_community.club_avatars a WHERE a.club_id=cid),
   'members',(SELECT coalesce(jsonb_agg(jsonb_build_object('self',m.participant_id=who,'handle',f.handle,'avatar',coalesce(f.avatar,'silhouette'),'state','accepted') || CASE WHEN founder AND m.participant_id<>who THEN jsonb_build_object('memberId',m.participant_id) ELSE '{}'::jsonb END ORDER BY (m.participant_id=c.founder_id) DESC,m.created_at,m.participant_id),'[]'::jsonb) FROM tf_community.club_members m LEFT JOIN public.tf_profile_preferences f ON f.participant_id=m.participant_id WHERE m.club_id=cid AND m.state='accepted'),'teams',items)));
 END IF;
 SELECT jsonb_build_object('share',lp.share_since IS NOT NULL,'birthday',coalesce(lp.birthday_md,'')) INTO info FROM tf_community.club_life_preferences lp WHERE lp.club_id=cid AND lp.participant_id=who;
 RETURN jsonb_build_object('owner',founder,'moderation',true,'rights',jsonb_build_object('chat',true,'events',NOT limited,'pm',false),
 'posts',(SELECT coalesce(jsonb_agg(to_jsonb(x) ORDER BY x."createdAt"),'[]'::jsonb) FROM (SELECT m.id,m.kind,m.body AS text,m.created_at AS "createdAt",(m.sender=who) AS self,CASE WHEN cm.state='accepted' THEN f.avatar ELSE NULL END AS avatar,CASE WHEN cm.state='accepted' THEN f.handle ELSE NULL END AS handle,CASE WHEN founder THEN (SELECT count(*) FROM tf_community.clubhouse_reports r WHERE r.post_id=m.id) ELSE 0 END AS reports FROM tf_community.clubhouse_posts m LEFT JOIN tf_community.club_members cm ON cm.club_id=cid AND cm.participant_id=m.sender LEFT JOIN public.tf_profile_preferences f ON f.participant_id=m.sender WHERE m.club_id=cid AND m.hidden_at IS NULL AND (NOT limited OR cm.state='accepted') AND (founder OR NOT limited OR NOT EXISTS(SELECT 1 FROM tf_community.clubhouse_reports r WHERE r.post_id=m.id AND r.reporter=who)) ORDER BY m.created_at DESC LIMIT 50)x),
 'events',CASE WHEN limited THEN '[]'::jsonb ELSE (SELECT coalesce(jsonb_agg(to_jsonb(x) ORDER BY x.occurrence),'[]'::jsonb) FROM (SELECT ev.id,ev.title,ev.kind,to_char(ev.event_date,'YYYY-MM-DD') AS occurrence,(SELECT r.response FROM tf_community.club_calendar_rsvp r WHERE r.event_id=ev.id AND r.participant_id=who AND r.occurrence=ev.event_date) AS response FROM tf_community.club_calendar ev WHERE ev.club_id=cid AND ev.cancelled_at IS NULL AND NOT ev.annual AND ev.event_date>=today ORDER BY ev.event_date LIMIT 100)x) END,
 'honors',CASE WHEN limited THEN '[]'::jsonb ELSE (SELECT coalesce(jsonb_agg(to_jsonb(x)),'[]'::jsonb) FROM (SELECT h.id,h.kind,h.note,f.handle FROM tf_community.club_honors h JOIN tf_community.club_life_preferences lp USING(club_id,participant_id) JOIN tf_community.club_members cm USING(club_id,participant_id) JOIN public.tf_profile_preferences f USING(participant_id) WHERE h.club_id=cid AND cm.state='accepted' AND h.revoked_at IS NULL AND lp.share_since IS NOT NULL LIMIT 50)x) END,
 'birthdayPrefs',CASE WHEN limited THEN '[]'::jsonb ELSE (SELECT coalesce(jsonb_agg(jsonb_build_object('handle',f.handle,'birthday',lp.birthday_md)),'[]'::jsonb) FROM tf_community.club_life_preferences lp JOIN tf_community.club_members cm USING(club_id,participant_id) JOIN public.tf_profile_preferences f USING(participant_id) WHERE lp.club_id=cid AND cm.state='accepted' AND lp.share_since IS NOT NULL AND lp.birthday_md IS NOT NULL) END,'perfect',CASE WHEN limited THEN '[]'::jsonb ELSE (SELECT coalesce(jsonb_agg(to_jsonb(x)),'[]'::jsonb) FROM (SELECT a.h,a.c,f.handle FROM public.tf_attempt_owners a JOIN tf_community.club_life_preferences lp ON lp.participant_id=a.participant_id AND lp.club_id=cid JOIN tf_community.club_members cm ON cm.club_id=cid AND cm.participant_id=a.participant_id JOIN public.tf_profile_preferences f ON f.participant_id=a.participant_id WHERE cm.state='accepted' AND a.school_id IS NULL AND a.score=25 AND lp.share_since IS NOT NULL AND a.claimed_at>=lp.share_since AND to_timestamp(a.ended_utc)>=lp.share_since ORDER BY a.claimed_at DESC LIMIT 20)x) END,'prefs',coalesce(CASE WHEN NOT limited THEN info END,'{"share":false,"birthday":""}'::jsonb));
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
 DELETE FROM tf_community.clubhouse_reports r WHERE r.reporter=who OR r.post_id IN (SELECT id FROM tf_community.clubhouse_posts WHERE sender=who);
 DELETE FROM tf_community.clubhouse_posts WHERE sender=who;
 DELETE FROM tf_community.youth_pm_pairs WHERE low_id=who OR high_id=who OR club_id IN (SELECT id FROM tf_community.clubs WHERE founder_id=who);
 DELETE FROM tf_community.youth_pm_blocks WHERE actor=who OR peer=who;
 DELETE FROM tf_community.youth_pm_reports WHERE reporter=who OR sender=who;
 DELETE FROM tf_gallery.pilot_profiles WHERE participant_id=who;
 UPDATE public.tf_profile_preferences SET is_public=false,updated_at=now() WHERE participant_id=who;
 RETURN true;
END $$;
COMMIT;
