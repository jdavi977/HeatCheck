-- Ownership lives only on lead_goals.user_id. Pillars and actions inherit it through
-- goal_id and pillar_id: their RLS policies already check it with private.owns_goal and
-- private.owns_pillar. Their own user_id columns were unused and could disagree with the goal.
ALTER TABLE public.pillars
  DROP COLUMN user_id;

ALTER TABLE public.actions
  DROP COLUMN user_id;
