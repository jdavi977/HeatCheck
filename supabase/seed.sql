-- Local test data. Runs after the migrations on every `supabase db reset`, never on production.
--
-- Log in locally as test@example.com / password.
--
-- The seed runs as postgres, so auth.uid() is null and the lead_goals.user_id default would leave
-- goals ownerless. Each goal sets user_id explicitly; pillars and actions inherit it from their goal.
--
-- Dates are relative to current_date, so the data always ends yesterday and never goes stale.
-- A few actions are already done this period so the Finished list has something to show; the
-- rest are left for you to check off by hand.

-- Same random completions on every reset.
select setseed(0.42);

-- ---------------------------------------------------------------------------------------------
-- Test user
-- ---------------------------------------------------------------------------------------------

insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  -- GoTrue fails to log in when these are null instead of empty.
  confirmation_token, recovery_token, email_change, email_change_token_new
) values (
  '00000000-0000-0000-0000-000000000000',
  '11111111-1111-1111-1111-111111111111',
  'authenticated',
  'authenticated',
  'test@example.com',
  extensions.crypt('password', extensions.gen_salt('bf')),
  now(),
  '{"provider": "email", "providers": ["email"]}',
  '{"display_name": "Test User", "timezone": "America/Toronto"}',
  now() - interval '1 year',
  now(),
  '', '', '', ''
);

insert into auth.identities (
  id, user_id, provider_id, provider, identity_data, last_sign_in_at, created_at, updated_at
) values (
  '11111111-1111-1111-1111-111111111111',
  '11111111-1111-1111-1111-111111111111',
  '11111111-1111-1111-1111-111111111111',
  'email',
  '{"sub": "11111111-1111-1111-1111-111111111111", "email": "test@example.com", "email_verified": true}',
  now(),
  now() - interval '1 year',
  now()
);

-- ---------------------------------------------------------------------------------------------
-- Goals: one active, three past (inactive and completed)
-- ---------------------------------------------------------------------------------------------

insert into public.lead_goals (id, user_id, title, center_statement, start_date, completed_at, is_active, completion_status) values
  (
    '22222222-0000-0000-0000-000000000001',
    '11111111-1111-1111-1111-111111111111',
    'Sharp for first sub-novice boxing tournament',
    'Compete at 71 kg at the city sub-novice tournament, conditioned for all 3 rounds and following my game plan.',
    current_date - 90,
    null,
    true,
    null
  ),
  (
    '22222222-0000-0000-0000-000000000002',
    '11111111-1111-1111-1111-111111111111',
    'Run a sub-25 minute 5K',
    'Run 5K in under 25 minutes at the end-of-summer park run, without walking.',
    current_date - 180,
    current_date - 91,
    false,
    'reached'
  ),
  (
    '22222222-0000-0000-0000-000000000003',
    '11111111-1111-1111-1111-111111111111',
    'Ship the capstone project',
    'Deliver a working, demoed capstone with a written report that the team is proud of.',
    current_date - 270,
    current_date - 181,
    false,
    'partly'
  ),
  (
    '22222222-0000-0000-0000-000000000004',
    '11111111-1111-1111-1111-111111111111',
    'Build a consistent gym habit',
    'Train 4 times a week for a full season and finish it stronger than I started.',
    current_date - 365,
    current_date - 271,
    false,
    'missed'
  );

-- ---------------------------------------------------------------------------------------------
-- Pillars: 8 per goal
-- ---------------------------------------------------------------------------------------------

-- Active goal: fixed ids so the actions below can refer to them.
insert into public.pillars (id, goal_id, title) values
  ('33333333-0000-0000-0000-000000000001', '22222222-0000-0000-0000-000000000001', 'Conditioning'),
  ('33333333-0000-0000-0000-000000000002', '22222222-0000-0000-0000-000000000001', 'Technique'),
  ('33333333-0000-0000-0000-000000000003', '22222222-0000-0000-0000-000000000001', 'Sparring'),
  ('33333333-0000-0000-0000-000000000004', '22222222-0000-0000-0000-000000000001', 'Strength and mobility'),
  ('33333333-0000-0000-0000-000000000005', '22222222-0000-0000-0000-000000000001', 'Weight and nutrition'),
  ('33333333-0000-0000-0000-000000000006', '22222222-0000-0000-0000-000000000001', 'Sleep and recovery'),
  ('33333333-0000-0000-0000-000000000007', '22222222-0000-0000-0000-000000000001', 'Mental prep'),
  ('33333333-0000-0000-0000-000000000008', '22222222-0000-0000-0000-000000000001', 'Logistics and rules');

