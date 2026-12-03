-- Isolated synthetic Preview only; test writes always rolled back.
DO $$
DECLARE pid integer; candidate text;
BEGIN
  SELECT min(id) INTO pid FROM public.tf_participants;
  IF pid IS NULL THEN RAISE EXCEPTION 'Missing synthetic participant'; END IF;
  BEGIN
    FOREACH candidate IN ARRAY ARRAY['silhouette','punk','goth','emo','ghost','neon','diva','witch','rockabilly','grandpa','professor','alien','robot','vampire'] LOOP
      INSERT INTO public.tf_profile_preferences(participant_id,avatar) VALUES(pid,candidate)
        ON CONFLICT(participant_id) DO UPDATE SET avatar=EXCLUDED.avatar;
      IF (SELECT avatar FROM public.tf_profile_preferences WHERE participant_id=pid)<>candidate THEN RAISE EXCEPTION 'Avatar update failed'; END IF;
    END LOOP;
    RAISE SQLSTATE 'P1234' USING MESSAGE='Rollback successful avatar tests';
  EXCEPTION WHEN SQLSTATE 'P1234' THEN NULL;
  END;
END $$;
