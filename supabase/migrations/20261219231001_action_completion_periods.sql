-- A completion now records the period it counts for: the day, week (starting Monday) or month,
-- in the user's time zone. One row means the action is done for that period; unmarking deletes
-- the row. completed_at keeps the moment it was ticked, which can fall in a later period when
-- an overdue action is finished late.

-- A row's existence means done, so rows saying "not done" carry nothing.
DELETE FROM public.action_completion
WHERE completion = false
  OR completed_at IS NULL;

ALTER TABLE public.action_completion
  DROP COLUMN completion,
  ADD COLUMN period_start date;

-- Existing rows: the period that contains completed_at, in the owner's time zone.
UPDATE public.action_completion c
SET period_start = date_trunc(
    case a.frequency when 'daily' then 'day' when 'weekly' then 'week' else 'month' end,
    c.completed_at at time zone coalesce(pr.timezone, 'America/Toronto')
  )::date
FROM public.actions a
JOIN public.pillars p ON p.id = a.pillar_id
JOIN public.lead_goals g ON g.id = p.goal_id
LEFT JOIN public.profiles pr ON pr.id = g.user_id
WHERE a.id = c.action_id;

-- Keep the earliest completion when one period was completed more than once.
DELETE FROM public.action_completion c
USING public.action_completion earlier
WHERE earlier.action_id = c.action_id
  AND earlier.period_start = c.period_start
  AND (earlier.completed_at, earlier.id) < (c.completed_at, c.id);

ALTER TABLE public.action_completion
  ALTER COLUMN period_start SET NOT NULL,
  ALTER COLUMN completed_at SET NOT NULL,
  ALTER COLUMN completed_at SET DEFAULT now(),
  ADD CONSTRAINT action_completion_once_per_period UNIQUE (action_id, period_start);

-- The unique index starts with action_id, so it serves lookups by action as well.
DROP INDEX public.action_completion_action_id_idx;

-- Moves period_start to the first day of its period, so a weekly action completed with any
-- date in the week still lands on that week's Monday and the unique constraint holds.
CREATE FUNCTION private.align_completion_period ()
  RETURNS trigger
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO ''
  AS $function$
begin
  select date_trunc(
      case a.frequency when 'daily' then 'day' when 'weekly' then 'week' else 'month' end,
      new.period_start
    )::date
  into new.period_start
  from public.actions a
  where a.id = new.action_id;

  return new;
end;
$function$;

CREATE TRIGGER action_completion_align_period
  BEFORE INSERT OR UPDATE OF action_id, period_start ON public.action_completion
  FOR EACH ROW
  EXECUTE FUNCTION private.align_completion_period ();
