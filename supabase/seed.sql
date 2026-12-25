-- Local test data. Runs after the migrations on every `supabase db reset`, never on production.
--
-- Log in locally as test@example.com / password.
--
-- The seed runs as postgres, so auth.uid() is null and the lead_goals.user_id default would leave
-- goals ownerless. Each goal sets user_id explicitly; pillars and actions inherit it from their goal.
--
-- Dates are relative to today in Toronto (the test user's time zone), so the data never goes
-- stale. History ends yesterday; a few actions are already done today and the rest are left for
-- you to check off by hand.
--
-- Each pillar of the active goal tells a different story, so every tab has something to test:
--
--   Pillar                 What to look for
--   1 Conditioning         Heatmaps: patchy at first, then every task done for the last 30 days.
--                          A long current streak that equals the longest streak.
--   2 Technique            Heatmaps: a staircase through every heatmap level. Four daily actions,
--                          and one more of them done every ~18 days: 0, 1, 2, 3 then 4 of 4.
--   3 Sparring             Heatmaps: weekly and monthly only, so most days are empty ("no tasks")
--                          and neither count nor break a streak. One missed week ~5 weeks ago.
--   4 Strength/mobility    A removed action (ended 30 days ago, history kept) and an action added
--                          21 days ago: the number of tasks due per day changes over time.
--   5 Weight/nutrition     Perfect for 6 weeks, then both daily actions missed yesterday: current
--                          streak 0, longest streak ~44 days. Tasks: two daily overdue.
--   6 Sleep/recovery       Realistic random history.
--   7 Mental prep          Realistic random history. Tasks: a weekly action overdue today.
--   8 Logistics/rules      Monthly-heavy. Tasks: a monthly action overdue today, a weekly action
--                          that started 3 days ago (no closed periods yet, on Heatmaps) and one
--                          that starts in 5 days (only on Edit goal).
--   9 Running club         Removed pillar (ended 45 days ago, with history): hidden everywhere.
--
-- Home lists three past goals, one per outcome (reached, partly, missed).

-- Same random completions on every reset.
select setseed(0.42);

-- "Today" for the test user, used by every date below. The seed runs in one session.
create temp table seed_today as
select (now() at time zone 'America/Toronto')::date as today;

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

insert into public.lead_goals (id, user_id, title, center_statement, start_date, completed_at, is_active, completion_status)
select g.id::uuid, '11111111-1111-1111-1111-111111111111', g.title, g.statement,
       s.today - g.start_ago, s.today - g.end_ago, g.end_ago is null, g.status::public.goal_completion_status
from seed_today s
cross join (values
  ('22222222-0000-0000-0000-000000000001',
   'Sharp for first sub-novice boxing tournament',
   'Compete at 71 kg at the city sub-novice tournament, conditioned for all 3 rounds and following my game plan.',
   90, null, null),
  ('22222222-0000-0000-0000-000000000002',
   'Run a sub-25 minute 5K',
   'Run 5K in under 25 minutes at the end-of-summer park run, without walking.',
   180, 91, 'reached'),
  ('22222222-0000-0000-0000-000000000003',
   'Ship the capstone project',
   'Deliver a working, demoed capstone with a written report that the team is proud of.',
   270, 181, 'partly'),
  ('22222222-0000-0000-0000-000000000004',
   'Build a consistent gym habit',
   'Train 4 times a week for a full season and finish it stronger than I started.',
   365, 271, 'missed')
) as g (id, title, statement, start_ago, end_ago, status);

-- ---------------------------------------------------------------------------------------------
-- Pillars
-- ---------------------------------------------------------------------------------------------

-- Active goal: fixed ids so the actions below can refer to them. The last digit is the pillar
-- number used in the completion rules further down.
insert into public.pillars (id, goal_id, title, end_date)
select p.id::uuid, '22222222-0000-0000-0000-000000000001', p.title, s.today - p.end_ago
from seed_today s
cross join (values
  ('33333333-0000-0000-0000-000000000001', 'Conditioning',          null),
  ('33333333-0000-0000-0000-000000000002', 'Technique',             null),
  ('33333333-0000-0000-0000-000000000003', 'Sparring',              null),
  ('33333333-0000-0000-0000-000000000004', 'Strength and mobility', null),
  ('33333333-0000-0000-0000-000000000005', 'Weight and nutrition',  null),
  ('33333333-0000-0000-0000-000000000006', 'Sleep and recovery',    null),
  ('33333333-0000-0000-0000-000000000007', 'Mental prep',           null),
  ('33333333-0000-0000-0000-000000000008', 'Logistics and rules',   null),
  ('33333333-0000-0000-0000-000000000009', 'Running club',          45)   -- removed
) as p (id, title, end_ago);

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
-- start_ago: how long before today the action started (negative: in the future).
-- end_ago:   set for a removed action; it counts up to the day before its end_date.

insert into public.actions (pillar_id, title, frequency, difficulty, start_date, end_date)
select
  ('33333333-0000-0000-0000-00000000000' || a.pillar)::uuid,
  a.title,
  a.frequency::public.frequency,
  a.difficulty::public.difficulty,
  (s.today - a.start_ago::interval)::date,
  (s.today - a.end_ago::interval)::date
from seed_today s
cross join (values
  -- 1. Conditioning
  (1, 'Roadwork 30–40 min, easy pace',                        'weekly',  'medium', '90 days', null),
  (1, 'Interval session: 6 × 3 min hard / 1 min rest',        'weekly',  'hard',   '90 days', null),
  (1, 'Skipping rope 3 × 3 min',                              'daily',   'easy',   '90 days', null),
  (1, 'Retest the fight simulation and log round 3',          'monthly', 'hard',   '90 days', null),
  -- 2. Technique: four daily actions, so the staircase reaches every level
  (2, 'Shadowbox 3 rounds with one focus',                    'daily',   'medium', '90 days', null),
  (2, 'Footwork ladder, 10 min',                              'daily',   'easy',   '90 days', null),
  (2, 'Defense drill: slips and rolls, 5 min',                'daily',   'medium', '90 days', null),
  (2, 'Jab 100 reps on the heavy bag',                        'daily',   'easy',   '90 days', null),
  (2, 'Pad rounds with coach',                                'weekly',  'hard',   '90 days', null),
  (2, 'Film one session and review 10 min',                   'weekly',  'easy',   '90 days', null),
  (2, 'Pick 1 combo to own this month',                       'monthly', 'medium', '90 days', null),
  -- 3. Sparring
  (3, 'Sparring rounds at the level coach approves',          'weekly',  'hard',   '90 days', null),
  (3, 'Write 3 lines after sparring',                         'weekly',  'easy',   '90 days', null),
  (3, 'Spar someone taller to practise closing distance',     'monthly', 'hard',   '90 days', null),
  -- 4. Strength and mobility
  (4, 'Hip and shoulder mobility, 10 min',                    'daily',   'easy',   '90 days', null),
  (4, 'Full-body strength, 45 min',                           'weekly',  'hard',   '90 days', null),
  (4, 'Neck and core work, 10 min',                           'weekly',  'medium', '90 days', '30 days'),  -- removed
  (4, 'Plank 3 × 45 s',                                       'daily',   'medium', '21 days', null),       -- added later
  -- 5. Weight and nutrition
  (5, 'Morning weigh-in',                                     'daily',   'easy',   '90 days', null),
  (5, 'Hit protein target',                                   'daily',   'medium', '90 days', null),
  (5, 'Sunday meal prep',                                     'weekly',  'medium', '90 days', null),
  (5, 'Check walk-around weight target',                      'monthly', 'easy',   '90 days', null),
  -- 6. Sleep and recovery
  (6, 'In bed by 11:00 pm',                                   'daily',   'hard',   '90 days', null),
  (6, 'One full rest day',                                    'weekly',  'easy',   '90 days', null),
  -- 7. Mental prep. 84 days is a whole number of weeks, so the fight plan's period starts today.
  (7, '5 min visualization, including obstacles',             'daily',   'medium', '90 days', null),
  (7, 'Write my fight plan in 3 lines and reread it',         'weekly',  'easy',   '84 days', null),
  (7, 'Watch 1 amateur fight and note what works',            'weekly',  'easy',   '90 days', null),
  (7, 'Review if-then plans for obstacles',                   'monthly', 'medium', '90 days', null),
  -- 8. Logistics and rules. Started 2 months ago to the day, so the medical's period starts today.
  (8, 'Check gear: gloves, headgear, mouthguard, cup, boots', 'monthly', 'easy',   '90 days', null),
  (8, 'Learn sub-novice rules: rounds, headgear, scoring',    'monthly', 'medium', '90 days', null),
  (8, 'Book the pre-fight medical',                           'monthly', 'medium', '2 months', null),
  (8, 'Confirm weigh-in time and venue',                      'weekly',  'easy',   '3 days', null),
  (8, 'Pack the fight bag',                                   'weekly',  'easy',   '-5 days', null),
  -- 9. Running club (removed pillar): its action ended with it
  (9, 'Run club 5K',                                          'daily',   'medium', '90 days', '45 days')
) as a (pillar, title, frequency, difficulty, start_ago, end_ago);

-- ---------------------------------------------------------------------------------------------
-- Completions: one row per done period that has closed (its due date is before today)
-- ---------------------------------------------------------------------------------------------
-- A period starts on the action's start_date and every day, seven days or monthly anniversary
-- after it; it is due on its last day (private.action_period_end), the day the heatmap counts it.
-- Removed actions only have periods due before their end_date. Each completion is checked off on
-- a random evening inside its period, never later than yesterday.
--
-- Whether a period is done depends on its pillar's story (see the top of this file):
--   days_ago  how many days before today the period was due (1 = yesterday)
--   goal_day  days since the goal started (0 to 89)
--   k         1, 2, 3... for the pillar's actions of one frequency, by title

insert into public.action_completion (action_id, period_start, completed_at)
with seed_actions as (
  select
    a.*,
    right(a.pillar_id::text, 1)::int as pillar,
    row_number() over (partition by a.pillar_id, a.frequency order by a.title) as k
  from public.actions a
  join public.pillars p on p.id = a.pillar_id
  where p.goal_id = '22222222-0000-0000-0000-000000000001'
),
periods as (
  select
    sa.id as action_id, sa.title, sa.frequency, sa.difficulty, sa.pillar, sa.k, sa.end_date,
    d::date as period_start,
    private.action_period_end(sa.id, d::date) as due_date
  from seed_actions sa
  cross join seed_today s
  -- Cast to timestamp so the series isn't shifted by the session time zone.
  cross join generate_series(sa.start_date::timestamp, (s.today - 1)::timestamp, interval '1 day') as d
  where private.action_period_start(sa.id, d::date) = d::date
),
closed as (
  select p.*, s.today, s.today - p.due_date as days_ago, p.due_date - (s.today - 90) as goal_day
  from periods p
  cross join seed_today s
  where p.due_date < s.today
    and (p.end_date is null or p.due_date < p.end_date)
)
select
  c.action_id,
  c.period_start,
  (
    least(c.period_start + floor(random() * (c.due_date - c.period_start + 1))::int, c.today - 1)
    + time '18:00' + random() * interval '4 hours'
  ) at time zone 'America/Toronto'
from closed c
where
  -- Missed yesterday on purpose, so they are overdue today on the Tasks page.
  not (c.days_ago = 1 and c.title in ('Write my fight plan in 3 lines and reread it', 'Book the pre-fight medical'))
  and case c.pillar
    -- Conditioning: everything for the last 30 days, patchy before.
    when 1 then c.days_ago <= 30 or random() < 0.6
    -- Technique: one more daily action done every 18 days (stage 0 to 4); weekly and monthly
    -- ones from stage 3.
    when 2 then case
                  when c.frequency = 'daily' then c.k <= c.goal_day / 18
                  else c.goal_day / 18 >= 3
                end
    -- Sparring: everything except one week about 5 weeks ago.
    when 3 then c.days_ago not between 35 and 41
    -- Weight and nutrition: perfect from 45 days ago until the day before yesterday.
    when 5 then c.days_ago between 2 and 45 or (c.days_ago > 45 and random() < 0.5)
    when 8 then random() < 0.8
    -- Everything else: more likely for easier and less frequent actions, and rising over time.
    else random() < case c.difficulty when 'easy' then 0.65 when 'medium' then 0.55 else 0.45 end
                    + case c.frequency when 'daily' then 0 else 0.1 end
                    + 0.3 * c.goal_day / 90.0
  end;

-- ---------------------------------------------------------------------------------------------
-- Done this period: a few completions in the current period, so the Finished list is not empty
-- ---------------------------------------------------------------------------------------------
-- period_start is today; the align trigger moves it to the action's current period.
-- completed_at is a little before now.

insert into public.action_completion (action_id, period_start, completed_at)
select a.id, s.today, now() - interval '30 minutes'
from public.actions a
join public.pillars p on p.id = a.pillar_id
cross join seed_today s
where p.goal_id = '22222222-0000-0000-0000-000000000001'
  and a.title in (
    -- Daily
    'Morning weigh-in',
    'Skipping rope 3 × 3 min',
    'Hip and shoulder mobility, 10 min',
    -- Weekly
    'Roadwork 30–40 min, easy pace',
    'Watch 1 amateur fight and note what works',
    -- Monthly
    'Check gear: gloves, headgear, mouthguard, cup, boots'
  );

drop table seed_today;

-- ---------------------------------------------------------------------------------------------
-- Other people, for the Friends page
-- ---------------------------------------------------------------------------------------------
-- Each can log in with the password "password".
-- Search "ma" to find four of them, each with a different relationship to the test user.

create temp table seed_people (id uuid, email text, name text);
insert into seed_people values
  ('11111111-1111-1111-1111-000000000001', 'maya@example.com',  'Maya Chen'),      -- friend
  ('11111111-1111-1111-1111-000000000002', 'leo@example.com',   'Leo Park'),       -- friend
  ('11111111-1111-1111-1111-000000000003', 'marta@example.com', 'Marta Silva'),    -- request sent
  ('11111111-1111-1111-1111-000000000004', 'mark@example.com',  'Mark Jensen'),    -- request received
  ('11111111-1111-1111-1111-000000000005', 'mayar@example.com', 'Maya Rodriguez'); -- none

insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, recovery_token, email_change, email_change_token_new
)
select
  '00000000-0000-0000-0000-000000000000', id, 'authenticated', 'authenticated', email,
  extensions.crypt('password', extensions.gen_salt('bf')), now(),
  '{"provider": "email", "providers": ["email"]}',
  jsonb_build_object('display_name', name, 'timezone', 'America/Toronto'),
  now(), now(), '', '', '', ''
