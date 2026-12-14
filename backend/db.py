"""SQLite storage (one local file under data/)."""
import json
import os
import sqlite3
from collections.abc import Iterator
from contextlib import contextmanager
from pathlib import Path

DATA_DIR = Path(os.environ.get("GATI_DATA", Path(__file__).resolve().parents[1] / "data"))
SCHEMA = Path(__file__).with_name("schema.sql")
JSON_COLUMNS = ("line_a", "line_b", "video_meta", "stats")


@contextmanager
def connect() -> Iterator[sqlite3.Connection]:
    """Open the database, commit on success, always close."""
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(DATA_DIR / "gati.db", timeout=30)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    try:
        conn.executescript(SCHEMA.read_text())
        with conn:
            yield conn
    finally:
        conn.close()


def run_dir(run_id: int) -> Path:
    """Folder holding everything produced for one run."""
    return DATA_DIR / "runs" / str(run_id)


def decode(row: sqlite3.Row) -> dict:
    """Row to dict with its JSON columns parsed."""
    item = dict(row)
    for key in JSON_COLUMNS:
        if item.get(key):
            item[key] = json.loads(item[key])
    return item


def one(table: str, row_id: int) -> dict | None:
    """Fetch a site or run by id."""
    if table not in ("site", "run", "passage"):
        raise ValueError(table)
    with connect() as conn:
        row = conn.execute(f"SELECT * FROM {table} WHERE id = ?", (row_id,)).fetchone()
    return decode(row) if row else None


def update_run(run_id: int, **columns: object) -> None:
    """Set columns on a run; dicts and lists are stored as JSON."""
    names = ", ".join(f"{name} = ?" for name in columns)  # names come from our code only
    values = [json.dumps(v) if isinstance(v, (dict, list, tuple)) else v for v in columns.values()]
    with connect() as conn:
        conn.execute(f"UPDATE run SET {names} WHERE id = ?", (*values, run_id))


def set_location(site_id: int, lat: float, lon: float) -> None:
    """Move a site's map pin."""
    with connect() as conn:
        conn.execute("UPDATE site SET lat = ?, lon = ? WHERE id = ?", (lat, lon, site_id))
