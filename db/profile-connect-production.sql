BEGIN;
-- Production restricted accounts: independent expiring sessions. Runtime gets EXECUTE only.
CREATE TABLE IF NOT EXISTS tf_runtime_scope.tf_profile_pair_codes (
 participant_id integer PRIMARY KEY REFERENCES public.tf_participants(id) ON DELETE CASCADE,
 code_hash text UNIQUE NOT NULL CHECK (code_hash ~ '^[0-9a-f]{64}$'),
 expires_at timestamptz NOT NULL
);
CREATE TABLE IF NOT EXISTS tf_runtime_scope.tf_profile_sessions (
 session_hash text PRIMARY KEY CHECK (session_hash ~ '^[0-9a-f]{64}$'),
 participant_id integer NOT NULL REFERENCES public.tf_participants(id) ON DELETE CASCADE,
 expires_at timestamptz NOT NULL
);
CREATE INDEX IF NOT EXISTS tf_profile_sessions_participant ON tf_runtime_scope.tf_profile_sessions(participant_id);
CREATE FUNCTION tf_runtime_scope.tf_profile_connect_account(p_id integer) RETURNS boolean
LANGUAGE sql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $
 SELECT EXISTS(SELECT 1 FROM public.tf_participants u WHERE u.id=p_id AND (
 (u.age_group='15+' AND u.age IS NULL AND EXISTS(SELECT 1 FROM tf_community.youth_qr_profiles q WHERE q.participant_id=u.id AND q.active))
 OR ((u.age IS NULL OR u.age>=18) AND (
 (u.age_group IN ('18+','22+','60+') AND EXISTS(SELECT 1 FROM tf_community.invited_profiles i WHERE i.participant_id=u.id AND i.active))
 OR ((u.age_group IS NULL OR u.age_group IN ('18+','22+','60+')) AND EXISTS(SELECT 1 FROM tf_community.owner_club_pilot o WHERE o.participant_id=u.id AND o.active) AND NOT EXISTS(SELECT 1 FROM tf_community.invited_profiles i WHERE i.participant_id=u.id AND NOT i.active))
 ))))