from seed_people;

insert into auth.identities (
  id, user_id, provider_id, provider, identity_data, last_sign_in_at, created_at, updated_at
)
select
  id, id, id::text, 'email',
  jsonb_build_object('sub', id, 'email', email, 'email_verified', true),
  now(), now(), now()
from seed_people;

insert into public.friendships (requester_id, addressee_id, accepted_at) values
  ('11111111-1111-1111-1111-000000000001', '11111111-1111-1111-1111-111111111111', now()),
  ('11111111-1111-1111-1111-111111111111', '11111111-1111-1111-1111-000000000002', now()),
  ('11111111-1111-1111-1111-111111111111', '11111111-1111-1111-1111-000000000003', null),
  ('11111111-1111-1111-1111-000000000004', '11111111-1111-1111-1111-111111111111', null);

drop table seed_people;

-- Maya's active goal, so there is a friend's progress to look at. The other people have no goal.
--   Running   every daily run done for the last 23 days, and a weekly long run
--   Sleep     random history
--   Food      a second action added 5 days ago
-- Her past goal must never show on the Friends page.

insert into public.lead_goals (id, user_id, title, center_statement, start_date, completed_at, is_active, completion_status)
select g.id::uuid, '11111111-1111-1111-1111-000000000001', g.title, g.statement,
       current_date - g.start_ago, current_date - g.end_ago, g.end_ago is null, g.status::public.goal_completion_status
