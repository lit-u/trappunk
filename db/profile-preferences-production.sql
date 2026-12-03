-- Additive migration after participants.sql and result-receipts.sql.
CREATE TABLE IF NOT EXISTS public.tf_profile_preferences (
  participant_id integer PRIMARY KEY REFERENCES public.tf_participants(id),
  handle text UNIQUE CHECK (handle IS NULL OR handle ~ '^[a-z0-9][a-z0-9_-]{2,23}$'),
  is_public boolean NOT NULL DEFAULT false CHECK (NOT is_public OR handle IS NOT NULL),
  skin text NOT NULL DEFAULT 'play' CHECK (skin IN ('master','pro','fan','funny','play')),
  avatar text NOT NULL DEFAULT 'silhouette' CHECK (avatar IN ('silhouette','punk','goth','emo','ghost','neon','diva','witch','rockabilly','grandpa','professor','alien','robot','vampire','owl','fox','clay')),
  updated_at timestamptz NOT NULL DEFAULT now()
);
