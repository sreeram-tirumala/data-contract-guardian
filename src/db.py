"""DuckDB storage layer. DuckDB is our local 'warehouse' — a single file, no server."""
import duckdb
from pathlib import Path


DB_PATH = Path(__file__).resolve().parents[1] / "warehouse.duckdb"


def get_connection():
    return duckdb.connect(str(DB_PATH))


def write_table(name, df):
    """Write a DataFrame into the warehouse as `name` (replacing it if it exists)."""
    con = get_connection()
    con.register("_tmp", df)
    con.execute(f"CREATE OR REPLACE TABLE {name} AS SELECT * FROM _tmp")
    con.unregister("_tmp")
    con.close()


def read_table(name):
    con = get_connection()
    df = con.execute(f"SELECT * FROM {name}").df()
    con.close()
    return df


def table_exists(name):
    con = get_connection()
    rows = con.execute(
        "SELECT 1 FROM information_schema.tables WHERE table_name = ?", [name]
    ).fetchall()
    con.close()
    return len(rows) > 0


# ── Validation history ────────────────────────────────────────────────────────

def init_history_table():
    con = get_connection()
    con.execute("""
        CREATE TABLE IF NOT EXISTS validation_history (
            run_id      INTEGER,
            run_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            scenario    VARCHAR,
            column_name VARCHAR,
            psi         DOUBLE,
            verdict     VARCHAR,
            gate_passed BOOLEAN
        )
    """)
    con.close()


def next_run_id():
    con = get_connection()
    row = con.execute(
        "SELECT COALESCE(MAX(run_id), 0) + 1 FROM validation_history"
    ).fetchone()
    con.close()
    return int(row[0])


def append_history(run_id, scenario, gate_passed, drift_dict):
    if not drift_dict:
        return
    con = get_connection()
    for col, info in drift_dict.items():
        con.execute(
            "INSERT INTO validation_history VALUES (?, CURRENT_TIMESTAMP, ?, ?, ?, ?, ?)",
            [run_id, scenario, col, float(info["psi"]), str(info["verdict"]), bool(gate_passed)],
        )
    con.close()


def read_history():
    con = get_connection()
    try:
        rows = con.execute(
            "SELECT run_id, run_at, scenario, column_name, psi, verdict, gate_passed "
            "FROM validation_history ORDER BY run_id, column_name"
        ).fetchall()
    except Exception:
        rows = []
    finally:
        con.close()
    keys = ["run_id", "run_at", "scenario", "column_name", "psi", "verdict", "gate_passed"]
    return [dict(zip(keys, r)) for r in rows]
