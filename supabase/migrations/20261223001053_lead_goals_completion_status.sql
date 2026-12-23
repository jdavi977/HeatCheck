-- How a finished goal went, chosen when the user finishes it from Home.
-- Null while the goal is active, and for goals that were stopped without being finished
-- (abandoned goals have no completed_at either).
CREATE TYPE public.goal_completion_status AS ENUM (
  'reached',
  'partly',
  'missed'
);

ALTER TABLE public.lead_goals
  ADD COLUMN completion_status public.goal_completion_status;

-- Only a finished goal can have a status. Goals finished before this column existed keep a
-- null status, since their outcome was never recorded.
ALTER TABLE public.lead_goals
  ADD CONSTRAINT lead_goals_completion_status_needs_completed_at
  CHECK (completion_status IS NULL OR completed_at IS NOT NULL);
