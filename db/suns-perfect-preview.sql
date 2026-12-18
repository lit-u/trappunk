-- Isolated Preview only. Each new signed standalone 25/25 earns 1..6 SUNS.
BEGIN;
ALTER TABLE tf_suns.ledger DROP CONSTRAINT ledger_kind_check, DROP CONSTRAINT ledger_check,
 ADD CONSTRAINT ledger_kind_check CHECK(kind IN ('qr_intro','first_club','admin_grant','perfect_25','near_24')),
 ADD CONSTRAINT ledger_check CHECK((kind='qr_intro' AND amount=1) OR (kind='first_club' AND amount=100) OR kind='admin_grant' OR (kind='perfect_25' AND amount BETWEEN 1 AND 6) OR (kind='near_24' AND amount BETWEEN 1 AND 2));
CREATE OR REPLACE FUNCTION tf_suns.reconcile(p_id integer) RETURNS void
 LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE start_at timestamptz; c uuid; d text; remaining integer;
BEGIN
 SELECT enrolled_at INTO start_at FROM tf_suns.pilot_profiles WHERE participant_id=p_id AND active FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'suns_not_enrolled' USING ERRCODE='42501'; END IF;
 SELECT 10-count(*)::integer INTO remaining FROM tf_suns.ledger WHERE participant_id=p_id AND kind='qr_intro';
 IF remaining>0 THEN
  INSERT INTO tf_suns.ledger(participant_id,kind,source,amount)
  SELECT p_id,'qr_intro',a.device||':'||a.attempt::text,1
  FROM public.tf_attempt_owners a
  WHERE a.participant_id=p_id AND a.school_id IS NULL AND a.claimed_at>=start_at
    AND NOT EXISTS(SELECT 1 FROM tf_suns.ledger l WHERE l.kind='qr_intro' AND l.source=a.device||':'||a.attempt::text)
  ORDER BY a.claimed_at,a.device,a.attempt LIMIT remaining
  ON CONFLICT(kind,source) DO NOTHING;
 END IF;
 IF NOT EXISTS(SELECT 1 FROM tf_suns.ledger WHERE participant_id=p_id AND kind='first_club') THEN
  SELECT cl.id,p.device INTO c,d
  FROM tf_community.clubs cl
  JOIN tf_suns.verified_purchases p ON p.participant_id=cl.founder_id AND p.revoked_at IS NULL AND p.confirmed_at<=cl.created_at
  JOIN tf_community.device_owners o ON o.device=p.device AND o.participant_id=p_id AND o.revoked_at IS NULL
  JOIN public.tf_result_devices dev ON dev.device=p.device AND dev.enabled AND dev.school_id IS NULL
  WHERE cl.founder_id=p_id AND cl.created_at>=start_at
  AND EXISTS(SELECT 1 FROM public.tf_result_keys k WHERE k.device=p.device AND k.enabled)
  AND EXISTS(SELECT 1 FROM tf_community.club_members m WHERE m.club_id=cl.id AND m.participant_id=p_id AND m.state='accepted')
  AND NOT EXISTS(SELECT 1 FROM tf_suns.ledger l WHERE l.kind='first_club' AND l.source=p.device)
  ORDER BY cl.created_at,cl.id,p.device LIMIT 1;
  IF FOUND THEN
   INSERT INTO tf_suns.ledger(participant_id,kind,source,amount) VALUES(p_id,'first_club',d,100) ON CONFLICT DO NOTHING;
  END IF;
 END IF;
 -- The same per-profile lock protects the bonus reconciliation. Independent of intro cap.
 INSERT INTO tf_suns.ledger(participant_id,kind,source,amount,note)
 SELECT p_id,'perfect_25',a.device||':'||a.attempt::text,r.amount,r.mode||' H'||a.h||'C'||a.c||' · 25/25'
 FROM public.tf_attempt_owners a
 JOIN (VALUES (3,2,1,'FUNNY'),(3,1,2,'FUNNY'),(2,2,3,'FAN'),(2,1,4,'FAN'),(1,2,5,'PRO'),(1,1,6,'MASTER')) r(h,c,amount,mode) ON r.h=a.h AND r.c=a.c
 WHERE a.participant_id=p_id AND a.school_id IS NULL AND a.score=25 AND a.claimed_at>=start_at
 AND NOT EXISTS(SELECT 1 FROM tf_suns.ledger l WHERE l.kind='perfect_25' AND l.source=a.device||':'||a.attempt::text)
 ORDER BY a.claimed_at,a.device,a.attempt
 ON CONFLICT(kind,source) DO NOTHING;
 -- Provisional pilot rate: PRO 24/25 = 1, MASTER 24/25 = 2.
 INSERT INTO tf_suns.ledger(participant_id,kind,source,amount,note)
 SELECT p_id,'near_24',a.device||':'||a.attempt::text,CASE WHEN a.c=1 THEN 2 ELSE 1 END,
 CASE WHEN a.c=1 THEN 'MASTER' ELSE 'PRO' END||' H1C'||a.c||' · 24/25'
 FROM public.tf_attempt_owners a
 WHERE a.participant_id=p_id AND a.school_id IS NULL AND a.score=24 AND a.h=1 AND a.claimed_at>=start_at
 AND NOT EXISTS(SELECT 1 FROM tf_suns.ledger l WHERE l.kind='near_24' AND l.source=a.device||':'||a.attempt::text)
 ORDER BY a.claimed_at,a.device,a.attempt
 ON CONFLICT(kind,source) DO NOTHING;
END $$;
COMMIT;
