-- Pillars without daily actions are shown in weeks or months instead of days: day by day, most of
-- their squares are days when nothing was due.

-- How often the pillar's most frequent action repeats. Actions that are removed or have not
-- started only decide it when there is nothing else to go by.
CREATE FUNCTION private.pillar_frequency (p_pillar_id uuid, p_today date)
  RETURNS public.frequency
  LANGUAGE sql
  STABLE
  SET search_path TO ''
  AS $function$
  -- The enum is declared daily, weekly, monthly, so min() is the most frequent.
  select coalesce(
    min(a.frequency) filter (where a.end_date is null and a.start_date <= p_today),
    min(a.frequency) filter (where a.end_date is null),
    min(a.frequency),
    'daily'
  )
  from public.actions a
  where a.pillar_id = p_pillar_id;
$function$;

REVOKE ALL ON FUNCTION private.pillar_frequency (uuid, date) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.pillar_frequency (uuid, date) TO authenticated;


-- A pillar's progress per day, week or month, whichever its most frequent action repeats by: how
-- many action periods were due in each (expected) and how many of those were completed (done).
-- periods_ago is 0 for the current one. There is a row for every period since the first due date,
-- also when nothing was due in it, and none if no action has started.
--
-- The current week or month holds every action's current period, though it may be due later. So a
-- weekly action fills it as soon as it is done, not on the day it is due. Earlier weeks and
-- months follow on from there: they are counted back from today, not calendar weeks or months.
--
-- As in get_pillar_daily_progress, "today" is the pillar owner's, a removed action counts up to
-- the day before its end_date, and it runs as the caller, so row-level security still applies.
CREATE FUNCTION public.get_pillar_periods (p_pillar_id uuid)
  RETURNS TABLE (
    frequency   public.frequency,
    periods_ago integer,
    expected    integer,
    done        integer
  )
  LANGUAGE sql
  STABLE
  SET search_path TO ''
  AS $function$
  with today as (
    select (now() at time zone pr.timezone)::date as today
    from public.pillars p
    join public.lead_goals g on g.id = p.goal_id
    join public.profiles pr on pr.id = g.user_id
    where p.id = p_pillar_id
  ),
  params as (
    select today, private.pillar_frequency(p_pillar_id, today) as frequency from today
  ),
  action_periods as (
    -- Every period of every action up to its current one, by the rules of
    -- private.action_period_start. due is the period's last day.
    select
      a.id as action_id,
      a.frequency,
      a.end_date,
      s.period_start,
      s.next_start - 1 as due,
      n,
      max(n) over (partition by a.id) as current_n
    from params
    join public.actions a on a.pillar_id = p_pillar_id and a.start_date <= today
    cross join lateral generate_series(0, case a.frequency
      when 'daily' then today - a.start_date
      when 'weekly' then (today - a.start_date) / 7
      else (extract(year from today) - extract(year from a.start_date))::int * 12
         + (extract(month from today) - extract(month from a.start_date))::int
    end) as n
    cross join lateral (
      select
        case a.frequency
          when 'daily' then a.start_date + n
          when 'weekly' then a.start_date + n * 7
          else (a.start_date + make_interval(months => n))::date
        end as period_start,
        case a.frequency
          when 'daily' then a.start_date + n + 1
          when 'weekly' then a.start_date + (n + 1) * 7
          else (a.start_date + make_interval(months => n + 1))::date
        end as next_start
    ) s
    where s.period_start <= today
  ),
  placed as (
    select
      ap.action_id,
      ap.period_start,
      case params.frequency
        when 'daily' then params.today - ap.due
        -- 0 is due today to 6 days from now, 1 is the 7 days before today, and so on.
        when 'weekly' then -floor((ap.due - params.today) / 7.0)::int
        else case
          when ap.frequency = 'monthly' then ap.current_n - ap.n
          -- A removed daily or weekly action: whole months since it was due, rounded up.
          else (
            select extract(year from x)::int * 12 + extract(month from x)::int
                 + (extract(day from x) > 0)::int
            from age(params.today, ap.due) as x
          )
        end
      end as periods_ago
    from action_periods ap
    cross join params
    where ap.end_date is null or ap.end_date > ap.due
  ),
  totals as (
    select
      pl.periods_ago,
      count(*)::int as expected,
      count(ac.id)::int as done
    from placed pl
    left join public.action_completion ac
      on  ac.action_id    = pl.action_id
      and ac.period_start = pl.period_start
    where pl.periods_ago >= 0 -- not due until a later day or week
    group by pl.periods_ago
  )
  select params.frequency, ago, coalesce(t.expected, 0), coalesce(t.done, 0)
  from params
  cross join generate_series(0, (select max(totals.periods_ago) from totals)) as ago
  left join totals t on t.periods_ago = ago
  order by ago desc;
$function$;

REVOKE ALL ON FUNCTION public.get_pillar_periods (uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_pillar_periods (uuid) TO authenticated;


-- Same as before, plus each pillar's frequency and its get_pillar_periods as two more arrays,
-- oldest first. Dropped first because the returned columns change.
DROP FUNCTION public.get_friend_progress (uuid);

-- Returns nothing if the two are not friends (a pending request is not enough) or the friend has
-- no active goal. A goal with no current pillars is one row with a null pillar.
--
-- SECURITY DEFINER because RLS lets a user read only their own goals. That makes this function
-- the only thing deciding what friends see: the active goal's title, its pillars' titles, how
-- often they repeat, and counts per day and per period. Never the statement, past goals, removed
-- pillars or anything about single actions.
CREATE FUNCTION public.get_friend_progress (p_user_id uuid)
  RETURNS TABLE (
    goal_title       text,
    pillar_id        uuid,
    pillar_title     text,
    days             date[],
    expected         integer[],
    done             integer[],
    frequency        public.frequency,
    periods_expected integer[],
    periods_done     integer[]
  )
  LANGUAGE sql
  STABLE
  SECURITY DEFINER
  SET search_path TO ''
  AS $function$
  select
    g.title, p.id, p.title,
    h.days, h.expected, h.done,
    coalesce(t.frequency, 'daily'), t.expected, t.done
  from public.lead_goals g
  left join public.pillars p
    on  p.goal_id = g.id
    and p.end_date is null
  -- Empty arrays, not null, when no action has started and there is nothing to count yet.
  left join lateral (
    select
      coalesce(array_agg(d.day order by d.day), '{}')      as days,
      coalesce(array_agg(d.expected order by d.day), '{}') as expected,
      coalesce(array_agg(d.done order by d.day), '{}')     as done
    from public.get_pillar_daily_progress(p.id) d
  ) h on p.id is not null
  left join lateral (
    select
      min(x.frequency) as frequency,
      coalesce(array_agg(x.expected order by x.periods_ago desc), '{}') as expected,
      coalesce(array_agg(x.done order by x.periods_ago desc), '{}')     as done
    from public.get_pillar_periods(p.id) x
  ) t on p.id is not null
  where g.user_id = p_user_id
    and g.is_active
    and exists (
      select 1 from public.friendships f
      where f.accepted_at is not null
        and auth.uid() in (f.requester_id, f.addressee_id)
        and p_user_id in (f.requester_id, f.addressee_id)
        and p_user_id <> auth.uid()
    )
  order by p.title;
$function$;

REVOKE ALL ON FUNCTION public.get_friend_progress (uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_friend_progress (uuid) TO authenticated;
