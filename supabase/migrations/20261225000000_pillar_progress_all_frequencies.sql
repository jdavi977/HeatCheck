-- The pillar heatmap counts every action due on a day, not only daily ones.
--
-- An action is due on the last day of each of its periods: every day for a daily action, the
-- day before the next period starts for a weekly or monthly one. This is the same deadline the
-- Tasks page shows for an overdue action ("was due ..."). A completion counts toward that day
-- whenever it was checked off during the period, or caught up later from the Tasks page.
--
-- "Today" is taken from the time zone of the profile that owns the pillar, not the viewer's.


-- The last day of the action's period that contains p_date: the day the action is due. The
-- counterpart of private.action_period_start, and like it raises for a date before the start.
CREATE OR REPLACE FUNCTION private.action_period_end(
  p_action_id uuid,
  p_date date
)
RETURNS date
LANGUAGE plpgsql
STABLE
SET search_path TO ''
AS $function$
DECLARE
  v_frequency public.frequency;
  v_period_start date;
BEGIN
  SELECT a.frequency
  INTO v_frequency
  FROM public.actions a
  WHERE a.id = p_action_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Action % does not exist', p_action_id;
  END IF;

  v_period_start := private.action_period_start(p_action_id, p_date);

  IF v_frequency = 'daily' THEN
    RETURN v_period_start;
  ELSIF v_frequency = 'weekly' THEN
    RETURN v_period_start + 6;
  END IF;

  -- A monthly period lasts 28 to 31 days, so 31 days after this one starts always falls in the
  -- next one. The day before that starts is this period's last day.
  RETURN private.action_period_start(p_action_id, v_period_start + 31) - 1;
END;
$function$;

REVOKE ALL ON FUNCTION private.action_period_end(uuid, date) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.action_period_end(uuid, date) TO authenticated;


-- True when p_date is the last day of one of the action's periods, so the action is due that
-- day. False before the action starts. Removal (end_date) is left to the caller.
CREATE OR REPLACE FUNCTION private.is_period_end(
  p_action_id uuid,
  p_date date
)
RETURNS boolean
LANGUAGE plpgsql
STABLE
SET search_path TO ''
AS $function$
DECLARE
  v_start_date date;
BEGIN
  SELECT a.start_date
  INTO v_start_date
  FROM public.actions a
  WHERE a.id = p_action_id;

  -- Checked first, because action_period_end raises for a date before the start date.
  IF NOT FOUND OR p_date < v_start_date THEN
    RETURN false;
  END IF;

  RETURN private.action_period_end(p_action_id, p_date) = p_date;
END;
$function$;

REVOKE ALL ON FUNCTION private.is_period_end(uuid, date) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.is_period_end(uuid, date) TO authenticated;


-- One row per calendar day for a pillar's heatmap: how many of the pillar's actions were due
-- that day (expected) and how many of those were completed for the period that ended that day
-- (done). An action counts from its start_date up to the day before its end_date, so removing
-- it keeps its history but stops it counting from then on. Days run from the start of the window
-- up to today in the pillar owner's time zone. The arguments and returned columns are unchanged,
-- so CREATE OR REPLACE keeps the existing grants.
--
-- It runs as the caller (no SECURITY DEFINER), so row-level security still applies.
CREATE OR REPLACE FUNCTION public.get_pillar_daily_progress (
  p_pillar_id uuid,
  p_weeks integer DEFAULT NULL
)
  RETURNS TABLE (
    day      date,
    expected integer,
    done     integer
  )
  LANGUAGE sql
  STABLE
  SET search_path TO ''
  AS $function$
  with params as (
    -- "Today" where the pillar's owner lives.
    select (now() at time zone coalesce(
             (select pr.timezone
                from public.pillars p
                join public.lead_goals g on g.id = p.goal_id
                join public.profiles pr on pr.id = g.user_id
               where p.id = p_pillar_id),
             'UTC'
           ))::date as today
  ),
  bounds as (
    -- Start of the window, always snapped back to a Sunday (extract(dow) is 0 for Sunday) so
    -- heatmap columns line up as weeks.
    --   p_weeks given : Sunday (p_weeks - 1) weeks ago
    --   p_weeks null  : Sunday on or before the earliest start_date of the pillar's actions
    --                   (this week's Sunday if it has none)
    select
      today,
      case
        when p_weeks is not null then
          today - extract(dow from today)::int - (p_weeks - 1) * 7
        else
          coalesce(
            (select min(a.start_date) - extract(dow from min(a.start_date))::int
               from public.actions a
              where a.pillar_id = p_pillar_id),
            today - extract(dow from today)::int
          )
      end as start_day
    from params
  ),
  calendar as (
    -- Cast to timestamp so the series isn't shifted by the session time zone.
    select gs::date as day
    from bounds,
         generate_series(start_day::timestamp, today::timestamp, interval '1 day') as gs
  ),
  due as (
    -- Each action due on each day, with the start of the period it is due for: the key its
    -- completion is stored under.
    select
      c.day,
      a.id as action_id,
      private.action_period_start(a.id, c.day) as period_start
    from calendar c
    join public.actions a
      on  a.pillar_id  = p_pillar_id
      and a.start_date <= c.day
      and (a.end_date is null or a.end_date > c.day)   -- removed: not expected from end_date on
      and private.is_period_end(a.id, c.day)
  )
  select
    c.day,
    -- count(distinct ...) of a right-side column: 0 on days with no match, and immune to
    -- duplicate completion rows.
    count(distinct d.action_id)::int  as expected,
    count(distinct ac.action_id)::int as done
  from calendar c
  left join due d
    on d.day = c.day
  left join public.action_completion ac
    on  ac.action_id    = d.action_id
    and ac.period_start = d.period_start
  group by c.day
  order by c.day;
$function$;
