SET local check_function_bodies = off;

CREATE SCHEMA "private";

CREATE TABLE "public"."action_completion" (
  "id"           uuid                     NOT NULL DEFAULT gen_random_uuid(),
  "action_id"    uuid                     NOT NULL,
  "completion"   boolean                  NOT NULL,
  "completed_at" timestamp with time zone,
  CONSTRAINT "action_completion_pkey" PRIMARY KEY (id)
);

ALTER TABLE "public"."action_completion"
  ENABLE ROW LEVEL SECURITY;

CREATE TABLE "public"."actions" (
  "id"         uuid NOT NULL DEFAULT gen_random_uuid(),
  "pillar_id"  uuid NOT NULL,
  "title"      text NOT NULL,
  "start_date" date NOT NULL,
  CONSTRAINT "actions_pkey" PRIMARY KEY (id)
);

ALTER TABLE "public"."actions"
  ENABLE ROW LEVEL SECURITY;

CREATE TABLE "public"."lead_goals" (
  "id"               uuid                     NOT NULL DEFAULT gen_random_uuid(),
  "title"            text                     NOT NULL,
  "center_statement" text,
  "completed_at"     timestamp with time zone,
  "start_date"       date,
  CONSTRAINT "lead_goals_pkey" PRIMARY KEY (id),
  "user_id"          uuid                     DEFAULT auth.uid()
);

ALTER TABLE "public"."lead_goals"
  ENABLE ROW LEVEL SECURITY;

CREATE TABLE "public"."pillars" (
  "id"      uuid NOT NULL DEFAULT gen_random_uuid(),
  "goal_id" uuid NOT NULL,
  "title"   text NOT NULL,
  CONSTRAINT "pillars_pkey" PRIMARY KEY (id),
  "user_id" uuid DEFAULT auth.uid()
);

ALTER TABLE "public"."pillars"
  ENABLE ROW LEVEL SECURITY;

CREATE TABLE "public"."profiles" (
  "id"           uuid                     NOT NULL,
  "display_name" text,
  "timezone"     text                     DEFAULT 'America/Toronto'::text,
  "created_at"   timestamp with time zone DEFAULT now(),
  CONSTRAINT "profiles_pkey" PRIMARY KEY (id)
);

ALTER TABLE "public"."profiles"
  ENABLE ROW LEVEL SECURITY;

CREATE TYPE "public"."difficulty" AS ENUM (
  'easy',
  'medium',
  'hard'
);

CREATE TYPE "public"."frequency" AS ENUM (
  'daily',
  'weekly',
  'monthly'
);

ALTER TABLE "public"."actions"
  ADD COLUMN "frequency" public.frequency NOT NULL;

ALTER TABLE "public"."actions"
  ADD COLUMN "difficulty" public.difficulty NOT NULL;

CREATE TYPE "public"."priority" AS ENUM (
  'low',
  'medium',
  'high'
);

CREATE OR REPLACE FUNCTION private.owns_action (
  _action_id uuid
)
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
    join public.seasons s on s.id = g.season_id
    where a.id = _action_id
      and s.user_id = (select auth.uid())
  );
$function$;

CREATE OR REPLACE FUNCTION private.owns_goal (
  _goal_id uuid
)
  RETURNS boolean
  LANGUAGE sql
  STABLE
  SECURITY DEFINER
  SET search_path TO ''
  AS $function$
  select exists (
    select 1
    from public.lead_goals g
    join public.seasons s on s.id = g.season_id
    where g.id = _goal_id
      and s.user_id = (select auth.uid())
  );
$function$;

CREATE OR REPLACE FUNCTION private.owns_pillar (
  _pillar_id uuid
)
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
    join public.seasons s on s.id = g.season_id
    where p.id = _pillar_id
      and s.user_id = (select auth.uid())
  );
$function$;

CREATE OR REPLACE FUNCTION private.owns_season (
  _season_id uuid
)
  RETURNS boolean
  LANGUAGE sql
  STABLE
  SECURITY DEFINER
  SET search_path TO ''
  AS $function$
  select exists (
    select 1
    from public.seasons s
    where s.id = _season_id
      and s.user_id = (select auth.uid())
  );
