-- Anchor recurring periods to each action's start date instead of calendar weeks/months.
-- Rebuild old completion keys from their assigned period, preserving late check-offs.
CREATE OR REPLACE FUNCTION private.action_period_start(
  p_action_id uuid,
  p_date date
)
RETURNS date
LANGUAGE plpgsql
STABLE
SET search_path TO ''
AS $function$
DECLARE
  v_start_date date;
  v_frequency public.frequency;
  v_month_offset integer;
  v_month_start date;
  v_next_month_start date;
  v_candidate date;
BEGIN
  SELECT a.start_date, a.frequency
  INTO v_start_date, v_frequency
  FROM public.actions a
  WHERE a.id = p_action_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Action % does not exist', p_action_id;
  END IF;

  IF p_date < v_start_date THEN
    RAISE EXCEPTION 'Date % is before action start date %', p_date, v_start_date;
  END IF;

  IF v_frequency = 'daily' THEN
    RETURN p_date;
  ELSIF v_frequency = 'weekly' THEN
    RETURN v_start_date + (((p_date - v_start_date) / 7) * 7);
  END IF;

  v_month_offset :=
    (EXTRACT(YEAR FROM p_date)::integer - EXTRACT(YEAR FROM v_start_date)::integer) * 12
    + EXTRACT(MONTH FROM p_date)::integer
    - EXTRACT(MONTH FROM v_start_date)::integer;
  v_month_start :=
    (DATE_TRUNC('month', v_start_date::timestamp)
      + MAKE_INTERVAL(months => v_month_offset))::date;
  v_next_month_start := (v_month_start + INTERVAL '1 month')::date;
  v_candidate :=
    v_month_start
    + LEAST(
        EXTRACT(DAY FROM v_start_date)::integer,
        v_next_month_start - v_month_start
      )
    - 1;

  IF v_candidate > p_date THEN
    v_month_offset := v_month_offset - 1;
    v_month_start :=
      (DATE_TRUNC('month', v_start_date::timestamp)
        + MAKE_INTERVAL(months => v_month_offset))::date;
    v_next_month_start := (v_month_start + INTERVAL '1 month')::date;
    v_candidate :=
      v_month_start
      + LEAST(
          EXTRACT(DAY FROM v_start_date)::integer,
          v_next_month_start - v_month_start
        )
      - 1;
  END IF;

  RETURN v_candidate;
END;
$function$;

REVOKE ALL ON FUNCTION private.action_period_start(uuid, date) FROM PUBLIC, anon;
GRANT USAGE ON SCHEMA private TO authenticated;
GRANT EXECUTE ON FUNCTION private.action_period_start(uuid, date) TO authenticated;

CREATE OR REPLACE FUNCTION private.align_completion_period()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
BEGIN
  IF NEW.period_start IS NULL THEN
    RAISE EXCEPTION 'Completion period_start cannot be null';
  END IF;

  NEW.period_start :=
    private.action_period_start(NEW.action_id, NEW.period_start);
  RETURN NEW;
END;
$function$;

CREATE TEMP TABLE action_period_rewrite ON COMMIT DROP AS
WITH mapped AS (
  SELECT
    c.id,
    c.action_id,
    c.completed_at,
    private.action_period_start(
      c.action_id,
      GREATEST(c.period_start, a.start_date)
    ) AS new_period_start
  FROM public.action_completion c
  JOIN public.actions a ON a.id = c.action_id
),
ranked AS (
  SELECT
    mapped.*,
    ROW_NUMBER() OVER (
      PARTITION BY mapped.action_id, mapped.new_period_start
      ORDER BY mapped.completed_at, mapped.id
    ) AS period_rank
  FROM mapped
)
SELECT id, action_id, new_period_start, period_rank
FROM ranked;

DELETE FROM public.action_completion c
USING action_period_rewrite r
WHERE c.id = r.id
  AND r.period_rank > 1;

UPDATE public.action_completion c
SET period_start = r.new_period_start
FROM action_period_rewrite r
WHERE c.id = r.id
  AND r.period_rank = 1
  AND c.period_start IS DISTINCT FROM r.new_period_start;

CREATE OR REPLACE FUNCTION public.get_today_actions(p_goal_id uuid)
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
  WITH today AS (
    SELECT (now() AT TIME ZONE pr.timezone)::date AS d
    FROM public.lead_goals g
    JOIN public.profiles pr ON pr.id = g.user_id
    WHERE g.id = p_goal_id
  ),
  periods AS (
    SELECT
      a.id,
      a.title,
      a.frequency,
      a.difficulty,
      a.start_date,
      p.title AS pillar_title,
      current_action_period.current_period,
      CASE
        WHEN current_action_period.current_period > a.start_date
          THEN private.action_period_start(
            a.id,
            current_action_period.current_period - 1
          )
        ELSE current_action_period.current_period
      END AS previous_period
    FROM public.actions a
    JOIN public.pillars p ON p.id = a.pillar_id
    CROSS JOIN today t
    CROSS JOIN LATERAL (
      SELECT private.action_period_start(a.id, t.d) AS current_period
    ) current_action_period
    WHERE p.goal_id = p_goal_id
      AND a.start_date <= t.d
  )
  SELECT
    x.id,
    x.title,
    x.frequency,
    x.difficulty,
    x.pillar_title,
    x.current_period,
    x.previous_period,
    EXISTS (
      SELECT 1
      FROM public.action_completion c
      WHERE c.action_id = x.id
        AND c.period_start = x.current_period
    ) AS done,
    x.current_period > x.start_date
      AND NOT EXISTS (
        SELECT 1
        FROM public.action_completion c
        WHERE c.action_id = x.id
          AND c.period_start = x.previous_period
      ) AS overdue
  FROM periods x;
$function$;
