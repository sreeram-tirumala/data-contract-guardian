# Data Contract Guardian

A validation service that enforces machine-readable **data contracts** on data
in motion. It catches the silent data-integrity failures that happen when a data
*producer* changes their output and a downstream *consumer* breaks without any
error — a renamed column, a unit change, a null spike, a distribution shift.

## The problem

In any system where data is produced by one team and consumed by another, the
boundary between them is an unchecked, unversioned coupling. A small upstream
change (e.g. computing `account_age` in seconds instead of days) flows straight
through and corrupts dashboards and models *silently* — discovered days later,
after a wrong number has already reached someone important.

A README *describes* the intended schema. A **contract** *enforces* it.

## How it works

Two kinds of check, kept deliberately separate:

- **Hard gate (deterministic):** schema, type, nullability, and value ranges.
  A violation here is unambiguously wrong → the batch is **blocked**.
- **Drift (statistical):** Population Stability Index (PSI) vs. the training
  reference. A high score means the data is well-formed but its *shape* changed →
  **routed to a human**, not auto-blocked (a shift can be a real business change).

The LLM (Claude) is used **only** to explain violations the engine already found —
never to decide whether something is a violation.

## Stack

Python · DuckDB (warehouse) · pandera (hard gate) · PSI (drift) ·
FastAPI (backend) · React + Vite (UI) · Claude API (explanations)

## Run it

```bash
python -m venv .venv
source .venv/bin/activate            # Windows: .venv\Scripts\activate
pip install -r requirements.txt

# Terminal 1 — backend
uvicorn api:app --reload

# Terminal 2 — frontend
cd frontend && npm install && npm run dev
```

Optional — enable the AI review notes:

```bash
export ANTHROPIC_API_KEY=sk-ant-...  # Windows: set ANTHROPIC_API_KEY=sk-ant-...
```

## Try it

Navigate to **http://localhost:5173**. The UI has two pages (top nav):

- **Overview** — describes the two-layer check and links to the Database page.
- **Database** — the main data engineer view. A filter sidebar on the left lets you select a batch scenario as a bullet-point list; the main panel shows the live warehouse tables, the contract definition, and results after running a check.

Select a scenario and click **Run Contract Check**:

| Scenario | Expected outcome |
|---|---|
| Healthy batch | Hard gate passes, PSI ≈ 0 |
| Migration bug (seconds) | Blocked — range violation (values ×86,400 too large) |
| Flood of new accounts | Gate passes, PSI trips drift alert |

## API endpoints

The backend runs on port 8000. The frontend proxies `/api` there via Vite config.

| Method | Path | Description |
|---|---|---|
| `GET` | `/api/tables` | Reference and incoming table metadata + 5/10-row sample |
| `GET` | `/api/contract` | Parsed contract YAML as JSON |
| `POST` | `/api/validate` | Run a scenario `{"scenario": "healthy"}`, returns gate result, drift, AI note, sample |

## Project layout

```
data-contract-guardian/
├── api.py                          # FastAPI backend (3 endpoints)
├── frontend/                       # React + Vite UI
│   ├── vite.config.js              # proxies /api → localhost:8000
│   └── src/
│       ├── App.jsx                 # React Router shell + top nav
│       ├── pages/
│       │   ├── Home.jsx            # overview page
│       │   └── Database.jsx        # warehouse tables, contract, filter + results
│       └── components/
│           └── ValidationResults.jsx
├── contracts/
│   └── account_features.yaml       # the declarative contract
├── src/
│   ├── db.py                       # DuckDB helpers
│   ├── generate_data.py            # synthetic data + injected defects
│   ├── contract_engine.py          # hard gate (pandera) + drift (PSI)
│   └── llm_explain.py              # Claude explanation layer
└── requirements.txt
```

## Roadmap

- Eval harness: inject labeled defects, measure precision/recall per violation type.
- Human review queue with approve / override / escalate.
- CI gate: run contracts against schema-affecting PRs before merge.
- RAG over contract definitions + lineage to ground the AI's blast-radius estimates.
