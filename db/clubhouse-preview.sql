-- Isolated Preview only. Clubhouse management, no messaging/legacy feature activation.
BEGIN;
ALTER TABLE tf_community.clubs ADD COLUMN founder_id integer REFERENCES public.tf_participants(id),
 ADD COLUMN emblem text NOT NULL DEFAULT 'clay' CHECK(emblem IN ('clay','fox','owl','rocket','wave','bolt','crown','star')),
 ADD COLUMN theme text NOT NULL DEFAULT 'violet' CHECK(theme IN ('violet','ocean','forest','sunset'));
ALTER TABLE tf_community.teams ADD COLUMN emblem text NOT NULL DEFAULT 'bolt' CHECK(emblem IN ('clay','fox','owl','rocket','wave','bolt','crown','star')),
 ADD COLUMN theme text NOT NULL DEFAULT 'ocean' CHECK(theme IN ('violet','ocean','forest','sunset'));
CREATE TABLE tf_community.device_owners(
 device text PRIMARY KEY REFERENCES public.tf_result_devices(device),
 participant_id integer NOT NULL REFERENCES public.tf_participants(id),
 verified_at timestamptz NOT NULL DEFAULT now(), revoked_at timestamptz,
 CHECK(revoked_at IS NULL OR revoked_at>=verified_at)
);
CREATE INDEX clubhouse_device_owner ON tf_community.device_owners(participant_id) WHERE revoked_at IS NULL;
CREATE UNIQUE INDEX clubhouse_founder_name ON tf_community.clubs(founder_id,lower(name)) WHERE state='active' AND founder_id IS NOT NULL;
REVOKE ALL ON tf_community.device_owners FROM PUBLIC,tf_training_preview_app;
CREATE FUNCTION tf_community.has_verified_device(p_participant integer) RETURNS boolean
 LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
 SELECT EXISTS(SELECT 1 FROM tf_community.device_owners o JOIN public.tf_result_devices d ON d.device=o.device
 WHERE o.participant_id=p_participant AND o.revoked_at IS NULL AND d.enabled AND d.school_id IS NULL
 AND EXISTS(SELECT 1 FROM public.tf_result_keys k WHERE k.device=d.device AND k.enabled))
 $$;
REVOKE ALL ON FUNCTION tf_community.has_verified_device(integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION tf_community.has_verified_device(integer) TO tf_training_preview_app;
GRANT UPDATE(name,label,city,country,emblem,theme,charts_public) ON tf_community.clubs TO tf_training_preview_app;
GRANT UPDATE(name,emblem,theme,charts_public) ON tf_community.teams TO tf_training_preview_app;
COMMIT;