$function$;

CREATE OR REPLACE FUNCTION public.season_creation (
  s_name      text,
  s_start     date,
  s_finish    date,
  l_title     text,
  l_statement text,
  p_titles    text[]
)
  RETURNS void
  LANGUAGE plpgsql
  SET search_path TO 'public'
  AS $function$declare new_season_id seasons.id % TYPE;

new_goal_id lead_goals.id % TYPE;

begin
/* Validate that at least one pillar exists */
IF p_titles is null
or cardinality(p_titles) != 7
or exists (
  select
    1
  from
    unnest(p_titles) as title
  where
    NULLIF(trim(title), '') is null
) then RAISE EXCEPTION 'No valid pillars provided' using HINT = 'Please create 8 valid pillars';

end IF;

insert into
  seasons (name, start_date, end_date)
values
  (s_name, s_start, s_finish)
returning
  id into new_season_id;

/* inserting into lead goals */
insert into
  lead_goals (season_id, title, center_statement)
values
  (new_season_id, l_title, l_statement)
returning
  id into new_goal_id;

/* inserting into pillars */
insert into
  pillars (goal_id, title)
select
  new_goal_id,
  trimmed_title
from
  (
    select
      NULLIF(trim(pillar_title), '') as trimmed_title
    from
      unnest(p_titles) as pillar_title
  ) as valid_pillars
where
  trimmed_title is not null;
end;$function$;

ALTER TABLE "public"."action_completion"
  ADD CONSTRAINT "action_completion_action_id_fkey" FOREIGN KEY (action_id) REFERENCES public.actions(id) ON DELETE CASCADE;

