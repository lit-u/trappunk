-- Isolated Preview ONLY. First provision tf_training_preview_app scoped read_only to tf_runtime_scope.
CREATE OR REPLACE FUNCTION tf_runtime_scope.lock_active_preview_key(p_device text,p_key_id bigint) RETURNS TABLE(public_der bytea,school_id text) LANGUAGE sql VOLATILE SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$ SELECT k.public_der,d.school_id FROM public.tf_result_keys k JOIN public.tf_result_devices d ON d.device=k.device WHERE k.device=p_device AND k.key_id=p_key_id AND k.enabled AND d.enabled FOR SHARE OF k,d $$;
CREATE OR REPLACE FUNCTION tf_runtime_scope.lock_preview_enrollment(p_id integer,p_school text) RETURNS TABLE(school_id text,class_code text) LANGUAGE sql VOLATILE SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$ SELECT e.school_id,e.class_code FROM public.tf_school_enrollment e WHERE e.participant_id=p_id AND e.school_id=p_school AND e.active FOR SHARE $$;
REVOKE ALL ON FUNCTION tf_runtime_scope.lock_active_preview_key(text,bigint),tf_runtime_scope.lock_preview_enrollment(integer,text) FROM PUBLIC;
GRANT USAGE ON SCHEMA public,tf_runtime_scope TO tf_training_preview_app;
GRANT EXECUTE ON FUNCTION tf_runtime_scope.lock_active_preview_key(text,bigint),tf_runtime_scope.lock_preview_enrollment(integer,text) TO tf_training_preview_app;
GRANT SELECT(id,recovery_hash,name,city,age,owns_tfgun,gun_serial), INSERT(recovery_hash,name,city,age,owns_tfgun,gun_serial,consent_version), UPDATE(name,city,age,owns_tfgun,gun_serial) ON public.tf_participants TO tf_training_preview_app;
GRANT USAGE ON SEQUENCE public.tf_participants_id_seq TO tf_training_preview_app;
GRANT SELECT(device,attempt,participant_id,school_id,proof_id,h,c,program,first_hits,second_hits,score,started_utc,ended_utc,claimed_at,outcomes), INSERT(device,attempt,participant_id,school_id,class_code,proof_id,h,c,program,first_hits,second_hits,score,started_utc,ended_utc,outcomes) ON public.tf_attempt_owners TO tf_training_preview_app;
GRANT SELECT(participant_id,handle,is_public,skin,avatar), INSERT(participant_id,handle,is_public,skin,avatar), UPDATE(handle,is_public,skin,avatar,updated_at) ON public.tf_profile_preferences TO tf_training_preview_app;
GRANT SELECT(handle,participant_id), INSERT(handle,participant_id) ON public.tf_profile_handle_registry TO tf_training_preview_app;
GRANT SELECT(participant_id,last_handle,extra_changes), INSERT(participant_id,last_handle), UPDATE(last_handle,extra_changes) ON public.tf_profile_handle_quota TO tf_training_preview_app;
GRANT SELECT(participant_id,changed_at), INSERT(participant_id,changed_at) ON public.tf_profile_handle_changes TO tf_training_preview_app;
GRANT EXECUTE ON FUNCTION public.tf_handle_changes_remaining(integer) TO tf_training_preview_app;
GRANT SELECT, INSERT ON public.tf_training_series TO tf_training_preview_app;
GRANT SELECT, INSERT, UPDATE(is_public) ON public.tf_training_visibility TO tf_training_preview_app;
