# HeatCheck

**A goal and habit tracker that turns your daily actions into heatmaps.**

[![CI](https://github.com/jdavi977/habit_heatmap_tracking/actions/workflows/ci.yml/badge.svg)](https://github.com/jdavi977/habit_heatmap_tracking/actions/workflows/ci.yml)
[![Deploy](https://github.com/jdavi977/habit_heatmap_tracking/actions/workflows/deploy.yml/badge.svg)](https://github.com/jdavi977/habit_heatmap_tracking/actions/workflows/deploy.yml)
![React](https://img.shields.io/badge/React_19-20232A?logo=react&logoColor=61DAFB)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-3FCF8E?logo=supabase&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169E1?logo=postgresql&logoColor=white)

| Home | Today | Heatmaps | Friends |
| :--: | :---: | :------: | :-----: |
| <img src="docs/home.png" width="200" alt="Home page: the lead goal, today's progress and a streak for each pillar"> | <img src="docs/today.png" width="200" alt="Today page: overdue tasks and the daily tasks left to do"> | <img src="docs/heatmaps.png" width="200" alt="Heatmaps page: a pillar's calendar heatmap and the history of each action"> | <img src="docs/friends.png" width="200" alt="Friends page: a friend's goal, streaks and heatmap"> |

## Features

- **Goals that break down:** set one lead goal with a clear center statement, split it into pillars, and give each pillar concrete actions.
- **Daily, weekly and monthly actions:** each action is tracked in its own periods, counted from the day it starts.
- **Today view:** see what's due now, check it off, and spot what's overdue.
- **Heatmaps:** a calendar heatmap for every pillar and every action shows consistency at a glance.
- **Friends:** search for people, send and accept requests, and follow a friend's progress on their active goal.
- **Full auth:** sign up, log in, and reset a forgotten password by email.

## Tech stack

| Layer    | Tools                                                         |
| -------- | ------------------------------------------------------------- |
| Frontend | React 19, TypeScript, Vite, React Router                      |
| Backend  | Supabase: PostgreSQL, Auth, row-level security, SQL functions |
| Testing  | pgTAP database tests                                          |
| Tooling  | GitHub Actions, oxlint, Prettier, pre-commit, Ruff, uv        |
| Hosting  | GitHub Pages (frontend), Supabase (database and auth)         |

## Architecture

```mermaid
flowchart LR
    U[Browser<br/>React + TypeScript] -->|supabase-js<br/>typed queries and RPCs| API[Supabase API]
    API --> AUTH[Supabase Auth]
    API --> DB[(PostgreSQL)]
    DB --- RLS[Row-level security<br/>policies]
    DB --- FN[SQL functions<br/>periods, progress, friends]
```

The frontend is a thin client. Rules about what's due, what counts as done and who can see what live in PostgreSQL, as row-level security policies and SQL functions. The browser fetches data and renders it, so the same rules apply no matter how the API is called.

### Data model

```mermaid
erDiagram
    profiles ||--o{ lead_goals : owns
    lead_goals ||--o{ pillars : "split into"
    pillars ||--o{ actions : contains
    actions ||--o{ action_completion : "checked off as"
    profiles ||--o{ friendships : "requester / addressee"

    profiles { uuid id text display_name text timezone }
    lead_goals { uuid id text title text center_statement bool is_active }
    pillars { uuid id text title date end_date }
    actions { uuid id text title frequency frequency date start_date date end_date }
    action_completion { uuid id uuid action_id date period_start }
    friendships { uuid requester_id uuid addressee_id timestamptz accepted_at }
```

## Project structure

```
frontend/    React app (pages, components, lib/ for data access and heatmap logic)
supabase/    Migrations, pgTAP tests, seed data and local config
.github/     CI and deploy workflows
```

## Running locally

Requirements: [Node.js](https://nodejs.org/) 22.22+, [Docker](https://www.docker.com/) and the [Supabase CLI](https://supabase.com/docs/guides/cli), plus [uv](https://docs.astral.sh/uv/) for the commit hooks.

```bash
supabase start            # local Postgres, Auth and API (needs Docker)
supabase db reset         # apply migrations and seed data

cd frontend
npm install
npm run dev               # http://localhost:5173
```

Copy the URL and publishable key from `supabase status` into `frontend/.env` as `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`. The seed data includes a test user: `test@example.com` / `password`.

Database workflow (migrations, type generation, deploying the schema): see [supabase/README.md](supabase/README.md).

## Testing and CI

Each pull request and push to `main` runs:

- **Frontend:** formatting check (Prettier), lint (oxlint), and a type-checked production build
- **Database:** a fresh local Supabase instance, every migration, and the pgTAP test suite

Run the database tests locally with `supabase test db`. Every merge to `main` builds the frontend and deploys it to GitHub Pages.