from (values
  ('22222222-0000-0000-0000-000000000011', 'Run a 5K in under 25 minutes by March',
   'Finish the spring park run in under 25 minutes, without walking.', 60, null, null),
  ('22222222-0000-0000-0000-000000000012', 'Maya''s past goal',
   'Only Maya can see this one.', 120, 61, 'partly')
) as g (id, title, statement, start_ago, end_ago, status);

insert into public.pillars (id, goal_id, title) values
  ('33333333-0000-0000-0000-000000000011', '22222222-0000-0000-0000-000000000011', 'Running'),
  ('33333333-0000-0000-0000-000000000012', '22222222-0000-0000-0000-000000000011', 'Sleep'),
  ('33333333-0000-0000-0000-000000000013', '22222222-0000-0000-0000-000000000011', 'Food'),
  ('33333333-0000-0000-0000-000000000014', '22222222-0000-0000-0000-000000000012', 'Past pillar');

insert into public.actions (id, pillar_id, title, frequency, difficulty, start_date)
select a.id::uuid, a.pillar_id::uuid, a.title, a.frequency::public.frequency, 'medium', current_date - a.start_ago
from (values
  ('44444444-0000-0000-0000-000000000011', '33333333-0000-0000-0000-000000000011', 'Run 2 km',          'daily',  60),
  ('44444444-0000-0000-0000-000000000012', '33333333-0000-0000-0000-000000000011', 'Long run',          'weekly', 60),
  ('44444444-0000-0000-0000-000000000013', '33333333-0000-0000-0000-000000000012', 'In bed by 11',      'daily',  60),
  ('44444444-0000-0000-0000-000000000014', '33333333-0000-0000-0000-000000000013', 'Cook at home',      'daily',  60),
  ('44444444-0000-0000-0000-000000000015', '33333333-0000-0000-0000-000000000013', 'Drink 2 L of water', 'daily',  5)
) as a (id, pillar_id, title, frequency, start_ago);

-- Every period up to yesterday, for the weekly run and the last 23 daily runs; the rest at random.
insert into public.action_completion (action_id, period_start, completed_at)
select a.id, d::date, d + interval '18 hours'
from public.actions a
join public.pillars p on p.id = a.pillar_id
cross join lateral generate_series(
  a.start_date::timestamp, current_date - interval '1 day',
  case a.frequency when 'weekly' then interval '7 days' else interval '1 day' end
) as d
where p.goal_id = '22222222-0000-0000-0000-000000000011'
  and (a.frequency = 'weekly' or (a.title = 'Run 2 km' and d >= current_date - 23) or random() < 0.6);
