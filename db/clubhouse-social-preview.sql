-- Isolated Preview only. Preserve legacy messages and routing constraints.
BEGIN;
CREATE TABLE tf_community.clubhouse_posts (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 club_id uuid NOT NULL REFERENCES tf_community.clubs(id),
 sender integer NOT NULL REFERENCES public.tf_participants(id),
 kind text NOT NULL CHECK(kind IN ('chat','announcement')),
 body text NOT NULL CHECK(char_length(body) BETWEEN 1 AND 1000),
 created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE INDEX clubhouse_posts_club ON tf_community.clubhouse_posts(club_id,created_at DESC,id);
CREATE INDEX clubhouse_posts_sender ON tf_community.clubhouse_posts(sender,created_at DESC);
CREATE TABLE tf_community.clubhouse_reports (
 post_id uuid NOT NULL REFERENCES tf_community.clubhouse_posts(id),
 reporter integer NOT NULL REFERENCES public.tf_participants(id),
 reason text NOT NULL CHECK(reason IN ('abuse','spam','unsafe','other')),
 created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(post_id,reporter)
);
REVOKE ALL ON tf_community.clubhouse_posts,tf_community.clubhouse_reports FROM PUBLIC;
GRANT SELECT,INSERT ON tf_community.clubhouse_posts TO tf_training_preview_app;
GRANT INSERT ON tf_community.clubhouse_reports TO tf_training_preview_app;
COMMIT;
