BEGIN;
ALTER TABLE tf_community.club_members ADD COLUMN stats_history_join timestamptz;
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
  IF p_member IS NOT NULL THEN UPDATE tf_community.club_members SET stats_consent_join=CASE WHEN p_member THEN coalesce(accepted_at,created_at) ELSE NULL END,stats_history_join=CASE WHEN p_member THEN coalesce(accepted_at,created_at) ELSE NULL END WHERE club_id=p_club AND participant_id=who AND state='accepted';
  ELSE
   UPDATE tf_community.clubs c SET stats_public=p_public WHERE c.id=p_club AND c.founder_id=who AND EXISTS(SELECT 1 FROM tf_community.owner_club_pilot p WHERE p.club_id=c.id AND p.participant_id=who AND p.active);
   IF NOT FOUND THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
  END IF;
 END IF;
 SELECT coalesce(jsonb_agg(jsonb_build_object('id',c.id,'name',c.name,'memberConsent',coalesce(m.stats_consent_join=coalesce(m.accepted_at,m.created_at),false),'fullHistory',coalesce(m.stats_history_join=coalesce(m.accepted_at,m.created_at) AND m.stats_consent_join=coalesce(m.accepted_at,m.created_at),false),'publicStats',c.stats_public,'owner',c.founder_id=who AND EXISTS(SELECT 1 FROM tf_community.owner_club_pilot p WHERE p.club_id=c.id AND p.participant_id=who AND p.active)) ORDER BY c.name,c.id),'[]'::jsonb) INTO out FROM tf_community.club_members m JOIN tf_community.clubs c ON c.id=m.club_id AND c.state='active' WHERE m.participant_id=who AND m.state='accepted';
 RETURN jsonb_build_object('clubs',out);
END $$;
CREATE OR REPLACE FUNCTION tf_community.club_directory_stats(p_slug text) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
WITH directory AS (
 SELECT j AS card,c.id,c.stats_public FROM jsonb_array_elements(tf_community.club_directory_public(p_slug)) j LEFT JOIN tf_community.clubs c ON c.slug=j->>'slug'
), eligible AS (
 SELECT d.id AS club_id,m.participant_id,coalesce(m.accepted_at,m.created_at) AS joined,m.stats_consent_join=coalesce(m.accepted_at,m.created_at) AS consent,m.stats_history_join=coalesce(m.accepted_at,m.created_at) AS full_history,u.owns_tfgun,u.gun_serial
 FROM directory d JOIN tf_community.club_members m ON m.club_id=d.id AND m.state='accepted' JOIN public.tf_participants u ON u.id=m.participant_id
 WHERE d.stats_public AND (tf_community.youth_club_member(u.id) OR ((u.age IS NULL OR u.age>=18) AND (u.age_group IS NULL OR u.age_group IN ('18+','22+','60+')) AND (EXISTS(SELECT 1 FROM tf_community.owner_club_pilot p WHERE p.participant_id=u.id AND p.active) OR EXISTS(SELECT 1 FROM tf_community.invited_profiles i WHERE i.participant_id=u.id AND i.active)) AND NOT EXISTS(SELECT 1 FROM tf_community.invited_profiles i WHERE i.participant_id=u.id AND NOT i.active)))
), receipts AS (
 SELECT e.club_id,e.participant_id,a.device,a.attempt,a.h,a.c,a.score,a.ended_utc
 FROM eligible e JOIN public.tf_attempt_owners a ON a.participant_id=e.participant_id
 WHERE e.consent AND a.school_id IS NULL AND (e.full_history IS TRUE OR (a.claimed_at>=e.joined AND a.ended_utc>=extract(epoch FROM e.joined))) AND a.score BETWEEN 0 AND 25 AND a.h BETWEEN 1 AND 3 AND a.c BETWEEN 1 AND 2
), counts AS (
 SELECT club_id,count(*)::int AS members,count(*) FILTER(WHERE consent)::int AS contributors,count(DISTINCT gun_serial) FILTER(WHERE consent AND owns_tfgun AND gun_serial IS NOT NULL AND gun_serial<>'')::int AS declared_devices FROM eligible GROUP BY club_id
), activity AS (
 SELECT club_id,count(*)::int AS qr_series,count(DISTINCT device)::int AS verified_devices FROM receipts GROUP BY club_id
), ranked AS (
 SELECT *,row_number() OVER(PARTITION BY club_id,participant_id,h,c ORDER BY ended_utc DESC,device,attempt DESC) AS n FROM receipts
), scores AS (
 SELECT club_id,participant_id,h,c,sum(score)::numeric*4/count(*) AS pct FROM ranked WHERE n<=8 GROUP BY club_id,participant_id,h,c HAVING count(*)>=4
), divisions AS (
 SELECT club_id,h,c,count(*)::int AS qualified,CASE WHEN count(*)>=1 THEN jsonb_build_object('under50',count(*) FILTER(WHERE pct<50),'from50',count(*) FILTER(WHERE pct>=50 AND pct<75),'from75',count(*) FILTER(WHERE pct>=75 AND pct<90),'from90',count(*) FILTER(WHERE pct>=90),'topBand',CASE WHEN max(pct)>=90 THEN 90 WHEN max(pct)>=75 THEN 75 WHEN max(pct)>=50 THEN 50 ELSE 0 END,'medianBand',CASE WHEN percentile_cont(0.5) WITHIN GROUP(ORDER BY pct)>=90 THEN 90 WHEN percentile_cont(0.5) WITHIN GROUP(ORDER BY pct)>=75 THEN 75 WHEN percentile_cont(0.5) WITHIN GROUP(ORDER BY pct)>=50 THEN 50 ELSE 0 END) ELSE NULL END AS distribution
 FROM scores GROUP BY club_id,h,c
), bests AS (
 SELECT club_id,h,c,max(score)::int AS best,count(*)::int AS series FROM receipts GROUP BY club_id,h,c
), averages AS (
 SELECT club_id,h,c,round(avg(pct))::int AS approx FROM scores GROUP BY club_id,h,c
), performance AS (
 SELECT b.club_id,jsonb_agg(jsonb_build_object('h',b.h,'c',b.c,'best',b.best,'approx',a.approx,'series',b.series) ORDER BY b.h,b.c) AS items
 FROM bests b LEFT JOIN averages a USING(club_id,h,c) GROUP BY b.club_id
), per_club AS (
 SELECT club_id,jsonb_agg(jsonb_build_object('h',h,'c',c,'qualified',qualified,'distribution',distribution) ORDER BY h,c) AS divisions FROM divisions GROUP BY club_id
)
SELECT coalesce(jsonb_agg(d.card||CASE WHEN d.stats_public THEN jsonb_build_object('stats',jsonb_build_object('members',coalesce(n.members,0),'contributors',coalesce(n.contributors,0),'declaredDevices',coalesce(n.declared_devices,0),'verifiedDevices',coalesce(a.verified_devices,0),'qrSeries',coalesce(a.qr_series,0),'divisions',coalesce(p.divisions,'[]'::jsonb),'performances',coalesce(f.items,'[]'::jsonb))) ELSE jsonb_build_object('stats',NULL) END ORDER BY d.card->>'country',d.card->>'city',d.card->>'name'),'[]'::jsonb)
FROM directory d LEFT JOIN counts n ON n.club_id=d.id LEFT JOIN activity a ON a.club_id=d.id LEFT JOIN per_club p ON p.club_id=d.id LEFT JOIN performance f ON f.club_id=d.id
$$;
COMMIT;