$;
REVOKE ALL ON FUNCTION tf_runtime_scope.tf_profile_connect_account(integer) FROM PUBLIC;
CREATE OR REPLACE FUNCTION tf_runtime_scope.tf_profile_access_id(p_access text) RETURNS integer
LANGUAGE sql VOLATILE SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
 SELECT CASE WHEN p_access ~ '^s1:[0-9a-f]{64}$' THEN
   (SELECT s.participant_id FROM tf_runtime_scope.tf_profile_sessions s WHERE s.session_hash=substr(p_access,4) AND s.expires_at>clock_timestamp() AND tf_runtime_scope.tf_profile_connect_account(s.participant_id))
 ELSE (SELECT p.id FROM public.tf_participants p WHERE p.recovery_hash=p_access AND p_access ~ '^[0-9a-f]{64}
$$;
CREATE OR REPLACE FUNCTION tf_runtime_scope.tf_profile_pair_issue(p_access text,p_code text) RETURNS timestamptz
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
DECLARE v_id integer; v_exp timestamptz;
BEGIN
 IF p_code IS NULL OR p_code !~ '^[0-9a-f]{64}$' THEN RETURN NULL; END IF;
 v_id:=tf_runtime_scope.tf_profile_access_id(p_access);
 IF v_id IS NULL THEN RETURN NULL; END IF;
 PERFORM 1 FROM public.tf_participants WHERE id=v_id FOR UPDATE;
 IF tf_runtime_scope.tf_profile_access_id(p_access) IS DISTINCT FROM v_id THEN RETURN NULL; END IF;
 v_exp:=clock_timestamp()+interval '5 minutes';
 INSERT INTO tf_runtime_scope.tf_profile_pair_codes(participant_id,code_hash,expires_at) VALUES(v_id,p_code,v_exp)
 ON CONFLICT(participant_id) DO UPDATE SET code_hash=EXCLUDED.code_hash,expires_at=EXCLUDED.expires_at;
 RETURN v_exp;
END $$;
CREATE OR REPLACE FUNCTION tf_runtime_scope.tf_profile_pair_redeem(p_code text,p_session text) RETURNS integer
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
DECLARE v_id integer; v_consumed integer;
BEGIN
 IF p_code IS NULL OR p_session IS NULL OR p_code !~ '^[0-9a-f]{64}$' OR p_session !~ '^[0-9a-f]{64}$' THEN RETURN NULL; END IF;
 SELECT participant_id INTO v_id FROM tf_runtime_scope.tf_profile_pair_codes WHERE code_hash=p_code AND expires_at>clock_timestamp();
 IF v_id IS NULL THEN RETURN NULL; END IF;
 PERFORM 1 FROM public.tf_participants WHERE id=v_id FOR UPDATE;
 -- A single row lock serializes issue, redeem and revoke; DELETE RETURNING consumes only once.
 IF NOT tf_runtime_scope.tf_profile_connect_account(v_id) THEN RETURN NULL; END IF;
 IF (SELECT count(*) FROM tf_runtime_scope.tf_profile_sessions WHERE participant_id=v_id AND expires_at>clock_timestamp())>=10 THEN RETURN NULL; END IF;
 DELETE FROM tf_runtime_scope.tf_profile_pair_codes WHERE participant_id=v_id AND code_hash=p_code AND expires_at>clock_timestamp() RETURNING participant_id INTO v_consumed;
 IF v_consumed IS NULL THEN RETURN NULL; END IF;
 DELETE FROM tf_runtime_scope.tf_profile_sessions WHERE participant_id=v_id AND expires_at<=clock_timestamp();
 INSERT INTO tf_runtime_scope.tf_profile_sessions(session_hash,participant_id,expires_at) VALUES(p_session,v_id,clock_timestamp()+interval '90 days');
 RETURN v_id;
END $$;
CREATE OR REPLACE FUNCTION tf_runtime_scope.tf_profile_pair_cancel(p_access text,p_code text) RETURNS void
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
DECLARE v_id integer;
BEGIN
 v_id:=tf_runtime_scope.tf_profile_access_id(p_access);
 IF v_id IS NULL THEN RETURN; END IF;
 PERFORM 1 FROM public.tf_participants WHERE id=v_id FOR UPDATE;
 IF tf_runtime_scope.tf_profile_access_id(p_access) IS DISTINCT FROM v_id THEN RETURN; END IF;
 DELETE FROM tf_runtime_scope.tf_profile_pair_codes WHERE participant_id=v_id AND code_hash=p_code;
END $$;
CREATE OR REPLACE FUNCTION tf_runtime_scope.tf_profile_pair_revoke_all(p_root text) RETURNS boolean
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
DECLARE v_id integer;
BEGIN
 IF p_root IS NULL OR p_root !~ '^[0-9a-f]{64}$' THEN RETURN false; END IF;
 SELECT id INTO v_id FROM public.tf_participants WHERE recovery_hash=p_root FOR UPDATE;
 IF v_id IS NULL THEN RETURN false; END IF;
 DELETE FROM tf_runtime_scope.tf_profile_pair_codes WHERE participant_id=v_id;
 DELETE FROM tf_runtime_scope.tf_profile_sessions WHERE participant_id=v_id;
 RETURN true;
END $$;
CREATE OR REPLACE FUNCTION tf_runtime_scope.tf_profile_session_disconnect(p_access text) RETURNS void
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
DECLARE v_id integer;
BEGIN
 IF p_access IS NULL OR p_access !~ '^s1:[0-9a-f]{64}$' THEN RETURN; END IF;
 v_id:=tf_runtime_scope.tf_profile_access_id(p_access);
 IF v_id IS NULL THEN RETURN; END IF;
 PERFORM 1 FROM public.tf_participants WHERE id=v_id FOR UPDATE;
 IF tf_runtime_scope.tf_profile_access_id(p_access) IS DISTINCT FROM v_id THEN RETURN; END IF;
 DELETE FROM tf_runtime_scope.tf_profile_sessions WHERE participant_id=v_id AND session_hash=substr(p_access,4);
 -- Conservatively cancel outstanding pair code for this profile on disconnect.
 DELETE FROM tf_runtime_scope.tf_profile_pair_codes WHERE participant_id=v_id;
END $$;
REVOKE ALL ON TABLE tf_runtime_scope.tf_profile_pair_codes,tf_runtime_scope.tf_profile_sessions FROM PUBLIC,tf_owner_pilot_app;
REVOKE ALL ON FUNCTION tf_runtime_scope.tf_profile_access_id(text),tf_runtime_scope.tf_profile_pair_issue(text,text),tf_runtime_scope.tf_profile_pair_redeem(text,text),tf_runtime_scope.tf_profile_pair_cancel(text,text),tf_runtime_scope.tf_profile_pair_revoke_all(text),tf_runtime_scope.tf_profile_session_disconnect(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION tf_runtime_scope.tf_profile_access_id(text),tf_runtime_scope.tf_profile_pair_issue(text,text),tf_runtime_scope.tf_profile_pair_redeem(text,text),tf_runtime_scope.tf_profile_pair_cancel(text,text),tf_runtime_scope.tf_profile_pair_revoke_all(text),tf_runtime_scope.tf_profile_session_disconnect(text) TO tf_owner_pilot_app;
 AND tf_runtime_scope.tf_profile_connect_account(p.id)) END
$$;
CREATE OR REPLACE FUNCTION tf_runtime_scope.tf_profile_pair_issue(p_access text,p_code text) RETURNS timestamptz
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
DECLARE v_id integer; v_exp timestamptz;
BEGIN
 IF p_code IS NULL OR p_code !~ '^[0-9a-f]{64}$' THEN RETURN NULL; END IF;
 v_id:=tf_runtime_scope.tf_profile_access_id(p_access);
 IF v_id IS NULL THEN RETURN NULL; END IF;
 PERFORM 1 FROM public.tf_participants WHERE id=v_id FOR UPDATE;
 IF tf_runtime_scope.tf_profile_access_id(p_access) IS DISTINCT FROM v_id THEN RETURN NULL; END IF;
 v_exp:=clock_timestamp()+interval '5 minutes';
 INSERT INTO tf_runtime_scope.tf_profile_pair_codes(participant_id,code_hash,expires_at) VALUES(v_id,p_code,v_exp)
 ON CONFLICT(participant_id) DO UPDATE SET code_hash=EXCLUDED.code_hash,expires_at=EXCLUDED.expires_at;
 RETURN v_exp;
END $$;
CREATE OR REPLACE FUNCTION tf_runtime_scope.tf_profile_pair_redeem(p_code text,p_session text) RETURNS integer
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
DECLARE v_id integer; v_consumed integer;
BEGIN
 IF p_code IS NULL OR p_session IS NULL OR p_code !~ '^[0-9a-f]{64}$' OR p_session !~ '^[0-9a-f]{64}$' THEN RETURN NULL; END IF;
 SELECT participant_id INTO v_id FROM tf_runtime_scope.tf_profile_pair_codes WHERE code_hash=p_code AND expires_at>clock_timestamp();
 IF v_id IS NULL THEN RETURN NULL; END IF;
 PERFORM 1 FROM public.tf_participants WHERE id=v_id FOR UPDATE;
 -- A single row lock serializes issue, redeem and revoke; DELETE RETURNING consumes only once.
 IF (SELECT count(*) FROM tf_runtime_scope.tf_profile_sessions WHERE participant_id=v_id AND expires_at>clock_timestamp())>=10 THEN RETURN NULL; END IF;
 DELETE FROM tf_runtime_scope.tf_profile_pair_codes WHERE participant_id=v_id AND code_hash=p_code AND expires_at>clock_timestamp() RETURNING participant_id INTO v_consumed;
 IF v_consumed IS NULL THEN RETURN NULL; END IF;
 DELETE FROM tf_runtime_scope.tf_profile_sessions WHERE participant_id=v_id AND expires_at<=clock_timestamp();
 INSERT INTO tf_runtime_scope.tf_profile_sessions(session_hash,participant_id,expires_at) VALUES(p_session,v_id,clock_timestamp()+interval '90 days');
 RETURN v_id;
END $$;
CREATE OR REPLACE FUNCTION tf_runtime_scope.tf_profile_pair_cancel(p_access text,p_code text) RETURNS void
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
DECLARE v_id integer;
BEGIN
 v_id:=tf_runtime_scope.tf_profile_access_id(p_access);
 IF v_id IS NULL THEN RETURN; END IF;
 PERFORM 1 FROM public.tf_participants WHERE id=v_id FOR UPDATE;
 IF tf_runtime_scope.tf_profile_access_id(p_access) IS DISTINCT FROM v_id THEN RETURN; END IF;
 DELETE FROM tf_runtime_scope.tf_profile_pair_codes WHERE participant_id=v_id AND code_hash=p_code;
END $$;
CREATE OR REPLACE FUNCTION tf_runtime_scope.tf_profile_pair_revoke_all(p_root text) RETURNS boolean
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
DECLARE v_id integer;
BEGIN
 IF p_root IS NULL OR p_root !~ '^[0-9a-f]{64}$' THEN RETURN false; END IF;
 SELECT id INTO v_id FROM public.tf_participants WHERE recovery_hash=p_root FOR UPDATE;
 IF v_id IS NULL THEN RETURN false; END IF;
 DELETE FROM tf_runtime_scope.tf_profile_pair_codes WHERE participant_id=v_id;
 DELETE FROM tf_runtime_scope.tf_profile_sessions WHERE participant_id=v_id;
 RETURN true;
END $$;
CREATE OR REPLACE FUNCTION tf_runtime_scope.tf_profile_session_disconnect(p_access text) RETURNS void
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
DECLARE v_id integer;
BEGIN
 IF p_access IS NULL OR p_access !~ '^s1:[0-9a-f]{64}$' THEN RETURN; END IF;
 v_id:=tf_runtime_scope.tf_profile_access_id(p_access);
 IF v_id IS NULL THEN RETURN; END IF;
 PERFORM 1 FROM public.tf_participants WHERE id=v_id FOR UPDATE;
 IF tf_runtime_scope.tf_profile_access_id(p_access) IS DISTINCT FROM v_id THEN RETURN; END IF;
 DELETE FROM tf_runtime_scope.tf_profile_sessions WHERE participant_id=v_id AND session_hash=substr(p_access,4);
 -- Conservatively cancel outstanding pair code for this profile on disconnect.
 DELETE FROM tf_runtime_scope.tf_profile_pair_codes WHERE participant_id=v_id;
END $$;
REVOKE ALL ON TABLE tf_runtime_scope.tf_profile_pair_codes,tf_runtime_scope.tf_profile_sessions FROM PUBLIC,tf_owner_pilot_app;
REVOKE ALL ON FUNCTION tf_runtime_scope.tf_profile_access_id(text),tf_runtime_scope.tf_profile_pair_issue(text,text),tf_runtime_scope.tf_profile_pair_redeem(text,text),tf_runtime_scope.tf_profile_pair_cancel(text,text),tf_runtime_scope.tf_profile_pair_revoke_all(text),tf_runtime_scope.tf_profile_session_disconnect(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION tf_runtime_scope.tf_profile_access_id(text),tf_runtime_scope.tf_profile_pair_issue(text,text),tf_runtime_scope.tf_profile_pair_redeem(text,text),tf_runtime_scope.tf_profile_pair_cancel(text,text),tf_runtime_scope.tf_profile_pair_revoke_all(text),tf_runtime_scope.tf_profile_session_disconnect(text) TO tf_owner_pilot_app;

CREATE FUNCTION tf_runtime_scope.tf_profile_session_root(p_access text) RETURNS text
LANGUAGE sql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
 SELECT p.recovery_hash FROM public.tf_participants p WHERE p_access ~ '^s1:[0-9a-f]{64}$' AND p.id=tf_runtime_scope.tf_profile_access_id(p_access)
$$;
REVOKE ALL ON FUNCTION tf_runtime_scope.tf_profile_session_root(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION tf_runtime_scope.tf_profile_session_root(text) TO tf_owner_pilot_app;

COMMIT;
