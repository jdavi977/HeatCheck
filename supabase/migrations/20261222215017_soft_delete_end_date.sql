-- Removing a pillar or action keeps its history.
--
-- Completions are kept for statistics, so a pillar or action that has any is not deleted when the
-- user removes it: it gets an end_date instead. end_date is the day it was removed, in the owner's
-- time zone. It is active from start_date up to the day before end_date, and hidden from end_date
-- on. Together with start_date, that tells stats which periods it was due in.
--
-- One with no completions holds no history, so removing it deletes it.
--
-- Use remove_action and remove_pillar to remove them: they choose between deleting and ending.

ALTER TABLE public.actions
  ADD COLUMN end_date date;

ALTER TABLE public.pillars
  ADD COLUMN end_date date;

-- Completions used to be deleted along with their action. Now deleting an action that has any
-- fails, so history can only go away on purpose.
ALTER TABLE public.action_completion
  DROP CONSTRAINT action_completion_action_id_fkey,
  ADD CONSTRAINT action_completion_action_id_fkey
    FOREIGN KEY (action_id) REFERENCES public.actions (id) ON DELETE RESTRICT;

-- Ending a pillar ends its actions on the same day. Actions that had already ended keep their
-- earlier end_date.
CREATE FUNCTION private.end_pillar_actions ()
  RETURNS trigger
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO ''
  AS $function$
begin
  update public.actions
  set end_date = new.end_date
  where pillar_id = new.id
    and end_date is null;

  return new;
end;
$function$;

CREATE TRIGGER pillars_end_actions
  AFTER UPDATE OF end_date ON public.pillars
  FOR EACH ROW
  WHEN (old.end_date IS NULL AND new.end_date IS NOT NULL)
  EXECUTE FUNCTION private.end_pillar_actions ();

-- Removes an action: deletes it if it was never completed, otherwise sets end_date to today in the
-- owner's time zone. Runs as the caller, so row-level security applies.
CREATE FUNCTION public.remove_action (p_action_id uuid)
  RETURNS void
  LANGUAGE plpgsql
  SET search_path TO ''
  AS $function$
declare
  v_today date;
begin
  select (now() at time zone pr.timezone)::date
  into v_today
  from public.actions a
  join public.pillars p on p.id = a.pillar_id
  join public.lead_goals g on g.id = p.goal_id
  join public.profiles pr on pr.id = g.user_id
  where a.id = p_action_id
    and a.end_date is null;

  if not found then
    raise exception 'Action not found or already removed';
  end if;

  if exists (select 1 from public.action_completion c where c.action_id = p_action_id) then
    update public.actions
    set end_date = v_today
    where id = p_action_id;
  else
    delete from public.actions
    where id = p_action_id;
  end if;
end;
$function$;

-- Removes a pillar. Its actions that were never completed are deleted. If any actions are left
-- (they have history), the pillar gets today's end_date and the trigger above ends those actions.
-- Otherwise the pillar is deleted too. A goal keeps at least one pillar, as goal_creation requires.
CREATE FUNCTION public.remove_pillar (p_pillar_id uuid)
  RETURNS void
  LANGUAGE plpgsql
  SET search_path TO ''
  AS $function$
declare
  v_goal_id uuid;
  v_today   date;
begin
  select p.goal_id, (now() at time zone pr.timezone)::date
  into v_goal_id, v_today
  from public.pillars p
  join public.lead_goals g on g.id = p.goal_id
  join public.profiles pr on pr.id = g.user_id
  where p.id = p_pillar_id
    and p.end_date is null;

  if not found then
    raise exception 'Pillar not found or already removed';
  end if;

  if not exists (
    select 1
    from public.pillars p
    where p.goal_id = v_goal_id
      and p.end_date is null
      and p.id <> p_pillar_id
  ) then
    raise exception 'A goal needs at least one pillar';
  end if;

  delete from public.actions a
  where a.pillar_id = p_pillar_id
    and not exists (select 1 from public.action_completion c where c.action_id = a.id);

  if exists (select 1 from public.actions a where a.pillar_id = p_pillar_id) then
    update public.pillars
    set end_date = v_today
    where id = p_pillar_id;
  else
    delete from public.pillars
    where id = p_pillar_id;
  end if;
end;
$function$;

-- Only signed-in users can call them.
REVOKE ALL ON FUNCTION public.remove_action (uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.remove_action (uuid) TO authenticated;
REVOKE ALL ON FUNCTION public.remove_pillar (uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.remove_pillar (uuid) TO authenticated;

-- Replaces get_today_actions from 20261221212251_actions_count_from_start_date.sql with one
-- change: an action whose end_date is today or earlier (in the owner's time zone) is left out.
-- Ending a pillar ends its actions, so this covers removed pillars too. The arguments and returned
-- columns are the same, so CREATE OR REPLACE keeps the existing grants.
--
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
    x.start_date < x.current_period
      and not exists (
        select 1
        from public.action_completion c
        where c.action_id = x.id
          and c.period_start = x.previous_period
      ) as overdue
  from periods x;
$function$;
