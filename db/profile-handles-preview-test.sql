-- Run only against the isolated two-participant synthetic Preview database.
-- All test writes are rolled back by an inner subtransaction.
DO $$
DECLARE ids integer[]; bad text; constraint_name_ text; rejected boolean;
BEGIN
  SELECT array_agg(id ORDER BY id) INTO ids FROM public.tf_participants;
  IF cardinality(ids)<>2 THEN RAISE EXCEPTION 'Expected two synthetic participants'; END IF;
  BEGIN
    FOREACH bad IN ARRAY ARRAY['admin','administrator','ad-min42','trapfan-support','tfgun','faq','test','kurva','root123','25slingshot'] LOOP
      rejected:=false;
      BEGIN
        INSERT INTO public.tf_profile_preferences(participant_id,handle) VALUES(ids[1],bad)
          ON CONFLICT(participant_id) DO UPDATE SET handle=EXCLUDED.handle;
      EXCEPTION WHEN unique_violation THEN
        GET STACKED DIAGNOSTICS constraint_name_=CONSTRAINT_NAME;
        rejected:=constraint_name_='tf_profile_handles_reserved';
      END;
      IF NOT rejected THEN RAISE EXCEPTION 'Reserved handle accepted: %',bad; END IF;
    END LOOP;
    INSERT INTO public.tf_profile_preferences(participant_id,handle) VALUES(ids[1],'rd-probe-alpha')
      ON CONFLICT(participant_id) DO UPDATE SET handle=EXCLUDED.handle;
    UPDATE public.tf_profile_preferences SET handle='rd-probe-beta' WHERE participant_id=ids[1];
    rejected:=false;
    BEGIN
      INSERT INTO public.tf_profile_preferences(participant_id,handle) VALUES(ids[2],'rd-probe-alpha')
        ON CONFLICT(participant_id) DO UPDATE SET handle=EXCLUDED.handle;
    EXCEPTION WHEN unique_violation THEN
      GET STACKED DIAGNOSTICS constraint_name_=CONSTRAINT_NAME;
      rejected:=constraint_name_='tf_profile_handle_registry_pkey';
    END;
    IF NOT rejected THEN RAISE EXCEPTION 'Retired name stolen'; END IF;
    UPDATE public.tf_profile_preferences SET handle='rd-probe-alpha' WHERE participant_id=ids[1];
    UPDATE public.tf_profile_preferences SET handle=NULL,is_public=false WHERE participant_id=ids[1];
    IF (SELECT count(*) FROM public.tf_profile_handle_registry WHERE handle IN ('rd-probe-alpha','rd-probe-beta') AND participant_id=ids[1])<>2 THEN RAISE EXCEPTION 'History lost'; END IF;
    RAISE SQLSTATE 'P1234' USING MESSAGE='Rollback successful test changes';
  EXCEPTION WHEN SQLSTATE 'P1234' THEN NULL;
  END;
END $$;
