-- Display names are unique: only one person can have a given name.
-- Names are compared ignoring case and surrounding spaces, so "Sam", "sam" and " Sam " are one name.

-- Existing duplicates: the oldest profile keeps the name, later ones get " 2", " 3", ...
WITH ranked AS (
  SELECT
    p.id,
    btrim(p.display_name) AS name,
    row_number() OVER (PARTITION BY lower(btrim(p.display_name)) ORDER BY p.created_at, p.id) AS n
  FROM public.profiles p
)
UPDATE public.profiles p
SET display_name = r.name || ' ' || r.n
FROM ranked r
WHERE r.id = p.id
  AND r.n > 1;

CREATE UNIQUE INDEX profiles_display_name_unique
  ON public.profiles (lower(btrim(display_name)));

-- Lets the sign-up page say a name is taken before creating the account. A name that is taken
-- after this check but before sign-up still fails, on the unique index.
-- SECURITY DEFINER because RLS lets a user read only their own profile, and sign-up has no user yet.
CREATE OR REPLACE FUNCTION public.display_name_available (p_name text)
  RETURNS boolean
  LANGUAGE sql
  STABLE
  SECURITY DEFINER
  SET search_path TO ''
  AS $function$
  select not exists (
    select 1 from public.profiles
    where lower(btrim(display_name)) = lower(btrim(p_name))
  );
$function$;

REVOKE ALL ON FUNCTION public.display_name_available (text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.display_name_available (text) TO anon, authenticated;

-- Same as before, except a missing name no longer takes the bare email prefix, which may be
-- taken: it takes the first free one of "prefix", "prefix 2", "prefix 3", ...
-- A name that was sent and is taken is not changed: the insert fails on the unique index and
-- sign-up fails with it.
CREATE OR REPLACE FUNCTION public.handle_new_user ()
  RETURNS trigger
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO ''
  AS $function$
declare
  tz     text := new.raw_user_meta_data ->> 'timezone';
  name   text := nullif(btrim(new.raw_user_meta_data ->> 'display_name'), '');
  prefix text;
  n      int := 1;
begin
  if tz is null or not exists (select 1 from pg_catalog.pg_timezone_names where pg_timezone_names.name = tz) then
    tz := 'America/Toronto';
  end if;

  if name is null then
    prefix := split_part(new.email, '@', 1);
    name := prefix;
    while exists (select 1 from public.profiles where lower(btrim(display_name)) = lower(name)) loop
      n := n + 1;
      name := prefix || ' ' || n;
    end loop;
  end if;

  insert into public.profiles (id, display_name, timezone)
  values (new.id, name, tz);

  return new;
end;
$function$;

REVOKE ALL ON FUNCTION public.handle_new_user () FROM PUBLIC, anon, authenticated;
