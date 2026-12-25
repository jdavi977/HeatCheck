-- Adds get_pillar_daily_progress to the repo. The function was created on the remote database
-- outside of migrations, so a fresh local or CI database did not have it. The body matches the
-- remote copy as of 2026-12-24, plus one fix: an action counts only up to the day before its
-- end_date. Before, a removed action (20261222215017_soft_delete_end_date.sql) stayed expected on
-- every later day, so those days could never be complete and the pillar's streak stayed at 0.
--
-- One row per calendar day for a pillar's heatmap: how many of the pillar's daily actions
-- applied that day (expected) and how many of them were completed (done). Only daily actions
-- count. An action applies from its start_date up to the day before its end_date, so removing it
-- keeps its history but stops it counting from then on. Days run from the start of the window up
-- to today, in the caller's time zone.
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
    -- "Today" in the user's own time zone, not the server's.
    select (now() at time zone coalesce(
             (select pr.timezone from public.profiles pr where pr.id = auth.uid()),
             'UTC'
           ))::date as today
  ),
  bounds as (
    -- Start of the window, always snapped back to a Sunday (extract(dow) is 0 for Sunday) so
    -- heatmap columns line up as weeks.
    --   p_weeks given : Sunday (p_weeks - 1) weeks ago
    --   p_weeks null  : Sunday on or before the earliest start_date of the pillar's daily
    --                   actions (this week's Sunday if it has none)
    select
      today,
      case
        when p_weeks is not null then
          today - extract(dow from today)::int - (p_weeks - 1) * 7
        else
          coalesce(
            (select min(a.start_date) - extract(dow from min(a.start_date))::int
               from public.actions a
              where a.pillar_id = p_pillar_id
                and a.frequency = 'daily'),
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
  )
  select
    c.day,
    -- count(distinct ...) of a right-side column: 0 on days with no match, and immune to
    -- duplicate completion rows.
    count(distinct a.id)::int         as expected,
    count(distinct ac.action_id)::int as done
  from calendar c
  left join public.actions a
    on  a.pillar_id  = p_pillar_id
    and a.frequency  = 'daily'
    and a.start_date <= c.day
    and (a.end_date is null or a.end_date > c.day)   -- removed: not expected from end_date on
  left join public.action_completion ac
    on  ac.action_id    = a.id
    and ac.period_start = c.day
  group by c.day
  order by c.day;
$function$;
