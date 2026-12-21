# Spec: an action counts from its start date

**Status:** draft, not implemented (2026-12-20)

## Requirement

A user picks the day an action starts. **`actions.start_date` determines when the action starts counting.** Before that day it isn't shown, due, overdue or included in any total.

## Problem

`get_today_actions` returns every action of the goal without checking whether it has started. An action set to start next Monday appears in Today now and lowers the "x of y tasks done" progress.

`start_date` is already used for one thing: an action isn't overdue unless it started before the current period. That rule is correct and stays.

## Rules

"Today" is the date in the user's time zone (`profiles.timezone`). A period is a day, a week starting Monday, or a calendar month.

1. **Before `start_date`:** the action is not returned by `get_today_actions`.
2. **From `start_date` on:** the action is due in the current period, even if it started partway through that period.
3. **Overdue:** the action started before the current period and the previous period has no completion. A partial first period counts.
4. **New actions can't start in the past.** The form enforces this. The database doesn't, because the seed data uses past dates.

### Example: weekly action starting Thursday, Dec 24, 2026

| Today | Result |
| --- | --- |
| Mon Dec 21 to Wed Dec 23 | Hidden |
| Thu Dec 24 to Sun Dec 27 | Due this week, not overdue |
| Mon Dec 28, not done last week | Due this week, and overdue for last week |
| Mon Dec 28, done last week | Due this week, not overdue |

## Database change

Add one migration that replaces `get_today_actions`:

```bash
supabase migration new actions_count_from_start_date
```

Copy the whole function from `20261220194341_get_today_actions.sql`, change `CREATE FUNCTION` to `CREATE OR REPLACE FUNCTION`, and add one condition to the `periods` query:

```sql
    where p.goal_id = p_goal_id
      and a.start_date <= t.d  -- not started yet: leave it out
```

- Don't edit the existing migration; pushed migrations are never changed.
- The arguments and returned columns stay the same, so existing grants are kept and the generated types shouldn't change.
- No table changes: `start_date` is already a required `date`.

## Frontend changes

**New action sheet**

- Add a "Starts" choice, defaulting to today. The earliest allowed date is today.
- Build the default from the local date, not `toISOString()`, which returns the UTC date (already tomorrow during a Toronto evening):
  ```ts
  const today = new Date().toLocaleDateString('en-CA'); // YYYY-MM-DD
  ```
- Pass the chosen date to `addAction`, which already accepts `startDate`.
- If the action starts later, say so in the confirmation, e.g. "Added. Starts Mon, Dec 28". It won't be in Today yet, so otherwise the save could look like it failed.

**Today page**

- Refetch after an action is added, so one starting today appears right away.
- No filtering by date here. The database decides what has started.

## Acceptance criteria

- [ ] An action starting tomorrow is not in Today and doesn't change the progress count.
- [ ] That action appears once its start date arrives in the user's time zone.
- [ ] An action starting today appears immediately after it is added and is not overdue.
- [ ] The weekly example above behaves as listed.
- [ ] The form doesn't accept a past date.
- [ ] Actions that have already started behave as before.

### Database check

After `supabase db reset`, run this in local Studio or `psql`. It uses the seeded goal and saves nothing.

```sql
begin;

insert into public.actions (pillar_id, title, frequency, difficulty, start_date)
select '33333333-0000-0000-0000-000000000001', v.title, 'daily', 'easy',
       (now() at time zone 'America/Toronto')::date + v.days
from (values ('spec: yesterday', -1), ('spec: today', 0), ('spec: tomorrow', 1)) as v (title, days);

select title, overdue
from public.get_today_actions('22222222-0000-0000-0000-000000000001')
where title like 'spec:%'
order by title;

rollback;
```

Expected: `spec: today` with `overdue = false` and `spec: yesterday` with `overdue = true`. `spec: tomorrow` is missing.

## Rollout

1. Write the migration and run the check locally.
2. Push the migration to production.
3. Release the sheet with the "Starts" choice.

The migration goes first: if the sheet ships before it, future actions show up in Today immediately. The migration is safe on its own.

## Out of scope

- A list of upcoming actions that haven't started.
- Changing an action's start date after it is created.
- Heatmap and streak calculations. When they are connected to real data, they should also ignore time before `start_date`.

## Open question

Should a partial first period count towards overdue? This spec says yes, which keeps the current behaviour. The downside is that a monthly action started on the 30th has only a day or two before it can become overdue. The alternative is to count overdue only from the first full period.
