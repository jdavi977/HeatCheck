-- A goal can now have 1 to 8 pillars instead of exactly 8, matching the new goal page.
-- Everything else is unchanged: the current goal is retired and the new goal and its pillars
-- are inserted in one transaction, so if any step fails nothing is saved.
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
    or cardinality(p_titles) not between 1 and 8
    or exists (select 1 from unnest(p_titles) as title where nullif(trim(title), '') is null)
  then
    raise exception 'Between 1 and 8 non-empty pillar titles are required';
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
