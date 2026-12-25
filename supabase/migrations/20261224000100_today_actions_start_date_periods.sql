-- Restores start-date periods in get_today_actions, keeping the end_date filter.
--
-- 20261222213438_action_periods_from_start_date.sql made a weekly or monthly action's periods
-- start on its own start_date (private.action_period_start), and the completion trigger stores
-- period_start that way. 20261222215017_soft_delete_end_date.sql then replaced get_today_actions
-- with a copy of the older version, which starts weeks on Monday and months on the 1st. For an
-- action that did not start on a Monday or the 1st, the Today page then checked, undid and caught
-- up the wrong period, and the heatmap action strips counted the current period as closed.
--
-- This is the 20261222213438 version plus the end_date filter from 20261222215017: an action
-- whose end_date is today or earlier (in the owner's time zone) is left out. Ending a pillar ends
-- its actions, so this covers removed pillars too. The arguments and returned columns are the
-- same, so CREATE OR REPLACE keeps the existing grants.
--
-- For each action of the goal it returns the period the action is in now and the one before,
-- whether it is done this period, and whether the previous period was missed. It runs as the
-- caller (no SECURITY DEFINER), so row-level security still applies.
CREATE OR REPLACE FUNCTION public.get_today_actions (p_goal_id uuid)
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

  -- 2. The goal's active actions, each with the start of its current and previous period,
  --    counted from the action's start_date.
  periods as (
    select
      a.id,
      a.title,
      a.frequency,
      a.difficulty,
      a.start_date,
      p.title as pillar_title,
      cur.current_period,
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
    x.current_period > x.start_date
      and not exists (
        select 1
        from public.action_completion c
        where c.action_id = x.id
          and c.period_start = x.previous_period
      ) as overdue
  from periods x;
$function$;
