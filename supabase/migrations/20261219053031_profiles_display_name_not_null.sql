-- Every profile has a name: sign-up requires one.
-- Existing profiles with no name (or only spaces) get their email prefix first.
UPDATE public.profiles p
SET display_name = split_part(u.email, '@', 1)
FROM auth.users u
WHERE u.id = p.id
  AND (p.display_name IS NULL OR btrim(p.display_name) = '');

ALTER TABLE public.profiles
  ALTER COLUMN display_name SET NOT NULL,
  ADD CONSTRAINT profiles_display_name_not_blank CHECK (btrim(display_name) <> '');
