"""Read-side queries used by the API."""
from backend import db
from backend.fixes import suggest
from backend.stats import compare, score


def _runs(site_id: int) -> list[dict]:
    with db.connect() as conn:
        rows = conn.execute(
            "SELECT * FROM run WHERE site_id = ? ORDER BY id DESC", (site_id,)
        ).fetchall()
    return [db.decode(r) for r in rows]


def passages(run_id: int) -> list[dict]:
    """Every measured vehicle of a run."""
    with db.connect() as conn:
        rows = conn.execute("SELECT * FROM passage WHERE run_id = ? ORDER BY t_a", (run_id,))
        return [dict(r) for r in rows]


def _summary(site: dict, runs: list[dict]) -> dict:
    latest = next((r for r in runs if r["status"] == "done"), None)
    colour = score(latest["stats"]["overall"], site["limit_kmh"]) if latest else "grey"
    return {**site, "score": colour, "latest": latest}


def sites() -> list[dict]:
    """Sites with their current colour."""
    with db.connect() as conn:
        rows = [dict(r) for r in conn.execute("SELECT * FROM site ORDER BY id DESC")]
    return [_summary(site, _runs(site["id"])) for site in rows]


def site_detail(site: dict) -> dict:
    """A site with all runs and fix suggestions for its current colour."""
    runs = _runs(site["id"])
    summary = _summary(site, runs)
    fixes = suggest(site["road_type"], site["place_type"], summary["score"])
    return {**summary, "runs": runs, "fixes": fixes}


def comparison(site: dict) -> dict | None:
    """Before/after change, or None if either run is missing or empty."""
    runs = [r for r in _runs(site["id"]) if r["status"] == "done"]
    pair = {label: next((r for r in runs if r["label"] == label), None)
            for label in ("before", "after")}
    if not all(pair.values()):
        return None
    speeds = {k: [p["speed_kmh"] for p in passages(r["id"])] for k, r in pair.items()}
    if not all(speeds.values()):
        return None
    return {**pair, "change": compare(speeds["before"], speeds["after"], site["limit_kmh"])}
