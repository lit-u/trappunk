-- Isolated Preview only. Earn/grant only, no transfer, spend, payment or redemption.
-- No trigger on receipt claim or club creation. Accrual reconciles durable records on wallet load.
BEGIN;
CREATE SCHEMA tf_suns;
REVOKE ALL ON SCHEMA tf_suns FROM PUBLIC;
CREATE TABLE tf_suns.pilot_profiles (
 participant_id integer PRIMARY KEY REFERENCES public.tf_participants(id),
 enrolled_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 active boolean NOT NULL DEFAULT true
);
-- Operator verified purchase evidence; device ownership alone is not proof of purchase.
CREATE TABLE tf_suns.verified_purchases (
 device text PRIMARY KEY REFERENCES public.tf_result_devices(device),
 participant_id integer NOT NULL REFERENCES tf_suns.pilot_profiles(participant_id),
 confirmed_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 reference text NOT NULL UNIQUE CHECK(length(reference) BETWEEN 1 AND 100),
 revoked_at timestamptz
);
CREATE TABLE tf_suns.ledger (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 participant_id integer NOT NULL REFERENCES tf_suns.pilot_profiles(participant_id),
 kind text NOT NULL CHECK(kind IN ('qr_intro','first_club','admin_grant')),
 source text NOT NULL CHECK(length(source) BETWEEN 1 AND 180),
 amount integer NOT NULL CHECK(amount BETWEEN 1 AND 1000),
 note text NOT NULL DEFAULT '' CHECK(length(note)<=160),
 created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 UNIQUE(kind,source),
 CHECK((kind='qr_intro' AND amount=1) OR (kind='first_club' AND amount=100) OR kind='admin_grant')
);
CREATE INDEX suns_ledger_profile_time ON tf_suns.ledger(participant_id,created_at DESC,id);
CREATE UNIQUE INDEX suns_first_club_once ON tf_suns.ledger(participant_id) WHERE kind='first_club';
REVOKE ALL ON ALL TABLES IN SCHEMA tf_suns FROM PUBLIC,tf_training_preview_app;
GRANT USAGE ON SCHEMA tf_suns TO tf_training_preview_app;
-- Server reconciles the first ten unique standalone signed receipts after enrollment.
-- Never backfill old QR series. No device timestamps used for reward timing.
-- A single lock per profile serializes concurrent refresh/grants.
CREATE FUNCTION tf_suns.reconcile(p_id integer) RETURNS void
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
END $$;
CREATE FUNCTION tf_suns.wallet(p_id integer) RETURNS jsonb
 LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE output jsonb;
BEGIN
 PERFORM tf_suns.reconcile(p_id);
 SELECT jsonb_build_object('balance',COALESCE(sum(amount),0),'qrIntro',count(*) FILTER(WHERE kind='qr_intro'),'clubAward',COALESCE(bool_or(kind='first_club'),false)) INTO output
 FROM tf_suns.ledger WHERE participant_id=p_id;
 RETURN output||jsonb_build_object('history',COALESCE((SELECT jsonb_agg(to_jsonb(x) ORDER BY x."createdAt" DESC,x.id DESC) FROM
 (SELECT id,kind,amount,note,created_at AS "createdAt" FROM tf_suns.ledger WHERE participant_id=p_id ORDER BY created_at DESC,id DESC LIMIT 50)x),'[]'::jsonb));
END $$;
-- Manual grants are operator-only; retry with same reference does not mint twice.
CREATE FUNCTION tf_suns.grant_award(p_id integer,p_ref text,p_amount integer,p_note text) RETURNS boolean
 LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE inserted integer;
BEGIN
 PERFORM 1 FROM tf_suns.pilot_profiles WHERE participant_id=p_id AND active FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'suns_not_enrolled' USING ERRCODE='42501'; END IF;
 IF p_ref IS NULL OR length(p_ref) NOT BETWEEN 1 AND 180 OR p_amount IS NULL OR p_amount NOT BETWEEN 1 AND 1000 OR p_note IS NULL OR length(p_note) NOT BETWEEN 1 AND 160 THEN RAISE EXCEPTION 'invalid_grant'; END IF;
 INSERT INTO tf_suns.ledger(participant_id,kind,source,amount,note) VALUES(p_id,'admin_grant',p_ref,p_amount,p_note) ON CONFLICT(kind,source) DO NOTHING;
 GET DIAGNOSTICS inserted=ROW_COUNT;
 IF inserted=0 AND NOT EXISTS(SELECT 1 FROM tf_suns.ledger WHERE kind='admin_grant' AND source=p_ref AND participant_id=p_id AND amount=p_amount AND note=p_note) THEN RAISE EXCEPTION 'grant_reference_conflict'; END IF;
 RETURN inserted=1;
END $$;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA tf_suns FROM PUBLIC,tf_training_preview_app;
GRANT EXECUTE ON FUNCTION tf_suns.wallet(integer) TO tf_training_preview_app;
COMMIT;
