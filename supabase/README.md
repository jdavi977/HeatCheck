# Supabase

This folder describes the database: `migrations/` holds every schema change in order, `seed.sql` holds local test data, and `config.jsonc` configures the local stack. Commit all of it except `.temp/`.

Run every command from the repo root. Commands target the **local** database by default; add `--remote` to target the linked production project.

# Test User

```
Email: test@example.com
Password: password
```

## Local database

Needs Docker running.

```bash
supabase start      # start the local stack (first run downloads images)
supabase status     # print local URLs and keys
supabase stop       # stop it; data is kept until the next reset
supabase db reset   # wipe local, re-run all migrations, then seed.sql
```

| What                                 | Where                                                     |
| ------------------------------------ | --------------------------------------------------------- |
| Studio (table editor and SQL editor) | http://localhost:54323                                    |
| Postgres                             | `postgresql://postgres:postgres@127.0.0.1:54322/postgres` |
| API (for the frontend)               | http://localhost:54321                                    |
| Emails sent by auth (sign-up, reset) | http://localhost:54324                                    |

Open a SQL shell (`psql` comes from `sudo pacman -S postgresql-libs`):

```bash
psql postgresql://postgres:postgres@127.0.0.1:54322/postgres
```

## Changing the schema

1. Create a migration and write the SQL change in it:
   ```bash
   supabase migration new add_streaks
   ```
2. Test it locally:
   ```bash
   supabase db reset
   ```
3. Regenerate the frontend types and fix whatever the build flags (see [TypeScript types](#typescript-types)):
   ```bash
   npm --prefix frontend run gen:types
   npm --prefix frontend run build
   ```
4. Apply it to production (preview first):
   ```bash
   supabase db push --remote --dry-run
   supabase db push --remote
   ```

Made the change by clicking in local Studio instead? Turn it into a migration:

```bash
supabase db diff -f add_streaks
```

Never edit or delete a migration that has been pushed. Fix mistakes with a new migration.

## TypeScript types

`frontend/src/lib/database.types.ts` is generated from the local database and passed to `createClient<Database>()` in `frontend/src/lib/supabase.ts`. With it, the compiler checks table names, column names, `.select()` strings and `.rpc()` arguments against the real schema, and query results come back typed instead of `any`.

Regenerate it after every schema change (the local stack must be running):

```bash
npm --prefix frontend run gen:types
```

Don't edit the file by hand, and commit it: the GitHub Pages build needs it. If the build fails after regenerating, the errors point at code that no longer matches the schema.

## Keeping in sync with production

```bash
supabase migration list --remote   # which migrations production has applied
supabase db pull --remote          # someone changed production in the dashboard: save it as a new migration
```

## Test data

`seed.sql` runs after the migrations on every `supabase db reset`, locally only. It never runs on production.

## Setup on a new machine

```bash
supabase login
supabase link --project-ref rkmiwqdispfafklkauip   # asks for the database password
supabase start
supabase db reset
```

The database password is set under Dashboard → Project Settings → Database.
