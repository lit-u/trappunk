-- One-time legacy registry repair; not for a fresh corrected registry. Run transaction after testing.
SET LOCAL lock_timeout='5s';
ALTER TABLE public.tf_participants ADD CONSTRAINT tf_participants_optional_serial_check CHECK (gun_serial IS NULL OR (owns_tfgun AND gun_serial ~ '^[0-9]{3}$'));
ALTER TABLE public.tf_participants DROP CONSTRAINT tf_participants_check;
