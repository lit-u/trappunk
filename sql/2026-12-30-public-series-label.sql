-- Separate consent marker behind the existing public-profile checkbox.
ALTER TABLE public.tf_profile_preferences ADD COLUMN IF NOT EXISTS share_series_label boolean NOT NULL DEFAULT false;
GRANT SELECT (share_series_label), INSERT (share_series_label), UPDATE (share_series_label) ON public.tf_profile_preferences TO tf_owner_pilot_app;
