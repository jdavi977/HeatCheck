-- Friends: what one user can see of and do to another. Run with `supabase test db`.
-- Everything runs in one transaction that is rolled back, so nothing is left behind.

begin;
create extension if not exists pgtap with schema extensions;
select plan(15);

-- Users (the sign-up trigger creates their profiles):
--   A ...0a  the signed-in user for every test
--   B ...0b  A's friend
--   C ...0c  sent A a request, still pending
--   D ...0d  A sent them a request, still pending
--   E ...0e  a stranger to A
insert into auth.users (id, email, raw_user_meta_data)
select ('00000000-0000-0000-0000-0000000000' || u)::uuid,
       'pgtap-' || u || '@test.local',
       jsonb_build_object('display_name', 'pgtap ' || u)
from unnest(array['0a', '0b', '0c', '0d', '0e']) as u;

-- 20 more people whose names also start with "pgtap", for the search limit.
insert into auth.users (id, email, raw_user_meta_data)
select gen_random_uuid(),
       'pgtap-s' || i || '@test.local',
       jsonb_build_object('display_name', 'pgtap s' || lpad(i::text, 2, '0'))
from generate_series(1, 20) as i;

insert into public.friendships (requester_id, addressee_id, accepted_at) values
  ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000b', now()),
  ('00000000-0000-0000-0000-00000000000c', '00000000-0000-0000-0000-00000000000a', null),
  ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000d', null),
  ('00000000-0000-0000-0000-00000000000e', '00000000-0000-0000-0000-00000000000b', null);

-- Everyone has an active goal with one pillar, so an empty result means hidden, not missing.
insert into public.lead_goals (id, user_id, title, center_statement, start_date)
select ('10000000-0000-0000-0000-0000000000' || u)::uuid,
       ('00000000-0000-0000-0000-0000000000' || u)::uuid,
       'Goal ' || u, 'Statement', current_date
from unnest(array['0a', '0b', '0c', '0d', '0e']) as u;

insert into public.pillars (goal_id, user_id, title)
select ('10000000-0000-0000-0000-0000000000' || u)::uuid,
       ('00000000-0000-0000-0000-0000000000' || u)::uuid,
       'Pillar'
from unnest(array['0a', '0b', '0c', '0d', '0e']) as u;

-- B also has a removed pillar and a past goal, which A must not see.
insert into public.pillars (goal_id, user_id, title, end_date) values
  ('10000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-00000000000b', 'Removed', current_date);

insert into public.lead_goals (user_id, title, center_statement, start_date, is_active) values
  ('00000000-0000-0000-0000-00000000000b', 'Past goal', 'Statement', current_date - 100, false);

-- From here on, run as A.
set local role authenticated;
set local request.jwt.claims to '{"sub": "00000000-0000-0000-0000-00000000000a", "role": "authenticated"}';

-- get_friend_progress

select results_eq(
  $$select goal_title, pillar_title from public.get_friend_progress('00000000-0000-0000-0000-00000000000b')$$,
  $$values ('Goal 0b', 'Pillar')$$,
  'a friend''s active goal and current pillars are shown, not past goals or removed pillars'
);

select is_empty(
  $$select * from public.get_friend_progress('00000000-0000-0000-0000-00000000000c')$$,
  'nothing is shown for a pending request they sent'
);

select is_empty(
  $$select * from public.get_friend_progress('00000000-0000-0000-0000-00000000000d')$$,
  'nothing is shown for a pending request I sent'
);

select is_empty(
  $$select * from public.get_friend_progress('00000000-0000-0000-0000-00000000000e')$$,
  'nothing is shown for a stranger'
);

select is_empty(
  $$select * from public.get_friend_progress('00000000-0000-0000-0000-00000000000a')$$,
  'nothing is shown for myself'
);

-- send_friend_request / accept_friend_request

select public.send_friend_request('00000000-0000-0000-0000-00000000000e');
select public.send_friend_request('00000000-0000-0000-0000-00000000000e');
select is(
  (select count(*)::int from public.friendships
   where requester_id = '00000000-0000-0000-0000-00000000000a'
     and addressee_id = '00000000-0000-0000-0000-00000000000e'
     and accepted_at is null),
  1,
  'sending a request twice leaves one pending request'
);

select public.send_friend_request('00000000-0000-0000-0000-00000000000c');
select isnt(
  (select accepted_at from public.friendships
   where requester_id = '00000000-0000-0000-0000-00000000000c'
     and addressee_id = '00000000-0000-0000-0000-00000000000a'),
  null,
  'sending a request to someone who already sent me one accepts theirs'
);

select throws_ok(
  $$select public.send_friend_request('00000000-0000-0000-0000-00000000000a')$$,
  '23514',
  null,
  'I can''t send a request to myself'
);

select throws_ok(
  $$select public.accept_friend_request('00000000-0000-0000-0000-00000000000d')$$,
  'No pending friend request from this user',
  'I can''t accept a request I sent'
);

-- search_profiles

select is_empty(
  $$select * from public.search_profiles('p')$$,
  'a query under 2 characters finds nobody'
);

select is(
  (select count(*)::int from public.search_profiles('pgtap')),
  20,
  'search returns at most 20 people'
);

select is_empty(
  $$select * from public.search_profiles('pgtap 0a')$$,
  'search never finds myself'
);

-- RLS on friendships

select is(
  (select count(*)::int from public.friendships
   where '00000000-0000-0000-0000-00000000000a' not in (requester_id, addressee_id)),
  0,
  'I can only read friendships I am part of'
);

select throws_ok(
  $$insert into public.friendships (requester_id, addressee_id, accepted_at)
    values ('00000000-0000-0000-0000-00000000000e', '00000000-0000-0000-0000-00000000000a', now())$$,
  '42501',
  null,
  'I can''t make myself someone''s friend by inserting a row'
);

select throws_ok(
  $$update public.friendships set accepted_at = now()
    where requester_id = '00000000-0000-0000-0000-00000000000a'
      and addressee_id = '00000000-0000-0000-0000-00000000000d'$$,
  '42501',
  null,
  'I can''t accept a request by updating the table'
);

select * from finish();
rollback;
