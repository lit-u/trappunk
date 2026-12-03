-- Additive migration AFTER profile-handles.sql. Apply in one transaction.
-- Quota starts on deployment: no reliable historical timestamps to backfill.
CREATE TABLE IF NOT EXISTS public.tf_profile_handle_quota (
  participant_id integer PRIMARY KEY REFERENCES public.tf_participants(id) ON DELETE CASCADE,
  last_handle text NOT NULL,
  extra_changes integer NOT NULL DEFAULT 0 CHECK(extra_changes >= 0)
);
CREATE TABLE IF NOT EXISTS public.tf_profile_handle_changes (
  participant_id integer NOT NULL REFERENCES public.tf_participants(id) ON DELETE CASCADE,
  changed_at timestamptz NOT NULL DEFAULT statement_timestamp()
);
CREATE INDEX IF NOT EXISTS tf_profile_handle_changes_recent ON public.tf_profile_handle_changes(participant_id,changed_at);
LOCK TABLE public.tf_profile_preferences IN SHARE ROW EXCLUSIVE MODE;
INSERT INTO public.tf_profile_handle_quota(participant_id,last_handle)
  SELECT participant_id,handle FROM public.tf_profile_preferences WHERE handle IS NOT NULL
  ON CONFLICT(participant_id) DO NOTHING;

CREATE OR REPLACE FUNCTION public.tf_handle_changes_remaining(pid integer) RETURNS integer
LANGUAGE sql STABLE AS $$
  SELECT GREATEST(0,3-count(*)::integer)+COALESCE(
    (SELECT extra_changes FROM public.tf_profile_handle_quota WHERE participant_id=pid),0)
  FROM public.tf_profile_handle_changes WHERE participant_id=pid AND changed_at>statement_timestamp()-interval '12 months'
$$;

-- AFTER ensures an upsert counts once; rejecting the write also rolls back
-- any new alias reserved by the BEFORE trigger. Clearing is always allowed.
CREATE OR REPLACE FUNCTION public.tf_limit_profile_handle_changes() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE previous text; credits integer; recent integer;
BEGIN
  IF NEW.handle IS NULL THEN RETURN NEW; END IF;
  INSERT INTO public.tf_profile_handle_quota(participant_id,last_handle)
    VALUES(NEW.participant_id,NEW.handle) ON CONFLICT(participant_id) DO NOTHING;
  IF FOUND THEN RETURN NEW; END IF;
  SELECT last_handle,extra_changes INTO previous,credits
    FROM public.tf_profile_handle_quota WHERE participant_id=NEW.participant_id FOR UPDATE;
  IF previous=NEW.handle THEN RETURN NEW; END IF;
  SELECT count(*) INTO recent FROM public.tf_profile_handle_changes
    WHERE participant_id=NEW.participant_id AND changed_at>statement_timestamp()-interval '12 months';
  IF recent>=3 THEN
    IF credits=0 THEN
      RAISE EXCEPTION 'Handle change limit' USING ERRCODE='23514',CONSTRAINT='tf_profile_handle_change_limit';
    END IF;
    UPDATE public.tf_profile_handle_quota SET extra_changes=extra_changes-1 WHERE participant_id=NEW.participant_id;
  END IF;
  INSERT INTO public.tf_profile_handle_changes(participant_id) VALUES(NEW.participant_id);
  UPDATE public.tf_profile_handle_quota SET last_handle=NEW.handle WHERE participant_id=NEW.participant_id;
  RETURN NEW;
END $$;
CREATE OR REPLACE TRIGGER tf_profile_handle_change_quota
  AFTER INSERT OR UPDATE OF handle ON public.tf_profile_preferences
  FOR EACH ROW EXECUTE FUNCTION public.tf_limit_profile_handle_changes();
