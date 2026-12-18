-- Finish removing seasons: goals now belong directly to a user through lead_goals.user_id.
-- The functions and policies left behind still referenced public.seasons, which no longer exists.

-- Goals are owned by a user. Existing rows with a null user_id stay allowed for now.
ALTER TABLE public.lead_goals
  ADD CONSTRAINT lead_goals_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users (id) ON DELETE CASCADE;

CREATE INDEX lead_goals_user_id_idx ON public.lead_goals (user_id);

-- Ownership checks walk up to lead_goals.user_id instead of seasons.user_id.
CREATE OR REPLACE FUNCTION private.owns_goal (_goal_id uuid)
  RETURNS boolean
  LANGUAGE sql
  STABLE
  SECURITY DEFINER
  SET search_path TO ''
  AS $function$
  select exists (
    select 1
    from public.lead_goals g
    where g.id = _goal_id
      and g.user_id = (select auth.uid())
  );
$function$;

CREATE OR REPLACE FUNCTION private.owns_pillar (_pillar_id uuid)
  RETURNS boolean
  LANGUAGE sql
  STABLE
  SECURITY DEFINER
  SET search_path TO ''
  AS $function$
  select exists (
    select 1
    from public.pillars p
    join public.lead_goals g on g.id = p.goal_id
    where p.id = _pillar_id
      and g.user_id = (select auth.uid())
  );
$function$;

CREATE OR REPLACE FUNCTION private.owns_action (_action_id uuid)
  RETURNS boolean
  LANGUAGE sql
  STABLE
  SECURITY DEFINER
  SET search_path TO ''
  AS $function$
  select exists (
    select 1
    from public.actions a
    join public.pillars p on p.id = a.pillar_id
    join public.lead_goals g on g.id = p.goal_id
    where a.id = _action_id
      and g.user_id = (select auth.uid())
  );
$function$;

DROP FUNCTION private.owns_season (uuid);

-- These policies compared auth.uid() to the goal's own id instead of its owner.
DROP POLICY "lead_goals: read own" ON public.lead_goals;
DROP POLICY "lead_goals: insert own" ON public.lead_goals;
DROP POLICY "lead_goals: update own" ON public.lead_goals;
DROP POLICY "lead_goals: delete own" ON public.lead_goals;

CREATE POLICY "lead_goals: read own" ON public.lead_goals
  FOR SELECT TO authenticated
  USING ((select auth.uid()) = user_id);

CREATE POLICY "lead_goals: insert own" ON public.lead_goals
  FOR INSERT TO authenticated
  WITH CHECK ((select auth.uid()) = user_id);

CREATE POLICY "lead_goals: update own" ON public.lead_goals
  FOR UPDATE TO authenticated
  USING ((select auth.uid()) = user_id)
  WITH CHECK ((select auth.uid()) = user_id);

CREATE POLICY "lead_goals: delete own" ON public.lead_goals
  FOR DELETE TO authenticated
  USING ((select auth.uid()) = user_id);

-- This limited every user to a single action.
ALTER TABLE public.actions
  DROP CONSTRAINT actions_user_id_key;

-- Deleting a pillar should take its actions with it, like the other foreign keys do.
ALTER TABLE public.actions
  DROP CONSTRAINT actions_pillar_id_fkey,
  ADD CONSTRAINT actions_pillar_id_fkey FOREIGN KEY (pillar_id) REFERENCES public.pillars (id) ON DELETE CASCADE;

-- Duplicates of action_completion_action_id_idx, actions_pillar_id_idx and pillars_goal_id_idx.
DROP INDEX public.idx_action_completion_action;
DROP INDEX public.idx_actions_pillar_id;
DROP INDEX public.idx_pillars_goal_id;

-- Replaces season_creation: creates a goal and its 8 pillars in one transaction.
DROP FUNCTION public.season_creation (text, date, date, text, text, text[]);

CREATE FUNCTION public.goal_creation (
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

  insert into public.lead_goals (title, center_statement, start_date)
  values (l_title, l_statement, l_start)
  returning id into new_goal_id;

  insert into public.pillars (goal_id, title)
  select new_goal_id, trim(title)
  from unnest(p_titles) as title;

  return new_goal_id;
end;
$function$;

REVOKE ALL ON FUNCTION public.goal_creation (text, text, date, text[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.goal_creation (text, text, date, text[]) TO authenticated;
