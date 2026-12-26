-- Periods: what is due, done and overdue, and how the pillar heatmaps count it.
-- Run with `supabase test db`. Everything is rolled back at the end.
--
-- Dates are relative to "today" in the owner's time zone, so the tests work on any day.

begin;
create extension if not exists pgtap with schema extensions;
select plan(7);

-- Two users 25 hours apart, so their "today" is never the same date.
--   K ...01  Pacific/Kiritimati (UTC+14), owns almost everything below
--   P ...02  Pacific/Pago_Pago (UTC-11), only for the time zone test
insert into auth.users (id, email, raw_user_meta_data) values
  ('20000000-0000-0000-0000-000000000001', 'pgtap-k@test.local',
   '{"display_name": "pgtap k", "timezone": "Pacific/Kiritimati"}'),
  ('20000000-0000-0000-0000-000000000002', 'pgtap-p@test.local',
   '{"display_name": "pgtap p", "timezone": "Pacific/Pago_Pago"}');

create temp table t as
select (now() at time zone 'Pacific/Kiritimati')::date as today;

insert into public.lead_goals (id, user_id, title, center_statement, start_date) values
  ('30000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001', 'K goal', 'Statement', current_date),
  ('30000000-0000-0000-0000-000000000002', '20000000-0000-0000-0000-000000000002', 'P goal', 'Statement', current_date);

insert into public.pillars (id, goal_id, title) values
  ('40000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000001', 'Tasks'),
  ('40000000-0000-0000-0000-000000000002', '30000000-0000-0000-0000-000000000001', 'Mixed'),
  ('40000000-0000-0000-0000-000000000003', '30000000-0000-0000-0000-000000000001', 'Weekly'),
  ('40000000-0000-0000-0000-000000000004', '30000000-0000-0000-0000-000000000002', 'P pillar');

insert into public.actions (pillar_id, title, frequency, difficulty, start_date, end_date)
select pillar_id::uuid, title, frequency::public.frequency, 'easy'::public.difficulty, t.today + start_offset, t.today + end_offset
from t, (values
  -- Tasks: for get_today_actions
  ('40000000-0000-0000-0000-000000000001', 'daily done',        'daily',   -5,  null),
  ('40000000-0000-0000-0000-000000000001', 'daily missed',      'daily',   -5,  null),
  ('40000000-0000-0000-0000-000000000001', 'weekly new period', 'weekly',  -7,  null), -- period starts today
  ('40000000-0000-0000-0000-000000000001', 'weekly mid period', 'weekly',  -10, null), -- period started 3 days ago
  ('40000000-0000-0000-0000-000000000001', 'monthly new',       'monthly', 0,   null),
  ('40000000-0000-0000-0000-000000000001', 'removed',           'daily',   -5,  0),
  ('40000000-0000-0000-0000-000000000001', 'future',            'daily',   1,   null),
  -- Mixed: for get_pillar_daily_progress
  ('40000000-0000-0000-0000-000000000002', 'mixed daily',       'daily',   -2,  null),
  ('40000000-0000-0000-0000-000000000002', 'mixed weekly',      'weekly',  -6,  null), -- due today
  ('40000000-0000-0000-0000-000000000002', 'mixed removed',     'daily',   -2,  -1),
  -- Weekly: for get_pillar_periods
  ('40000000-0000-0000-0000-000000000003', 'periods weekly',    'weekly',  -6,  null), -- due today
  ('40000000-0000-0000-0000-000000000003', 'periods removed',   'daily',   -3,  0)
) as a (pillar_id, title, frequency, start_offset, end_offset);

insert into public.actions (pillar_id, title, frequency, difficulty, start_date)
values ('40000000-0000-0000-0000-000000000004', 'p daily', 'daily', 'easy',
        (now() at time zone 'Pacific/Pago_Pago')::date - 1);

insert into public.action_completion (action_id, period_start)
select a.id, t.today + c.day_offset
from t, public.actions a
join (values
  ('daily done',    -1),
  ('daily done',    0),
  ('mixed daily',   -1),
  ('mixed weekly',  -6),
  ('periods weekly', -6)
) as c (title, day_offset) on c.title = a.title;

-- get_today_actions

select results_eq(
  $$select title, done, overdue
    from public.get_today_actions('30000000-0000-0000-0000-000000000001')
    where title like 'daily%' order by title$$,
  $$values ('daily done', true, false), ('daily missed', false, true)$$,
  'a daily action is due today, and overdue when yesterday was missed'
);

select results_eq(
  $$select title, overdue
    from public.get_today_actions('30000000-0000-0000-0000-000000000001')
    where title like 'weekly%' order by title$$,
  $$values ('weekly mid period', false), ('weekly new period', true)$$,
  'a missed week is overdue only on the first day of the next one'
);

select results_eq(
  $$select title, current_period, due_date
    from public.get_today_actions('30000000-0000-0000-0000-000000000001')
    where title in ('weekly mid period', 'monthly new') order by title$$,
  $$values
    ('monthly new',       (select today from t),     ((select today from t) + interval '1 month')::date - 1),
    ('weekly mid period', (select today from t) - 3, (select today from t) + 3)$$,
  'periods and due dates run from the action''s start date, not calendar weeks or months'
);

select is_empty(
  $$select * from public.get_today_actions('30000000-0000-0000-0000-000000000001')
    where title in ('removed', 'future')$$,
  'removed actions and actions that have not started are not shown'
);

select is(
  array[
    (select current_period from public.get_today_actions('30000000-0000-0000-0000-000000000001')
     where title = 'daily missed'),
    (select current_period from public.get_today_actions('30000000-0000-0000-0000-000000000002'))
  ],
  array[
    (now() at time zone 'Pacific/Kiritimati')::date,
    (now() at time zone 'Pacific/Pago_Pago')::date
  ],
  '"today" is the date in each owner''s own time zone'
);

-- Pillar heatmaps

select results_eq(
  $$select day, expected, done
    from public.get_pillar_daily_progress('40000000-0000-0000-0000-000000000002')
    where day >= (select today from t) - 2 order by day$$,
  $$values
    ((select today from t) - 2, 2, 0),  -- daily + removed
    ((select today from t) - 1, 1, 1),  -- daily (done); removed stopped on its end date
    ((select today from t),     2, 1)   -- daily + weekly (done)$$,
  'each day counts the daily and weekly actions due that day, and a removed action up to the day before its end date'
);

select results_eq(
  $$select frequency, periods_ago, expected, done
    from public.get_pillar_periods('40000000-0000-0000-0000-000000000003')$$,
  $$values
    ('weekly'::public.frequency, 1, 3, 0),  -- removed daily, the 3 days before its end date
    ('weekly'::public.frequency, 0, 1, 1)   -- weekly, due today and done$$,
  'a pillar is shown by its most frequent active action, and a removed action counts up to the day before its end date'
);

select * from finish();
rollback;
