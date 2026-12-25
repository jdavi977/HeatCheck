-- Friend requests and friendships. One row per pair of people: pending until the person who
-- received the request accepts it, then a friendship.

CREATE TABLE public.friendships (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  requester_id uuid NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  addressee_id uuid NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  created_at   timestamptz NOT NULL DEFAULT now(),
  accepted_at  timestamptz, -- null = pending request
  CONSTRAINT friendships_not_self CHECK (requester_id <> addressee_id)
);

-- One row per pair, whichever of them sent the request.
CREATE UNIQUE INDEX friendships_pair_unique
  ON public.friendships (least(requester_id, addressee_id), greatest(requester_id, addressee_id));
CREATE INDEX friendships_requester_id_idx ON public.friendships (requester_id);
CREATE INDEX friendships_addressee_id_idx ON public.friendships (addressee_id);

ALTER TABLE public.friendships ENABLE ROW LEVEL SECURITY;

-- Either person can read the row, and delete it to cancel, decline or unfriend. Rows are only
-- written by the functions below, so nobody can accept a request on someone else's behalf.
REVOKE ALL ON TABLE public.friendships FROM anon, authenticated;
GRANT SELECT, DELETE ON TABLE public.friendships TO authenticated;

CREATE POLICY "friendships: read own" ON public.friendships
  FOR SELECT
  TO authenticated
  USING ((SELECT auth.uid()) IN (requester_id, addressee_id));

CREATE POLICY "friendships: delete own" ON public.friendships
  FOR DELETE
  TO authenticated
  USING ((SELECT auth.uid()) IN (requester_id, addressee_id));

-- How the other person relates to the signed-in user.
CREATE TYPE public.friendship_status AS ENUM ('friends', 'sent', 'received');

-- The functions are SECURITY DEFINER because RLS lets a user read only their own profile, and
-- write no friendships. They only ever act for auth.uid().

-- People whose name starts with p_query, ignoring case. Returns nothing for fewer than 2
-- characters, and at most 20 people, so it can't be used to list everyone at once.
CREATE FUNCTION public.search_profiles (p_query text)
  RETURNS TABLE (user_id uuid, display_name text)
  LANGUAGE sql
  STABLE
  SECURITY DEFINER
  SET search_path TO ''
  AS $function$
  select p.id, p.display_name
  from public.profiles p
  where char_length(btrim(p_query)) >= 2
    and starts_with(lower(btrim(p.display_name)), lower(btrim(p_query)))
    and p.id <> auth.uid()
  order by lower(btrim(p.display_name))
  limit 20;
$function$;

-- The signed-in user's friends and pending requests, with the other person's name.
CREATE FUNCTION public.get_friendships ()
  RETURNS TABLE (user_id uuid, display_name text, status public.friendship_status)
  LANGUAGE sql
  STABLE
  SECURITY DEFINER
  SET search_path TO ''
  AS $function$
  select
    p.id,
    p.display_name,
    case
      when f.accepted_at is not null then 'friends'
      when f.requester_id = auth.uid() then 'sent'
      else 'received'
    end::public.friendship_status
  from public.friendships f
  join public.profiles p
    on p.id = case when f.requester_id = auth.uid() then f.addressee_id else f.requester_id end
  where auth.uid() in (f.requester_id, f.addressee_id)
  order by lower(btrim(p.display_name));
$function$;

-- Sends a request. If they already sent one to the signed-in user, accepts it instead. Does
-- nothing if a request was already sent or the two are friends.
CREATE FUNCTION public.send_friend_request (p_user_id uuid)
  RETURNS void
  LANGUAGE sql
  SECURITY DEFINER
  SET search_path TO ''
  AS $function$
  insert into public.friendships as f (requester_id, addressee_id)
  values (auth.uid(), p_user_id)
  on conflict (least(requester_id, addressee_id), greatest(requester_id, addressee_id))
  do update set accepted_at = now()
    where f.accepted_at is null and f.addressee_id = auth.uid();
$function$;

-- Accepts the request p_user_id sent to the signed-in user.
CREATE FUNCTION public.accept_friend_request (p_user_id uuid)
  RETURNS void
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO ''
  AS $function$
begin
  update public.friendships
  set accepted_at = now()
  where requester_id = p_user_id
    and addressee_id = auth.uid()
    and accepted_at is null;

  if not found then
    raise exception 'No pending friend request from this user';
  end if;
end;
$function$;

REVOKE ALL ON FUNCTION public.search_profiles (text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.get_friendships () FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.send_friend_request (uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.accept_friend_request (uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.search_profiles (text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_friendships () TO authenticated;
GRANT EXECUTE ON FUNCTION public.send_friend_request (uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.accept_friend_request (uuid) TO authenticated;
