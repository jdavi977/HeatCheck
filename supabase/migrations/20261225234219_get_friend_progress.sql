-- A friend's progress on their active goal, for the Friends page: one row per current pillar,
-- with its whole daily history as three arrays of the same length (days[i], expected[i], done[i]),
-- oldest day first. The numbers are those of get_pillar_daily_progress. Arrays keep this to a few
-- rows; one row per pillar per day would pass the API's limit of 1000 rows after a few months.
--
-- Returns nothing if the two are not friends (a pending request is not enough) or the friend has
-- no active goal. A goal with no current pillars is one row with a null pillar.
--
-- SECURITY DEFINER because RLS lets a user read only their own goals. That makes this function
-- the only thing deciding what friends see: the active goal's title, its pillars' titles and
-- daily counts. Never the statement, past goals, removed pillars or anything about single actions.
CREATE FUNCTION public.get_friend_progress (p_user_id uuid)
  RETURNS TABLE (
    goal_title   text,
    pillar_id    uuid,
    pillar_title text,
    days         date[],
    expected     integer[],
    done         integer[]
  )
  LANGUAGE sql
  STABLE
  SECURITY DEFINER
  SET search_path TO ''
  AS $function$
  select g.title, p.id, p.title, h.days, h.expected, h.done
  from public.lead_goals g
  left join public.pillars p
    on  p.goal_id = g.id
    and p.end_date is null
  left join lateral (
    -- Empty arrays, not null, when every action starts in the future and there are no days yet.
    select
      coalesce(array_agg(d.day order by d.day), '{}')      as days,
      coalesce(array_agg(d.expected order by d.day), '{}') as expected,
      coalesce(array_agg(d.done order by d.day), '{}')     as done
    from public.get_pillar_daily_progress(p.id) d
  ) h on p.id is not null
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