-- Past goals: pillars only, no actions.
insert into public.pillars (goal_id, title)
select goal_id::uuid, title
from (values
  ('22222222-0000-0000-0000-000000000002', array['Easy runs', 'Speed work', 'Long runs', 'Strength', 'Mobility', 'Nutrition', 'Sleep', 'Race prep']),
  ('22222222-0000-0000-0000-000000000003', array['Scope', 'Backend', 'Frontend', 'Testing', 'Team meetings', 'Report', 'Demo', 'Feedback']),
  ('22222222-0000-0000-0000-000000000004', array['Schedule', 'Push day', 'Pull day', 'Leg day', 'Cardio', 'Protein', 'Sleep', 'Tracking'])
) as g (goal_id, titles),
unnest(g.titles) as title;

-- ---------------------------------------------------------------------------------------------
-- Actions for the active goal, from notes/season_plan_fall2026.md
-- ---------------------------------------------------------------------------------------------

insert into public.actions (pillar_id, title, frequency, difficulty, start_date)
select
  ('33333333-0000-0000-0000-00000000000' || pillar)::uuid,
  title,
  frequency::public.frequency,
  difficulty::public.difficulty,
  current_date - 90
from (values
  -- 1. Conditioning
  (1, 'Roadwork 30–40 min, easy pace',                        'weekly',  'medium'),
  (1, 'Interval session: 6 × 3 min hard / 1 min rest',        'weekly',  'hard'),
  (1, 'Skipping rope 3 × 3 min',                              'daily',   'easy'),
  (1, 'Retest the fight simulation and log round 3',          'monthly', 'hard'),
  -- 2. Technique
  (2, 'Shadowbox 3 rounds with one focus',                    'daily',   'medium'),
  (2, 'Pad rounds with coach',                                'weekly',  'hard'),
  (2, 'Film one session and review 10 min',                   'weekly',  'easy'),
  (2, 'Pick 1 combo to own this month',                       'monthly', 'medium'),
  -- 3. Sparring
  (3, 'Sparring rounds at the level coach approves',          'weekly',  'hard'),
  (3, 'Write 3 lines after sparring',                         'weekly',  'easy'),
  (3, 'Spar someone taller to practise closing distance',     'monthly', 'hard'),
  -- 4. Strength and mobility
  (4, 'Hip and shoulder mobility, 10 min',                    'daily',   'easy'),
  (4, 'Full-body strength, 45 min',                           'weekly',  'hard'),
  (4, 'Neck and core work, 10 min',                           'weekly',  'medium'),
  -- 5. Weight and nutrition
  (5, 'Morning weigh-in',                                     'daily',   'easy'),
  (5, 'Hit protein target',                                   'daily',   'medium'),
  (5, 'Sunday meal prep',                                     'weekly',  'medium'),
  (5, 'Check walk-around weight target',                      'monthly', 'easy'),
  -- 6. Sleep and recovery
  (6, 'In bed by 11:00 pm',                                   'daily',   'hard'),
  (6, 'One full rest day',                                    'weekly',  'easy'),
  -- 7. Mental prep
  (7, '5 min visualization, including obstacles',             'daily',   'medium'),
  (7, 'Write my fight plan in 3 lines and reread it',         'weekly',  'easy'),
  (7, 'Watch 1 amateur fight and note what works',            'weekly',  'easy'),
  (7, 'Review if-then plans for obstacles',                   'monthly', 'medium'),
  -- 8. Logistics and rules
  (8, 'Check gear: gloves, headgear, mouthguard, cup, boots', 'monthly', 'easy'),
  (8, 'Learn sub-novice rules: rounds, headgear, scoring',    'monthly', 'medium')
) as a (pillar, title, frequency, difficulty);

