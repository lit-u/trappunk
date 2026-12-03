-- After provisioning tf_owner_pilot_app via Neon with read_only scoped only to tf_runtime_scope, apply these explicit minimal grants as DB owner. Do not grant the role any public-wide permissions or direct key/enrollment/event table access.
GRANT USAGE ON SCHEMA public,tf_runtime_scope TO tf_owner_pilot_app;
GRANT EXECUTE ON FUNCTION tf_runtime_scope.lock_active_standalone_key(text,bigint) TO tf_owner_pilot_app;
GRANT SELECT(id,recovery_hash,name,city,age,owns_tfgun,gun_serial), INSERT(recovery_hash,name,city,age,owns_tfgun,gun_serial,consent_version), UPDATE(name,city,age,owns_tfgun,gun_serial) ON public.tf_participants TO tf_owner_pilot_app;
GRANT USAGE ON SEQUENCE public.tf_participants_id_seq TO tf_owner_pilot_app;
GRANT SELECT(device,attempt,participant_id,school_id,proof_id,h,c,program,first_hits,second_hits,score,started_utc,ended_utc,claimed_at), INSERT(device,attempt,participant_id,school_id,class_code,proof_id,h,c,program,first_hits,second_hits,score,started_utc,ended_utc,outcomes) ON public.tf_attempt_owners TO tf_owner_pilot_app;
GRANT SELECT(participant_id,handle,is_public,skin,avatar), INSERT(participant_id,handle,is_public,skin,avatar), UPDATE(handle,is_public,skin,avatar,updated_at) ON public.tf_profile_preferences TO tf_owner_pilot_app;
GRANT SELECT(handle,participant_id), INSERT(handle,participant_id) ON public.tf_profile_handle_registry TO tf_owner_pilot_app;
GRANT SELECT(participant_id,last_handle,extra_changes), INSERT(participant_id,last_handle), UPDATE(last_handle,extra_changes) ON public.tf_profile_handle_quota TO tf_owner_pilot_app;
GRANT SELECT(participant_id,changed_at), INSERT(participant_id) ON public.tf_profile_handle_changes TO tf_owner_pilot_app;
GRANT EXECUTE ON FUNCTION public.tf_handle_changes_remaining(integer) TO tf_owner_pilot_app;
