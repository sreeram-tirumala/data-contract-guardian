# Data Contract Guardian

An ML feature store monitoring system that enforces machine-readable **data contracts** on model input features before they reach a serving endpoint. It catches the silent failures that corrupt predictions — unit bugs, distribution shifts, range violations — before they cost you a retraining cycle or a wrong business decision.

![Python](https://img.shields.io/badge/Python-3.9+-blue) ![FastAPI](https://img.shields.io/badge/FastAPI-0.111-green) ![React](https://img.shields.io/badge/React-18-61DAFB) ![DuckDB](https://img.shields.io/badge/DuckDB-embedded-yellow) ![Claude](https://img.shields.io/badge/Claude-AI--powered-orange)

---

## The problem

In any ML pipeline, features are produced by one team and consumed by a model owned by another. The boundary between them is an unchecked, unversioned coupling. A small upstream change — `revolving_utilization` stored as a percentage instead of a ratio, or a monthly income field suddenly dropping 40% — flows straight into the model and corrupts predictions silently. You find out days later, after wrong scores have already reached borrowers or risk officers.

A README *describes* the intended schema. A **contract** *enforces* it at runtime.

---

## How it works

Two checks run sequentially on every incoming batch:

### Layer 1 — Hard Gate (deterministic)
Translates the YAML contract into a [pandera](https://pandera.readthedocs.io/) schema and validates dtype, nullability, and value ranges with `lazy=True` (collects all violations before raising). A failure here means the batch is **definitively wrong → blocked**.

### Layer 2 — Drift Detection (statistical)
Computes the **Population Stability Index (PSI)** between the incoming batch and the stored training reference for flagged columns. PSI thresholds: `< 0.10` OK · `0.10–0.25` moderate shift · `> 0.25` major shift. High PSI triggers a **human-review flag**, not an auto-block — a distribution shift can be a real business event (recession, seasonal change) rather than a bug.

### Layer 3 — AI Review Note (Claude)
After the deterministic checks produce a structured result, Claude narrates what went wrong, the most likely cause, and recommended actions. The LLM **never decides** whether data is valid — it only explains what the engine already found.

```
Incoming batch
      │
      ▼
┌─────────────┐    FAIL     ┌──────────────┐
│  Hard Gate  │────────────▶│   BLOCKED    │
│  (pandera)  │             └──────────────┘
└─────────────┘
      │ PASS
      ▼
┌─────────────┐   PSI>0.25  ┌──────────────┐
│ Drift Check │────────────▶│ Human Review │
│    (PSI)    │             └──────────────┘
└─────────────┘
      │ OK
      ▼
┌─────────────┐
│  AI Note    │ ◀── Claude narrates the full result
│  (Claude)   │
└─────────────┘
```

---

## Dataset

Uses the **[Give Me Some Credit](https://www.kaggle.com/datasets/brycecf/give-me-some-credit-dataset)** dataset (Kaggle) — 150,000 real credit bureau records used to train a consumer delinquency model. The first 10,000 clean rows serve as the training reference baseline; incoming batches are sampled from the remaining 140,000.

**10 contract-validated features:**

| Feature | Type | Contract constraint | Drift monitored |
|---|---|---|---|
| `revolving_utilization` | float | 0 – 1.5 | Yes |
| `age` | int | 18 – 110 | |
| `past_due_30_59` | int | 0 – 98 | |
| `debt_ratio` | float | 0 – 5 | |
| `monthly_income` | float | ≥ 0, nullable | Yes |
| `open_credit_lines` | int | 0 – 58 | |
| `times_90_days_late` | int | 0 – 98 | Yes |
| `real_estate_loans` | int | 0 – 54 | |
| `past_due_60_89` | int | 0 – 98 | |
| `num_dependents` | float | 0 – 20, nullable | |

---

## Scenarios

Three built-in test scenarios demonstrate the two layers in action:

| Scenario | What it simulates | Expected outcome |
|---|---|---|
| **Healthy batch** | Clean sample from training distribution | Gate PASS · PSI ≈ 0 across all columns |
| **Income shock** | Recession: income drops 40%, delinquencies spike 3× | Gate PASS · `monthly_income` PSI ≈ 0.6 (major shift) |
| **Pipeline bug** | `revolving_utilization` stored as % instead of ratio (×100) | Gate **BLOCKED** · 2,500+ range violations |

---

## Setup

**Prerequisites:** Python 3.9+, Node 18+

```bash
# 1. Clone and install Python deps
git clone https://github.com/sreeram-tirumala/data-contract-guardian.git
cd data-contract-guardian
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt

# 2. Download the dataset (requires free Kaggle account)
mkdir -p data
curl -L -H "Authorization: Bearer <YOUR_KAGGLE_TOKEN>" \
  "https://www.kaggle.com/api/v1/datasets/download/brycecf/give-me-some-credit-dataset" \
  -o data/give-me-some-credit.zip
unzip data/give-me-some-credit.zip -d data/

# 3. Start backend (port 8000) — seeds 10K-row reference table on first run
uvicorn api:app --reload

# 4. Start frontend (port 5173) — in a second terminal
cd frontend && npm install && npm run dev
```

**Optional — enable AI review notes:**
```bash
export ANTHROPIC_API_KEY=sk-ant-...
```
Without the key the app works fully — the AI note section is silently omitted.

---

## Usage

Navigate to **http://localhost:5173**.

- **Overview** — explains the two-layer architecture with links to the database view.
- **Database** — the data engineer view. Select a scenario from the sidebar and click **Run Contract Check**. Results render inline: gate verdict, violation table, PSI scores per column, and the AI review note.

The raw API is also accessible at `http://localhost:8000/docs` (Swagger UI).

---

## API

| Method | Path | Description |
|---|---|---|
| `GET` | `/api/tables` | Reference and incoming table metadata + row samples |
| `GET` | `/api/contract` | Parsed contract YAML as JSON |
| `POST` | `/api/validate` | `{"scenario": "healthy"}` → gate result, drift scores, AI note, batch sample |

---

## Project layout

```
data-contract-guardian/
├── api.py                        # FastAPI backend (3 endpoints)
├── contracts/
│   └── account_features.yaml     # declarative contract — edit this to add checks
├── src/
│   ├── db.py                     # DuckDB helpers (reference + incoming tables)
│   ├── generate_data.py          # loads Give Me Some Credit CSV, builds scenarios
│   ├── contract_engine.py        # hard gate (pandera) + PSI drift check
│   └── llm_explain.py            # Claude explanation layer (narrates, never decides)
├── frontend/                     # React + Vite UI
│   ├── vite.config.js            # proxies /api → localhost:8000
│   └── src/
│       ├── App.jsx               # React Router shell + top nav
│       ├── pages/
│       │   ├── Home.jsx          # overview page
│       │   └── Database.jsx      # warehouse tables, contract, scenario sidebar
│       └── components/
│           └── ValidationResults.jsx
└── requirements.txt
```

Adding a column to `contracts/account_features.yaml` is the only change needed to validate a new feature — no Python or React changes required.

---

## Roadmap

- [ ] **Distribution histograms** — side-by-side reference vs. incoming charts per drifted column
- [ ] **Validation history** — persist each run to DuckDB, plot PSI trend over time
- [ ] **Human review queue** — approve / override / escalate interface
- [ ] **CI gate** — run contracts against schema-affecting PRs before merge
- [ ] **Advisor model** — pair Claude Haiku (executor) with Claude Opus (advisor) for richer explanations
