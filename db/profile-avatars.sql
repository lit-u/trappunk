-- Apply once after profile-preferences.sql, in a transaction.
-- Widen the existing check without changing any existing profile records.
-- Retired owl/fox/clay values remain readable; the new application no longer offers them.
ALTER TABLE public.tf_profile_preferences ADD CONSTRAINT tf_profile_preferences_avatar_allowed_v2 CHECK (avatar IN ('silhouette','punk','goth','emo','ghost','neon','diva','witch','rockabilly','grandpa','professor','alien','robot','vampire','owl','fox','clay'));
ALTER TABLE public.tf_profile_preferences DROP CONSTRAINT tf_profile_preferences_avatar_check;
