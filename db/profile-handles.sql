-- Additive migration AFTER profile-preferences.sql. Apply in a transaction.
-- NULL participant_id means reserved by administrator (or a retired deleted owner).
-- Never delete or reassign a prior handle. No public lookup of the registry.
CREATE TABLE IF NOT EXISTS public.tf_profile_handle_registry (
  handle text PRIMARY KEY CHECK (handle ~ '^[a-z0-9][a-z0-9_-]{1,23}$'),
  participant_id integer REFERENCES public.tf_participants(id) ON DELETE SET NULL
);
LOCK TABLE public.tf_profile_preferences IN SHARE ROW EXCLUSIVE MODE;
INSERT INTO public.tf_profile_handle_registry(handle,participant_id)
  SELECT handle,participant_id FROM public.tf_profile_preferences WHERE handle IS NOT NULL
  ON CONFLICT(handle) DO NOTHING;
INSERT INTO public.tf_profile_handle_registry(handle)
  VALUES ('admin'),('administrator'),('root'),('system'),('moderator'),('official'),('staff'),('support'),('webmaster'),('operator'),('owner'),('security'),('team'),('help'),('info'),('kontaktai'),('administracija'),('administratorius'),('moderatorius'),('pagalba'),('trapfan'),('trapfangun'),('tfgun'),('tfcompete'),('tflive'),('tfcoach'),('tfvj'),('tfdj'),('trappunk'),('25slingshot'),('4gyro'),('tfreferee'),('tfgateway'),('home'),('profile'),('me'),('login'),('logout'),('register'),('results'),('result'),('challenge'),('compete'),('coach'),('faq'),('docs'),('shop'),('api'),('contact'),('about'),('settings'),('account'),('signup'),('signin'),('privacy'),('terms'),('leaderboard'),('ranking'),('www'),('mail'),('demo'),('test'),('guest'),('anonymous'),('null'),('undefined'),('fuck'),('shit'),('bitch'),('asshole'),('cunt'),('kurva'),('pizda'),('nachui'),('nahui'),('bybys'),('debilas')
  ON CONFLICT(handle) DO NOTHING;

-- All writes, including old Preview deployments, use this same atomic registry.
CREATE OR REPLACE FUNCTION public.tf_reserve_profile_handle() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE
  holder integer;
  skeleton text;
BEGIN
  IF NEW.handle IS NULL THEN RETURN NEW; END IF;
  IF TG_OP = 'UPDATE' THEN
    IF NEW.handle IS NOT DISTINCT FROM OLD.handle THEN RETURN NEW; END IF;
  END IF;
  skeleton := regexp_replace(regexp_replace(NEW.handle,'[-_]','','g'),'[0-9]+$','');
  IF skeleton ~ '^(admin|administrator|moderator|official|staff|support|trapfan|trapfangun|tfgun|tfcompete|tflive|tfcoach|tfvj|tfdj|trappunk|25slingshot|4gyro|tfreferee|tfgateway)' OR EXISTS (
    SELECT 1 FROM public.tf_profile_handle_registry
    WHERE participant_id IS NULL AND
      (handle = NEW.handle OR (skeleton <> '' AND regexp_replace(regexp_replace(handle,'[-_]','','g'),'[0-9]+$','') = skeleton))
  ) THEN
    RAISE EXCEPTION 'Reserved handle' USING ERRCODE='23505', CONSTRAINT='tf_profile_handles_reserved';
  END IF;
  INSERT INTO public.tf_profile_handle_registry(handle,participant_id) VALUES(NEW.handle,NEW.participant_id)
    ON CONFLICT(handle) DO NOTHING;
  SELECT participant_id INTO holder FROM public.tf_profile_handle_registry WHERE handle=NEW.handle;
  IF holder IS DISTINCT FROM NEW.participant_id THEN
    RAISE EXCEPTION 'Handle taken' USING ERRCODE='23505', CONSTRAINT='tf_profile_handle_registry_pkey';
  END IF;
  RETURN NEW;
END $$;
CREATE OR REPLACE TRIGGER tf_profile_handle_lock
  BEFORE INSERT OR UPDATE OF handle ON public.tf_profile_preferences
  FOR EACH ROW EXECUTE FUNCTION public.tf_reserve_profile_handle();