-- ---------------------------------------------------------------------------------------------
-- Completions: one row per done period, from the action's start date to the last full period
-- ---------------------------------------------------------------------------------------------
-- period_start is anchored to the action's start_date: each day, seven-day interval, or monthly
-- anniversary (clamped to the last day of shorter months). The current period is left empty here
-- (a few are filled in the next section), and some previous periods are missed so the Overdue
-- section has something to show. "Today" is the Toronto date, not the server's UTC date.
-- The chance of a completion depends on difficulty and rises over the 90 days, so early weeks
-- look patchy and recent weeks show real streaks. Times are in the evening, Toronto time.

-- Daily actions: one row per done day.
insert into public.action_completion (action_id, period_start, completed_at)
select
  a.id,
  d::date,
  (d + time '18:00' + random() * interval '4 hours') at time zone 'America/Toronto'
from public.actions a
cross join generate_series(a.start_date, (now() at time zone 'America/Toronto')::date - 1, interval '1 day') as d
where a.frequency = 'daily'
  and random() < case a.difficulty when 'easy' then 0.65 when 'medium' then 0.55 else 0.45 end
               + 0.3 * ((d::date - a.start_date)::numeric / 90);

-- Weekly actions: one row per completed seven-day period, on a random day inside it.
insert into public.action_completion (action_id, period_start, completed_at)
select
  a.id,
  period_day::date,
  (
    least(greatest(period_day::date + floor(random() * 7)::int, a.start_date), local_date.today - 1)
    + time '18:00' + random() * interval '4 hours'
  ) at time zone 'America/Toronto'
from public.actions a
cross join lateral (
  select (now() at time zone 'America/Toronto')::date as today
) as local_date
cross join lateral (
  select private.action_period_start(a.id, local_date.today) as current_period
) as active_period
cross join lateral generate_series(
  a.start_date::timestamp,
  (active_period.current_period - 1)::timestamp,
  interval '1 day'
) as generated_period(period_day)
where a.frequency = 'weekly'
  and period_day::date < active_period.current_period
  and private.action_period_start(a.id, period_day::date) = period_day::date
  and random() < case a.difficulty when 'easy' then 0.75 when 'medium' then 0.65 else 0.55 end
               + 0.3 * ((period_day::date - a.start_date)::numeric / 90);

-- Monthly actions: one row per completed start-date-anchored month, on a random day inside it.
insert into public.action_completion (action_id, period_start, completed_at)
select
  a.id,
  period_day::date,
  (
    least(greatest(period_day::date + floor(random() * 28)::int, a.start_date), local_date.today - 1)
    + time '18:00' + random() * interval '4 hours'
  ) at time zone 'America/Toronto'
from public.actions a
cross join lateral (
  select (now() at time zone 'America/Toronto')::date as today
) as local_date
cross join lateral (
  select private.action_period_start(a.id, local_date.today) as current_period
) as active_period
cross join lateral generate_series(
  a.start_date::timestamp,
  (active_period.current_period - 1)::timestamp,
  interval '1 day'
) as generated_period(period_day)
where a.frequency = 'monthly'
  and period_day::date < active_period.current_period
  and private.action_period_start(a.id, period_day::date) = period_day::date
  and random() < 0.8;

-- ---------------------------------------------------------------------------------------------
-- Done this period: a few completions in the current period, so the Finished list is not empty
-- ---------------------------------------------------------------------------------------------
-- period_start is today's Toronto date; the align trigger moves it to the action's active period.
-- completed_at is a little before now.

insert into public.action_completion (action_id, period_start, completed_at)
select a.id, (now() at time zone 'America/Toronto')::date, now() - interval '30 minutes'
from public.actions a
join public.pillars p on p.id = a.pillar_id
where p.goal_id = '22222222-0000-0000-0000-000000000001'
  and a.title in (
    -- Daily
    'Morning weigh-in',
    'Skipping rope 3 × 3 min',
    'Hip and shoulder mobility, 10 min',
    -- Weekly
    'Roadwork 30–40 min, easy pace',
    'Write my fight plan in 3 lines and reread it',
    -- Monthly
    'Check gear: gloves, headgear, mouthguard, cup, boots'
  );
