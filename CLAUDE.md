# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
# Setup
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt

# Backend (port 8000)
uvicorn api:app --reload

# Frontend (port 5173) — in a second terminal
cd frontend && npm install && npm run dev

# Seed the DuckDB reference table without starting the servers
python -m src.generate_data

# Enable AI explanations
export ANTHROPIC_API_KEY=sk-ant-...
```

There are no automated tests. The three built-in scenarios (`healthy` / `seconds_bug` / `new_accounts`) serve as the manual test suite — each should produce a known, documented outcome.

## Architecture

### Backend (`api.py` — FastAPI)

Three endpoints, all under `/api`. CORS is restricted to `http://localhost:5173` (the Vite dev server).

| Endpoint | What it does |
|---|---|
| `GET /api/tables` | Returns row count + 5/10-row sample for `reference` and `incoming` tables |
| `GET /api/contract` | Returns the parsed YAML contract as JSON |
| `POST /api/validate` | Accepts `{"scenario": str}`, runs the full validation pipeline, returns gate result + drift + AI note + batch sample |

The FastAPI lifespan hook seeds the `reference` table on first start if it doesn't exist — restarting the server is safe.

### Validation pipeline (`src/contract_engine.py`)

Two checks run sequentially inside `validate()`:

1. **Hard gate** — `build_schema()` translates the YAML contract into a `pandera.DataFrameSchema` and validates with `lazy=True` so all violations are collected before raising. A failure here means the batch is definitively wrong and gets blocked.
2. **Drift check** — `compute_psi()` computes the Population Stability Index between the incoming batch and the stored training reference. PSI thresholds: < 0.10 = OK, 0.10–0.25 = moderate shift, > 0.25 = major shift. High PSI triggers a human-review flag, not an auto-block.

### Storage (`src/db.py`)

DuckDB persists two tables to `warehouse.duckdb` at the repo root:
- `reference` — training baseline (5,000 rows), seeded once
- `incoming` — overwritten on every contract check run

### LLM layer (`src/llm_explain.py`)

Claude is called **only after** the engine has produced a structured `result` dict — it narrates, never decides. Uses `claude-haiku-4-5-20251001`; swap `MODEL` to `claude-sonnet-4-6` for richer output. Returns `None` when `ANTHROPIC_API_KEY` is absent (the frontend silently omits the AI note section).

### Frontend (`frontend/` — React + Vite)

`vite.config.js` proxies all `/api` requests to `localhost:8000`, so the React app needs no hardcoded backend URL.

Two pages via React Router:

- **`/` (Home)** — overview of the two-layer system with links to the Database page.
- **`/database` (Database)** — the data engineer view. Layout is a fixed left sidebar (scenario filter) + scrollable main panel. The sidebar uses styled `<input type="radio">` elements rendered as bullet-point filter options — selecting one and clicking "Run Contract Check" posts to `POST /api/validate`. Results (`ValidationResults.jsx`) render inline below the contract table without a page reload.

### Contract format (`contracts/account_features.yaml`)

```yaml
table: <table_name>
columns:
  <col>:
    dtype: int | float | str | bool
    nullable: true | false
    min: <number>       # optional → pandera Check.ge()
    max: <number>       # optional → pandera Check.le()
    drift_check: true   # optional → enables PSI vs training reference
```

Adding a column to the YAML is the only change needed to validate it — no Python or React changes required unless you need a check type beyond `min`/`max`.
