-- Additive; legacy public profiles retain their old visibility until renewed consent.
BEGIN;
ALTER TABLE public.tf_profile_preferences ADD COLUMN IF NOT EXISTS share_gallery boolean NOT NULL DEFAULT false;
GRANT SELECT (share_gallery), INSERT (share_gallery), UPDATE (share_gallery) ON public.tf_profile_preferences TO tf_owner_pilot_app;
CREATE OR REPLACE FUNCTION public.tf_clear_public_sports_consent()
RETURNS trigger LANGUAGE plpgsql SET search_path = pg_catalog, public AS $$
BEGIN
 IF NOT NEW.is_public THEN
  NEW.share_history := false; NEW.share_charts := false; NEW.share_gallery := false;
 ELSIF NEW.share_gallery THEN
  NEW.share_history := true; NEW.share_charts := true;
 END IF;
 RETURN NEW;
END;
$$;
CREATE OR REPLACE TRIGGER tf_clear_public_sports_consent
 BEFORE INSERT OR UPDATE OF is_public, share_history, share_charts, share_gallery ON public.tf_profile_preferences
 FOR EACH ROW EXECUTE FUNCTION public.tf_clear_public_sports_consent();
-- The runtime cannot read the private gallery tables. Expose only explicitly shared
-- resized JPEGs and captions, never photo IDs, owner IDs, timestamps or metadata.
CREATE OR REPLACE FUNCTION tf_gallery.public_photos(p_handle text)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
 SELECT coalesce(jsonb_agg(jsonb_build_object('caption',g.caption,'image',replace(encode(g.jpeg,'base64'),chr(10),'')) ORDER BY g.created_at DESC,g.id),'[]'::jsonb)
 FROM (
  SELECT a.caption,a.jpeg,a.created_at,a.id FROM tf_gallery.photos a
  JOIN tf_gallery.pilot_profiles b ON b.participant_id=a.participant_id AND b.active
  JOIN public.tf_profile_preferences p ON p.participant_id=a.participant_id AND p.is_public AND p.share_gallery
  JOIN public.tf_participants m ON m.id=p.participant_id
  WHERE p.handle=p_handle AND (
   (m.age_group IN ('18+','22+','60+') AND (m.age IS NULL OR m.age>=18))
   OR (m.age_group='15+' AND tf_community.youth_qr_allowed(m.recovery_hash))
  ) ORDER BY a.created_at DESC,a.id LIMIT 12
 ) g;
$$;
REVOKE ALL ON FUNCTION tf_gallery.public_photos(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION tf_gallery.public_photos(text) TO tf_owner_pilot_app;
-- Public roster requires the new full-profile consent and an accepted membership
-- in an actively listed club. Never return private profiles or participant IDs.
CREATE OR REPLACE FUNCTION tf_community.public_club_members(p_slug text,p_owner_hash text,p_qr boolean,p_youth boolean)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
 SELECT coalesce(jsonb_object_agg(x.slug,x.members),'{}'::jsonb)
 FROM (
  SELECT d->>'slug' AS slug,coalesce((
   SELECT jsonb_agg(jsonb_build_object('handle',p.handle) ORDER BY p.handle)
   FROM tf_community.clubs c
   JOIN tf_community.club_members m ON m.club_id=c.id AND m.state='accepted'
   JOIN public.tf_profile_preferences p ON p.participant_id=m.participant_id AND p.is_public AND p.share_gallery
   JOIN public.tf_participants u ON u.id=m.participant_id
   WHERE c.slug=d->>'slug' AND p.handle IS NOT NULL AND (
    (u.age_group IN ('18+','22+','60+') AND (u.age IS NULL OR u.age>=18) AND
      (u.recovery_hash=p_owner_hash OR (p_qr AND tf_community.qr_profile_allowed(u.recovery_hash))))
    OR (p_youth AND u.age_group='15+' AND tf_community.youth_qr_allowed(u.recovery_hash))
   )
  ),'[]'::jsonb) AS members
  FROM jsonb_array_elements(tf_community.club_directory_public(p_slug)) d
 ) x;
$$;
REVOKE ALL ON FUNCTION tf_community.public_club_members(text,text,boolean,boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION tf_community.public_club_members(text,text,boolean,boolean) TO tf_owner_pilot_app;
COMMIT;
