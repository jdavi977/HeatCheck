# habit_heatmap_tracking

A habit tracker that shows your progress as a heatmap. Built with React +
TypeScript (Vite) and Supabase (Postgres + Auth).

```
frontend/   React app
backend/    Supabase schema and seed SQL
notes/      Research and planning docs
```

## Requirements

- [Node.js](https://nodejs.org/) **22.22.0+** (Node 24 LTS recommended). Check with `node -v`.
- [uv](https://docs.astral.sh/uv/) for the Python tooling (Ruff, pre-commit).
  It installs Python 3.13 for you.

```bash
# Install uv: Windows (PowerShell)
powershell -ExecutionPolicy ByPass -c "irm https://astral.sh/uv/install.ps1 | iex"
# Install uv: macOS / Linux
curl -LsSf https://astral.sh/uv/install.sh | sh
```

## Quick start

```bash
uv sync                          # install dev tools into .venv
uv run pre-commit install        # enable commit hooks (once per clone)

cd frontend
npm install
npm run dev                      # http://localhost:5173
```

## Commands

| Where       | Command                 | What it does                |
| ----------- | ----------------------- | --------------------------- |
| `frontend/` | `npm run dev`           | Start the dev server        |
| `frontend/` | `npm run build`         | Type-check and build        |
| `frontend/` | `npm run preview`       | Serve the production build  |
| `frontend/` | `npm run lint`          | Lint with oxlint            |
| repo root   | `uv run ruff format .`  | Format Python               |
| repo root   | `uv run ruff check . --fix` | Lint Python             |

## Adding dependencies

- **Frontend:** `npm install <pkg>` (or `-D` for dev tools) inside `frontend/`.
- **Python tooling:** `uv add --dev <pkg>`. Don't use `pip install`.

Commit `package-lock.json` and `uv.lock` so everyone gets the same versions.

## Troubleshooting

- **`uv: command not found`**: open a new terminal after installing uv.
- **PowerShell: "running scripts is disabled"**: run
  `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` once.
- **Prefer an activated venv?** `source .venv/bin/activate` (macOS/Linux),
  `.venv\Scripts\Activate.ps1` (PowerShell), or
  `source .venv/Scripts/activate` (Git Bash). After that, you can leave
  off `uv run`.
