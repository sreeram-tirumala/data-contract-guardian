"""
Real data loader for the Give Me Some Credit dataset (Kaggle).
150,000 rows of credit bureau features used to train a delinquency model.

Reference table: first 10,000 clean rows (training distribution baseline).
Batch scenarios:
  healthy       - clean sample from the same distribution (PASS)
  income_shock  - recession: income drops 40%, delinquencies spike 3x (DRIFT)
  pipeline_bug  - revolving_utilization stored as % instead of ratio (BLOCKED)
"""
import numpy as np
import pandas as pd
from pathlib import Path

from src.db import write_table

DATA_PATH = Path(__file__).resolve().parents[1] / "data" / "cs-training.csv"
RNG = np.random.default_rng(42)

RENAME = {
    "RevolvingUtilizationOfUnsecuredLines": "revolving_utilization",
    "age": "age",
    "NumberOfTime30-59DaysPastDueNotWorse": "past_due_30_59",
    "DebtRatio": "debt_ratio",
    "MonthlyIncome": "monthly_income",
    "NumberOfOpenCreditLinesAndLoans": "open_credit_lines",
    "NumberOfTimes90DaysLate": "times_90_days_late",
    "NumberRealEstateLoansOrLines": "real_estate_loans",
    "NumberOfTime60-89DaysPastDueNotWorse": "past_due_60_89",
    "NumberOfDependents": "num_dependents",
}

_DF = None


def _get_df():
    global _DF
    if _DF is None:
        raw = pd.read_csv(DATA_PATH, index_col=0)
        raw = raw.drop(columns=["SeriousDlqin2yrs"]).rename(columns=RENAME)
        # Remove known data-quality issues in the source file
        # debt_ratio > 5 are data-entry errors (income/debt amounts swapped)
        raw = raw[
            (raw["age"] >= 18) &
            (raw["revolving_utilization"] <= 1.5) &
            (raw["debt_ratio"] <= 5)
        ]
        _DF = raw.reset_index(drop=True)
    return _DF


def make_reference(n=10_000):
    return _get_df().iloc[:n].copy()


def make_batch(scenario, n=3_000):
    df = _get_df()
    pool = df.iloc[10_000:].copy()
    batch = pool.sample(n=n, random_state=int(RNG.integers(1_000_000))).reset_index(drop=True)

    if scenario == "healthy":
        return batch

    if scenario == "income_shock":
        batch = batch.copy()
        # Income drops 40%; debt obligations stay fixed → ratio rises
        batch["monthly_income"] = batch["monthly_income"] * 0.6
        batch["debt_ratio"] = (batch["debt_ratio"] * 1.8).clip(upper=5)
        # People rely more on revolving credit when income falls
        batch["revolving_utilization"] = (batch["revolving_utilization"] * 1.5).clip(upper=1.5)
        # 30% of borrowers become newly delinquent on 30-59 day bucket
        spike30 = RNG.random(len(batch)) < 0.30
        spike30_n = int(spike30.sum())
        if spike30_n > 0:
            batch.loc[spike30, "past_due_30_59"] = np.clip(
                batch.loc[spike30, "past_due_30_59"].values + RNG.integers(1, 7, spike30_n),
                0, 98
            ).astype(int)
        # 15% escalate to 90-day delinquency
        spike90 = RNG.random(len(batch)) < 0.15
        spike90_n = int(spike90.sum())
        if spike90_n > 0:
            batch.loc[spike90, "times_90_days_late"] = np.clip(
                batch.loc[spike90, "times_90_days_late"].values + RNG.integers(1, 5, spike90_n),
                0, 98
            ).astype(int)
        return batch

    if scenario == "pipeline_bug":
        batch = batch.copy()
        # Bug: upstream pipeline emits percentage (0-100) instead of ratio (0-1)
        batch["revolving_utilization"] = batch["revolving_utilization"] * 100
        return batch

    raise ValueError(f"unknown scenario: {scenario!r}")


def build_reference_table():
    df = make_reference()
    write_table("reference", df)
    return len(df)


if __name__ == "__main__":
    rows = build_reference_table()
    print(f"Reference table built with {rows} rows.")
