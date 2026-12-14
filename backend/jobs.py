"""Background processing of one calibrated run."""
import logging
import os
import threading

from backend import db
from backend.pipeline import analyse

log = logging.getLogger("gati")
# ponytail: one job at a time via a lock; add a worker queue only if uploads become concurrent.
LOCK = threading.Lock()
KEEP_RAW = os.environ.get("KEEP_RAW") == "1"
# Share of each running video already analysed; a queued run has no entry yet.
PROGRESS: dict[int, float] = {}


def fail_interrupted() -> None:
    """At startup no job can be running, so mark leftover 'processing' runs as failed."""
    with db.connect() as conn:
        conn.execute(
            "UPDATE run SET status = 'failed', error = 'interrupted by a restart; draw the lines again'"
            " WHERE status = 'processing'"
        )


def process(run_id: int) -> None:
    """Measure speeds for a run and store the results; failures are recorded on the run."""
    with LOCK:
        run = db.one("run", run_id)
        site = db.one("site", run["site_id"])
        folder = db.run_dir(run_id)
        video = next(folder.glob("video.*"))
        PROGRESS[run_id] = 0.0
        try:
            result = analyse(
                video, run["line_a"], run["line_b"], run["distance_m"], site["limit_kmh"], folder,
                progress=lambda done: PROGRESS.__setitem__(run_id, round(done, 3)),
            )
            _store(run_id, result)
            if not KEEP_RAW:
                video.unlink()
        except Exception as err:  # the job must end as "failed", never stay "processing"
            log.exception("run %s failed", run_id)
            db.update_run(run_id, status="failed", error=str(err))
        finally:
            PROGRESS.pop(run_id, None)


def _store(run_id: int, result: dict) -> None:
    rows = [
        (run_id, p["track_id"], p["cls"], p["direction"], p["t_a"], p["t_b"], p["speed_kmh"],
         p["conf"], p["still"])
        for p in result["passages"]
    ]
    with db.connect() as conn:
        conn.execute("DELETE FROM passage WHERE run_id = ?", (run_id,))
        conn.executemany(
            "INSERT INTO passage (run_id, track_id, cls, direction, t_a, t_b, speed_kmh, conf,"
            " still_path) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)", rows,
        )
    stats = result["stats"]
    db.update_run(run_id, status="done", error=None, stats=stats, model=stats["model"])
