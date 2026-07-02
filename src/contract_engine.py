"""
The contract engine.

Two kinds of check, deliberately separated:
  HARD GATE  (deterministic): schema / type / nullability / range. A failure
             here means the data is definitely wrong -> block it.
  DRIFT      (statistical): PSI vs the training reference. A high score means
             'looks different' -> route to a human, don't auto-block.

The LLM is NOT used for detection — only for explanation (see llm_explain.py).
"""
import yaml
import numpy as np

try:                       # pandera moved its import path around v0.20
    import pandera.pandas as pa
except Exception:
    import pandera as pa
from pandera import Column, Check

DTYPE_MAP = {"int": int, "float": float, "str": str, "bool": bool}


def load_contract(path):
    with open(path) as f:
        return yaml.safe_load(f)


def build_schema(contract):
    """Turn the YAML contract into an executable pandera schema (the hard gate)."""
    columns = {}
    for name, spec in contract["columns"].items():
        checks = []
        if "min" in spec:
            checks.append(Check.ge(spec["min"]))
        if "max" in spec:
            checks.append(Check.le(spec["max"]))
        columns[name] = Column(
            DTYPE_MAP[spec["dtype"]],
            checks or None,
            nullable=spec.get("nullable", True),
            coerce=True,
        )
    return pa.DataFrameSchema(columns, strict=True)


def compute_psi(reference, current, bins=10):
    """Population Stability Index: how much has `current` shifted from `reference`?"""
    reference = np.asarray(reference, dtype=float)
    current = np.asarray(current, dtype=float)
    edges = np.unique(np.quantile(reference, np.linspace(0, 1, bins + 1)))
    if len(edges) < 2:
        return 0.0
    edges[0], edges[-1] = -np.inf, np.inf
    ref_pct = np.histogram(reference, bins=edges)[0] / len(reference)
    cur_pct = np.histogram(current, bins=edges)[0] / len(current)
    eps = 1e-6
    ref_pct = np.clip(ref_pct, eps, None)
    cur_pct = np.clip(cur_pct, eps, None)
    return float(np.sum((cur_pct - ref_pct) * np.log(cur_pct / ref_pct)))


def psi_verdict(score):
    if score < 0.10:
        return "OK"
    if score < 0.25:
        return "REVIEW (moderate shift)"
    return "REVIEW (major shift)"


def validate(df, contract, reference_df=None):
    """Run both checks and return a structured result dict."""
    schema = build_schema(contract)
    result = {"gate_passed": True, "violations": [], "drift": {}}

    try:
        schema.validate(df, lazy=True)
    except pa.errors.SchemaErrors as e:
        result["gate_passed"] = False
        fc = e.failure_cases
        for (col, chk), grp in fc.groupby(["column", "check"], dropna=False):
            result["violations"].append({
                "column": str(col),
                "rule": str(chk),
                "rows_failed": int(len(grp)),
                "example_value": str(grp["failure_case"].iloc[0]),
            })

    if reference_df is not None:
        for name, spec in contract["columns"].items():
            if spec.get("drift_check") and name in df.columns and name in reference_df.columns:
                ref_col = reference_df[name].dropna()
                cur_col = df[name].dropna()
                if len(ref_col) > 0 and len(cur_col) > 0:
                    score = compute_psi(ref_col, cur_col)
                    result["drift"][name] = {"psi": round(score, 3), "verdict": psi_verdict(score)}

    return result
