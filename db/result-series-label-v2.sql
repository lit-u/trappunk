-- Additive, nullable V2 metadata. No changes to existing attempts, keys,
-- public projections or uniqueness. Operator separately binds verified
-- hardware identities to serial numbers; never derive from profile fields.
BEGIN;
ALTER TABLE public.tf_result_devices ADD COLUMN IF NOT EXISTS series_serial integer UNIQUE CHECK (series_serial BETWEEN 0 AND 999999999);
ALTER TABLE public.tf_attempt_owners ADD COLUMN IF NOT EXISTS series_label text CHECK (series_label ~ '^TFG([0-9]{3}|[1-9][0-9]{3,8})-[1-9][0-9]{0,9}$');
CREATE OR REPLACE FUNCTION tf_runtime_scope.lock_active_series_serial(p_device text)
RETURNS integer LANGUAGE sql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp
AS $$ SELECT d.series_serial FROM public.tf_result_devices d WHERE d.device=p_device AND d.enabled FOR SHARE OF d $$;
REVOKE ALL ON FUNCTION tf_runtime_scope.lock_active_series_serial(text) FROM PUBLIC;
DO $$ DECLARE r text; BEGIN
 FOR r IN SELECT rolname FROM pg_roles WHERE rolname IN ('tf_owner_pilot_app','tf_training_preview_app') LOOP
  EXECUTE format('GRANT SELECT(series_label), INSERT(series_label) ON public.tf_attempt_owners TO %I',r);
  EXECUTE format('GRANT EXECUTE ON FUNCTION tf_runtime_scope.lock_active_series_serial(text) TO %I',r);
 END LOOP;
END $$;
COMMIT;
