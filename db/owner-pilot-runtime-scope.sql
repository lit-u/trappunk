-- Run as database owner; create the isolated empty schema and lock helper before provisioning the restricted login role. No credentials in SQL.
CREATE SCHEMA tf_runtime_scope;
CREATE FUNCTION tf_runtime_scope.lock_active_standalone_key(p_device text,p_key_id bigint) RETURNS TABLE(public_der bytea,school_id text) LANGUAGE sql VOLATILE SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$ SELECT k.public_der,d.school_id FROM public.tf_result_keys k JOIN public.tf_result_devices d ON d.device=k.device WHERE k.device=p_device AND k.key_id=p_key_id AND k.enabled AND d.enabled AND d.school_id IS NULL FOR SHARE OF k,d $$;
REVOKE ALL ON FUNCTION tf_runtime_scope.lock_active_standalone_key(text,bigint) FROM PUBLIC;
REVOKE ALL ON SCHEMA tf_runtime_scope FROM PUBLIC;
