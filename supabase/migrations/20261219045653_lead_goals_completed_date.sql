-- A goal ends on a day, matching start_date; the time of day is never shown.
-- Existing values keep their calendar day in the database's time zone (UTC).
ALTER TABLE public.lead_goals
  ALTER COLUMN completed_at TYPE date USING completed_at::date;