ALTER TABLE "public"."pillars"
  ADD CONSTRAINT "pillars_goal_id_fkey" FOREIGN KEY (goal_id) REFERENCES public.lead_goals(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE "public"."actions"
  ADD CONSTRAINT "actions_pillar_id_fkey" FOREIGN KEY (pillar_id) REFERENCES public.pillars(id);

ALTER TABLE "public"."profiles"
  ADD CONSTRAINT "profiles_id_fkey" FOREIGN KEY (id) REFERENCES auth.users(id) ON DELETE CASCADE;

CREATE INDEX action_completion_action_id_idx ON public.action_completion USING btree (action_id);

CREATE INDEX actions_pillar_id_idx ON public.actions USING btree (pillar_id);

CREATE INDEX idx_action_completion_action ON public.action_completion USING btree (action_id);

CREATE INDEX idx_actions_pillar_id ON public.actions USING btree (pillar_id);

CREATE INDEX idx_pillars_goal_id ON public.pillars USING btree (goal_id);

CREATE INDEX pillars_goal_id_idx ON public.pillars USING btree (goal_id);

CREATE POLICY "action_completion: delete own" ON "public"."action_completion"
  FOR DELETE
  TO "authenticated"
  USING (private.owns_action(action_id));

CREATE POLICY "action_completion: insert own" ON "public"."action_completion"
  FOR INSERT
  TO "authenticated"
  WITH CHECK (private.owns_action(action_id));

CREATE POLICY "action_completion: read own" ON "public"."action_completion"
  FOR SELECT
  TO "authenticated"
  USING (private.owns_action(action_id));

CREATE POLICY "action_completion: update own" ON "public"."action_completion"
  FOR UPDATE
  TO "authenticated"
  USING (private.owns_action(action_id))
  WITH CHECK (private.owns_action(action_id));

CREATE POLICY "actions: delete own" ON "public"."actions"
  FOR DELETE
  TO "authenticated"
  USING (private.owns_pillar(pillar_id));

CREATE POLICY "actions: insert own" ON "public"."actions"
  FOR INSERT
  TO "authenticated"
  WITH CHECK (private.owns_pillar(pillar_id));

CREATE POLICY "actions: read own" ON "public"."actions"
  FOR SELECT
  TO "authenticated"
  USING (private.owns_pillar(pillar_id));

CREATE POLICY "actions: update own" ON "public"."actions"
  FOR UPDATE
  TO "authenticated"
  USING (private.owns_pillar(pillar_id))
  WITH CHECK (private.owns_pillar(pillar_id));

CREATE POLICY "lead_goals: delete own" ON "public"."lead_goals"
  FOR DELETE
  TO "authenticated"
  USING ((( SELECT auth.uid() AS uid) = id));

CREATE POLICY "lead_goals: insert own" ON "public"."lead_goals"
  FOR INSERT
  TO "authenticated"
  WITH CHECK ((( SELECT auth.uid() AS uid) = id));

CREATE POLICY "lead_goals: read own" ON "public"."lead_goals"
  FOR SELECT
  TO "authenticated"
  USING ((( SELECT auth.uid() AS uid) = id));

CREATE POLICY "lead_goals: update own" ON "public"."lead_goals"
  FOR UPDATE
  TO "authenticated"
  USING ((( SELECT auth.uid() AS uid) = id))
  WITH CHECK ((( SELECT auth.uid() AS uid) = id));

CREATE POLICY "pillars: delete own" ON "public"."pillars"
  FOR DELETE
  TO "authenticated"
  USING (private.owns_goal(goal_id));

CREATE POLICY "pillars: insert own" ON "public"."pillars"
  FOR INSERT
  TO "authenticated"
  WITH CHECK (private.owns_goal(goal_id));

CREATE POLICY "pillars: read own" ON "public"."pillars"
  FOR SELECT
  TO "authenticated"
  USING (private.owns_goal(goal_id));

CREATE POLICY "pillars: update own" ON "public"."pillars"
  FOR UPDATE
  TO "authenticated"
  USING (private.owns_goal(goal_id))
  WITH CHECK (private.owns_goal(goal_id));

CREATE POLICY "profiles: read own" ON "public"."profiles"
  FOR SELECT
  TO "authenticated"
  USING ((( SELECT auth.uid() AS uid) = id));

CREATE POLICY "profiles: update own" ON "public"."profiles"
  FOR UPDATE
  TO "authenticated"
  USING ((( SELECT auth.uid() AS uid) = id))
  WITH CHECK ((( SELECT auth.uid() AS uid) = id));

REVOKE ALL ON FUNCTION "private"."owns_action"(uuid) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION "private"."owns_action"(uuid) TO "authenticated";

REVOKE ALL ON FUNCTION "private"."owns_goal"(uuid) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION "private"."owns_goal"(uuid) TO "authenticated";

REVOKE ALL ON FUNCTION "private"."owns_pillar"(uuid) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION "private"."owns_pillar"(uuid) TO "authenticated";

REVOKE ALL ON FUNCTION "private"."owns_season"(uuid) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION "private"."owns_season"(uuid) TO "authenticated";

GRANT EXECUTE ON FUNCTION "public"."season_creation"(text, date, date, text, text, text[]) TO PUBLIC, "anon", "authenticated";

REVOKE ALL ON FUNCTION "public"."season_creation"(text, date, date, text, text, text[]) FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."season_creation"(text, date, date, text, text, text[]) TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."season_creation"(text, date, date, text, text, text[]) TO "service_role";

GRANT USAGE ON SCHEMA "private" TO "authenticated";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."action_completion" TO "anon", "authenticated";

REVOKE ALL ON TABLE "public"."action_completion" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."action_completion" TO "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."action_completion" TO "service_role";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."actions" TO "anon", "authenticated";

REVOKE ALL ON TABLE "public"."actions" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."actions" TO "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."actions" TO "service_role";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."lead_goals" TO "anon", "authenticated";

REVOKE ALL ON TABLE "public"."lead_goals" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."lead_goals" TO "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."lead_goals" TO "service_role";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."pillars" TO "anon", "authenticated";

REVOKE ALL ON TABLE "public"."pillars" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."pillars" TO "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."pillars" TO "service_role";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."profiles" TO "anon", "authenticated";

REVOKE ALL ON TABLE "public"."profiles" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."profiles" TO "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."profiles" TO "service_role";

ALTER TABLE "public"."actions"
  ADD COLUMN "user_id" uuid DEFAULT auth.uid();

ALTER TABLE "public"."actions"
  ADD CONSTRAINT "actions_user_id_key" UNIQUE (user_id);
