-- Isolated synthetic Preview only; all test writes rolled back.
DO $$
DECLARE pid integer; candidate text; rejected boolean; cn text;
BEGIN
  SELECT min(p.id) INTO pid FROM public.tf_participants p
    WHERE NOT EXISTS(SELECT 1 FROM public.tf_profile_handle_quota q WHERE q.participant_id=p.id);
  IF pid IS NULL THEN RAISE EXCEPTION 'Missing unused synthetic participant'; END IF;
  BEGIN
    INSERT INTO public.tf_profile_preferences(participant_id,handle) VALUES(pid,'rd-quota-alpha')
      ON CONFLICT(participant_id) DO UPDATE SET handle=EXCLUDED.handle;
    IF public.tf_handle_changes_remaining(pid)<>3 THEN RAISE EXCEPTION 'First selection counted'; END IF;
    INSERT INTO public.tf_profile_preferences(participant_id,handle) VALUES(pid,'rd-quota-alpha')
      ON CONFLICT(participant_id) DO UPDATE SET handle=EXCLUDED.handle,skin='pro';
    IF public.tf_handle_changes_remaining(pid)<>3 THEN RAISE EXCEPTION 'Same handle counted'; END IF;
    FOREACH candidate IN ARRAY ARRAY['rd-quota-beta','rd-quota-gamma','rd-quota-delta'] LOOP
      UPDATE public.tf_profile_preferences SET handle=candidate WHERE participant_id=pid;
    END LOOP;
    IF public.tf_handle_changes_remaining(pid)<>0 THEN RAISE EXCEPTION 'Invalid quota'; END IF;
    rejected:=false;
    BEGIN
      UPDATE public.tf_profile_preferences SET handle='rd-quota-fourth' WHERE participant_id=pid;
    EXCEPTION WHEN check_violation THEN
      GET STACKED DIAGNOSTICS cn=CONSTRAINT_NAME;
      rejected:=cn='tf_profile_handle_change_limit';
    END;
    IF NOT rejected OR EXISTS(SELECT 1 FROM public.tf_profile_handle_registry WHERE handle='rd-quota-fourth') THEN RAISE EXCEPTION 'Quota exceeded or alias leaked'; END IF;
    UPDATE public.tf_profile_preferences SET handle=NULL,is_public=false WHERE participant_id=pid;
    UPDATE public.tf_profile_preferences SET handle='rd-quota-delta' WHERE participant_id=pid;
    IF public.tf_handle_changes_remaining(pid)<>0 THEN RAISE EXCEPTION 'Clear/restore counted'; END IF;
    rejected:=false;
    BEGIN
      UPDATE public.tf_profile_preferences SET handle='rd-quota-alpha' WHERE participant_id=pid;
    EXCEPTION WHEN check_violation THEN
      GET STACKED DIAGNOSTICS cn=CONSTRAINT_NAME;rejected:=cn='tf_profile_handle_change_limit';
    END;
    IF NOT rejected THEN RAISE EXCEPTION 'Historical alias bypass'; END IF;
    UPDATE public.tf_profile_handle_quota SET extra_changes=extra_changes+1 WHERE participant_id=pid;
    IF public.tf_handle_changes_remaining(pid)<>1 THEN RAISE EXCEPTION 'Admin grant missing'; END IF;
    UPDATE public.tf_profile_preferences SET handle='rd-quota-alpha' WHERE participant_id=pid;
    IF public.tf_handle_changes_remaining(pid)<>0 THEN RAISE EXCEPTION 'Grant not consumed'; END IF;
    UPDATE public.tf_profile_handle_changes SET changed_at=statement_timestamp()-interval '13 months' WHERE participant_id=pid;
    IF public.tf_handle_changes_remaining(pid)<>3 THEN RAISE EXCEPTION 'Old changes not expired'; END IF;
    UPDATE public.tf_profile_preferences SET handle='rd-quota-delta' WHERE participant_id=pid;
    IF public.tf_handle_changes_remaining(pid)<>2 THEN RAISE EXCEPTION 'New change not counted'; END IF;
    RAISE SQLSTATE 'P1234' USING MESSAGE='Rollback successful quota tests';
  EXCEPTION WHEN SQLSTATE 'P1234' THEN NULL;
  END;
END $$;
