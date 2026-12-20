-- Every profile has a time zone: "today" for the Today page is computed from it.
-- Profiles are created by handle_new_user on sign-up. That function and its trigger were only
-- in production (made in the dashboard); they are tracked here from now on.

UPDATE public.profiles
SET timezone = 'America/Toronto'
WHERE timezone IS NULL;

ALTER TABLE public.profiles
  ALTER COLUMN timezone SET NOT NULL;

-- Reads the display_name and timezone sent by signUp in frontend/src/lib/auth.ts.
-- A missing or unknown time zone becomes America/Toronto, since "now() at time zone" fails on an
-- unknown name. A missing name becomes the email prefix, as in the display_name migration.
CREATE OR REPLACE FUNCTION public.handle_new_user ()
  RETURNS trigger
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO ''
  AS $function$
declare
  tz   text := new.raw_user_meta_data ->> 'timezone';
  name text := nullif(btrim(new.raw_user_meta_data ->> 'display_name'), '');
begin
  if tz is null or not exists (select 1 from pg_catalog.pg_timezone_names where pg_timezone_names.name = tz) then
    tz := 'America/Toronto';
  end if;

  insert into public.profiles (id, display_name, timezone)
  values (new.id, coalesce(name, split_part(new.email, '@', 1)), tz);

  return new;
end;
$function$;

-- Only the trigger calls it.
REVOKE ALL ON FUNCTION public.handle_new_user () FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user ();
