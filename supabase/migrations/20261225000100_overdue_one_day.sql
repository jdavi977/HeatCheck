-- Overdue lasts one day: the day after the deadline, which is always the first day of the next
-- period. Before, a weekly or monthly action whose previous period was missed stayed overdue for
-- the whole current period. Daily actions are unchanged, since their current period is today.
--
-- This only changes what get_today_actions reports (so what the Tasks and Home pages show).
-- Completions for older periods are not blocked in the database.
--
-- It also returns due_date, the last day of the current period, worked out by
-- private.action_period_end. The Tasks page showed the end of the calendar month as a monthly
-- action's due date, but monthly periods run from the action's own start date. A new column
-- changes the return type, so the function is dropped and created again, with its grants.
--
-- Otherwise this is 20261224000100_today_actions_start_date_periods.sql, with today kept as a
-- column of the periods step so the final select can compare against it.
--
-- For each action of the goal it returns the period the action is in now and the one before,
-- whether it is done this period, whether the previous period was missed, and when the current
-- period is due. It runs as the caller (no SECURITY DEFINER), so row-level security still
-- applies.
DROP FUNCTION public.get_today_actions (uuid);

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
    overdue         boolean,
    due_date        date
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

  -- 2. The goal's active actions, each with the start of its current and previous period,
  --    counted from the action's start_date.
  periods as (
    select
      a.id,
      a.title,
      a.frequency,
      a.difficulty,
      a.start_date,
      t.d as today,
      p.title as pillar_title,
      cur.current_period,
      private.action_period_end(a.id, t.d) as due_date,
      case
        when cur.current_period > a.start_date
          then private.action_period_start(a.id, cur.current_period - 1)
        else cur.current_period
      end as previous_period
    from public.actions a
    join public.pillars p on p.id = a.pillar_id
    cross join today t
    cross join lateral (
      select private.action_period_start(a.id, t.d) as current_period
    ) cur
    where p.goal_id = p_goal_id
      and a.start_date <= t.d                        -- not started yet: leave it out
      and (a.end_date is null or a.end_date > t.d)   -- removed: leave it out
  )

  -- 3. Done: a completion exists for the current period.
  --    Overdue: today is the day after the previous period's deadline (the first day of this
  --    period), the action had started before this period, and the previous one has no
  --    completion.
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
    x.current_period = x.today
      and x.current_period > x.start_date
      and not exists (
        select 1
        from public.action_completion c
        where c.action_id = x.id
          and c.period_start = x.previous_period
      ) as overdue,
    x.due_date
  from periods x;
$function$;

REVOKE ALL ON FUNCTION public.get_today_actions (uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_today_actions (uuid) TO authenticated;
