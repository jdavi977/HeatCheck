-- Everything the Today page needs for one goal, in one call.
--
-- For each action of the goal it returns the period the action is in now and the one before,
-- whether it is done this period, and whether the previous period was missed. "Today" is the
-- date in the goal owner's time zone (profiles.timezone), and periods start the same way
-- private.align_completion_period stores them: the day, that week's Monday, or the 1st of the
-- month. The page completes, uncompletes and catches up using current_period and
-- previous_period as returned here, so it never computes a period itself.
--
-- It runs as the caller (no SECURITY DEFINER), so row-level security still applies: a goal the
-- caller does not own returns no rows.
CREATE FUNCTION public.get_today_actions (p_goal_id uuid)
  RETURNS TABLE (
    id              uuid,
    title           text,
    frequency       public.frequency,
    difficulty      public.difficulty,
    pillar_title    text,
    current_period  date,
    previous_period date,
    done            boolean,
    overdue         boolean
  )
  LANGUAGE sql
  STABLE
  SET search_path TO ''
  AS $function$
  -- 1. Today's date where the goal's owner lives.
  with today as (
    select (now() at time zone pr.timezone)::date as d
    from public.lead_goals g
    join public.profiles pr on pr.id = g.user_id
    where g.id = p_goal_id
  ),

  -- 2. The goal's actions, each with the start of its current and previous period.
  --    The date is cast to timestamp so date_trunc ignores the server's (UTC) time zone.
  periods as (
    select
      a.id,
      a.title,
      a.frequency,
      a.difficulty,
      a.start_date,
      p.title as pillar_title,
      date_trunc(u.unit, t.d::timestamp)::date as current_period,
      (date_trunc(u.unit, t.d::timestamp) - ('1 ' || u.unit)::interval)::date as previous_period
    from public.actions a
    join public.pillars p on p.id = a.pillar_id
    cross join today t
    cross join lateral (
      select case a.frequency
        when 'daily'  then 'day'
        when 'weekly' then 'week'
        else 'month'
      end as unit
    ) u
    where p.goal_id = p_goal_id
  )

  -- 3. Done: a completion exists for the current period.
  --    Overdue: the action had started before this period, and the previous one has no completion.
  select
    x.id,
    x.title,
    x.frequency,
    x.difficulty,
    x.pillar_title,
    x.current_period,
    x.previous_period,
    exists (
      select 1
      from public.action_completion c
      where c.action_id = x.id
        and c.period_start = x.current_period
    ) as done,
    x.start_date < x.current_period
      and not exists (
        select 1
        from public.action_completion c
        where c.action_id = x.id
          and c.period_start = x.previous_period
      ) as overdue
  from periods x;
$function$;

-- Only signed-in users can call it.
REVOKE ALL ON FUNCTION public.get_today_actions (uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_today_actions (uuid) TO authenticated;
