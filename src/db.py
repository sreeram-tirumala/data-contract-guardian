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
