-- A user has exactly one active lead goal. Past goals stay in lead_goals, with their pillars and
-- actions, marked is_active = false. completed_at tells a finished goal from an abandoned one.

-- Every goal needs an owner. This fails if any row still has a null user_id: those rows are
-- invisible to everyone under RLS, so assign or delete them before running this.
ALTER TABLE public.lead_goals
  ALTER COLUMN user_id SET NOT NULL;

ALTER TABLE public.lead_goals
  ADD COLUMN is_active boolean NOT NULL DEFAULT true;

-- Existing rows: only each user's most recently started unfinished goal stays active.
UPDATE public.lead_goals g
SET is_active = false
WHERE g.completed_at IS NOT NULL
  OR g.id <> (
    select g2.id
    from public.lead_goals g2
    where g2.user_id = g.user_id
      and g2.completed_at is null
    order by g2.start_date desc nulls last, g2.id
    limit 1
  );

CREATE UNIQUE INDEX lead_goals_one_active_per_user
  ON public.lead_goals (user_id)
  WHERE is_active;

-- Creating a goal now retires the current one first. The partial index can't be deferred,
-- so the old goal must be deactivated before the new one is inserted.
CREATE OR REPLACE FUNCTION public.goal_creation (
  l_title     text,
  l_statement text,
  l_start     date,
  p_titles    text[]
)
  RETURNS uuid
  LANGUAGE plpgsql
  SET search_path TO ''
  AS $function$
declare
  new_goal_id uuid;
begin
  if p_titles is null
    or cardinality(p_titles) != 8
    or exists (select 1 from unnest(p_titles) as title where nullif(trim(title), '') is null)
  then
    raise exception 'Exactly 8 non-empty pillar titles are required';
  end if;

  update public.lead_goals
  set is_active = false
  where user_id = (select auth.uid())
    and is_active;

  insert into public.lead_goals (title, center_statement, start_date)
  values (l_title, l_statement, l_start)
  returning id into new_goal_id;

  insert into public.pillars (goal_id, title)
  select new_goal_id, trim(title)
  from unnest(p_titles) as title;

  return new_goal_id;
end;
$function$;
