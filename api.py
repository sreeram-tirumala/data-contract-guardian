"""
FastAPI backend.
All validation logic stays in src/; this file only exposes it over HTTP.

Run:  uvicorn api:app --reload
"""
import math
from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from src.db import (
    write_table, read_table, table_exists,
    init_history_table, next_run_id, append_history, read_history,
)
from src.generate_data import build_reference_table, make_batch
from src.contract_engine import load_contract, validate
from src.llm_explain import explain

CONTRACT_PATH = "contracts/account_features.yaml"
VALID_SCENARIOS = {"healthy", "income_shock", "pipeline_bug"}


@asynccontextmanager
async def lifespan(app: FastAPI):
    init_history_table()
    if not table_exists("reference"):
        build_reference_table()
    yield


app = FastAPI(title="Data Contract Guardian", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_methods=["*"],
    allow_headers=["*"],
)


def _to_records(df, n=10):
    """Convert DataFrame rows to JSON-safe dicts (NaN → None)."""
    return [
        {k: (None if isinstance(v, float) and math.isnan(v) else v) for k, v in row.items()}
        for row in df.head(n).to_dict("records")
    ]


@app.get("/api/tables")
def get_tables():
    reference = read_table("reference")
    result = {
        "reference": {
            "rows": len(reference),
            "columns": list(reference.columns),
            "sample": _to_records(reference, 5),
        },
        "incoming": None,
    }
    if table_exists("incoming"):
        incoming = read_table("incoming")
        result["incoming"] = {
            "rows": len(incoming),
            "columns": list(incoming.columns),
            "sample": _to_records(incoming, 10),
        }
    return result


@app.get("/api/contract")
def get_contract():
    return load_contract(CONTRACT_PATH)


@app.get("/api/history")
def get_history():
    rows = read_history()
    return {
        "runs": [
            {**r, "run_at": str(r["run_at"]), "psi": float(r["psi"])}
            for r in rows
        ]
    }


class ValidateRequest(BaseModel):
    scenario: str


@app.post("/api/validate")
def run_validate(body: ValidateRequest):
    if body.scenario not in VALID_SCENARIOS:
        raise HTTPException(400, f"Unknown scenario: {body.scenario!r}")

    reference = read_table("reference")
    contract = load_contract(CONTRACT_PATH)

    write_table("incoming", make_batch(body.scenario))
    batch = read_table("incoming")

    result = validate(batch, contract, reference)
    note = explain(result, contract["table"])

    # Sampled distributions for violin plots (drift-checked columns only)
    distributions = {}
    for col, spec in contract["columns"].items():
        if spec.get("drift_check") and col in batch.columns:
            ref_col = reference[col].dropna()
            ref_sample = ref_col.sample(min(500, len(ref_col)), random_state=42).tolist()
            inc_vals = batch[col].dropna().tolist()
            distributions[col] = {"reference": ref_sample, "incoming": inc_vals}

    # Persist to validation history
    run_id = next_run_id()
    append_history(run_id, body.scenario, result["gate_passed"], result["drift"])

    return {
        "result": result,
        "ai_note": note,
        "sample": _to_records(batch, 10),
        "batch_size": len(batch),
        "distributions": distributions,
    }
