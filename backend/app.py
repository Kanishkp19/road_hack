"""HTTP API. Local single-user tool: no authentication (see README limitations)."""
import csv
import io
import os
import shutil
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from pathlib import Path

import cv2
from fastapi import BackgroundTasks, FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, Response

from backend import db, privacy, roadcheck, views
from backend.detector import Detector
from backend.geo import distance_km
from backend.jobs import PROGRESS, fail_interrupted, process
from backend.models import Calibration, Location, NewSite, RoadPlan
from backend.video import VideoError, frames, probe

MAX_BYTES = int(os.environ.get("GATI_MAX_MB", "2048")) * 1024**2
FAR_FROM_PIN_KM = 0.5
EXTENSIONS = {".mp4", ".mov", ".m4v", ".webm"}
WEB_ORIGIN = os.environ.get("GATI_ORIGIN", "http://localhost:3000")


@asynccontextmanager
async def lifespan(_: FastAPI) -> AsyncIterator[None]:
    """Clean up runs left over from a previous server process."""
    fail_interrupted()
    yield


app = FastAPI(title="Gati Gawah", lifespan=lifespan)
app.add_middleware(
    CORSMiddleware, allow_origins=[WEB_ORIGIN],
    allow_methods=["GET", "POST"], allow_headers=["content-type"],
)


def require(table: str, row_id: int) -> dict:
    """The row, or HTTP 404."""
    row = db.one(table, row_id)
    if row is None:
        raise HTTPException(404, f"{table} {row_id} not found")
    return row


@app.post("/sites", status_code=201)
def create_site(site: NewSite) -> dict:
    """Add a place to be measured."""
    data = site.model_dump()
    with db.connect() as conn:
        cursor = conn.execute(
            f"INSERT INTO site ({', '.join(data)}) VALUES ({', '.join('?' * len(data))})",
            list(data.values()),
        )
    return require("site", cursor.lastrowid)


@app.post("/roadcheck")
def check_road(plan: RoadPlan) -> dict:
    """Screen a traced road layout. Stateless: nothing is stored."""
    try:
        return roadcheck.check(plan.model_dump())
    except ValueError as err:
        raise HTTPException(422, str(err)) from err


@app.get("/sites")
def list_sites() -> list[dict]:
    """All sites with the colour from their latest finished run."""
    return views.sites()


@app.get("/sites/{site_id}")
def get_site(site_id: int) -> dict:
    """One site, its runs and the suggested fixes."""
    return views.site_detail(require("site", site_id))


@app.post("/sites/{site_id}/location")
def set_site_location(site_id: int, pin: Location) -> dict:
    """Set or correct the map pin."""
    require("site", site_id)
    db.set_location(site_id, pin.lat, pin.lon)
    return require("site", site_id)


@app.post("/sites/{site_id}/runs", status_code=201)
def upload(site_id: int, video: UploadFile = File(...), label: str = Form("before")) -> dict:
    """Store a video and check that its timestamps are usable."""
    require("site", site_id)
    suffix = Path(video.filename or "").suffix.lower()
    if suffix not in EXTENSIONS or label not in ("before", "after"):
        raise HTTPException(400, "upload an .mp4, .mov or .webm file with label 'before' or 'after'")
    if (video.size or 0) > MAX_BYTES:
        raise HTTPException(413, f"file is larger than {MAX_BYTES // 1024**2} MB")
    with db.connect() as conn:
        run_id = conn.execute(
            "INSERT INTO run (site_id, label) VALUES (?, ?)", (site_id, label)
        ).lastrowid
    return _save_video(run_id, video, suffix)


def _save_video(run_id: int, video: UploadFile, suffix: str) -> dict:
    folder = db.run_dir(run_id)
    folder.mkdir(parents=True, exist_ok=True)
    path = folder / f"video{suffix}"
    with path.open("wb") as handle:
        shutil.copyfileobj(video.file, handle)
    try:
        meta = probe(path)
    except VideoError as err:
        shutil.rmtree(folder)
        with db.connect() as conn:
            conn.execute("DELETE FROM run WHERE id = ?", (run_id,))
        raise HTTPException(400, str(err)) from err
    _apply_video_location(run_id, meta)
    db.update_run(run_id, video_meta=meta, recorded_at=meta["recorded_at"])
    return require("run", run_id)


def _apply_video_location(run_id: int, meta: dict) -> None:
    """Pin an unpinned site from the video's GPS, or note how far the video is from the pin."""
    if not meta.get("location"):
        return
    site = require("site", require("run", run_id)["site_id"])
    if site["lat"] is None or site["lon"] is None:
        db.set_location(site["id"], *meta["location"])
        return
    km = distance_km((site["lat"], site["lon"]), meta["location"])
    if km > FAR_FROM_PIN_KM:
        meta["km_from_pin"] = round(km, 1)


@app.get("/runs/{run_id}/frame.jpg")
def first_frame(run_id: int) -> Response:
    """Blurred first frame, for drawing the two lines."""
    require("run", run_id)
    saved = db.run_dir(run_id) / "frame.jpg"
    if not saved.exists():
        video = next(db.run_dir(run_id).glob("video.*"), None)
        if video is None:
            raise HTTPException(404, "the raw video has been deleted")
        image = next(frames(video))[0]
        cv2.imwrite(str(saved), privacy.blur(image, Detector().detect(image)))
    return FileResponse(saved)


@app.post("/runs/{run_id}/calibrate", status_code=202)
def calibrate(run_id: int, body: Calibration, tasks: BackgroundTasks) -> dict:
    """Save the two lines and start measuring."""
    run = require("run", run_id)
    if run["status"] == "processing" or not any(db.run_dir(run_id).glob("video.*")):
        raise HTTPException(409, "this run is already processing or its video is deleted")
    db.update_run(run_id, status="processing", **body.model_dump())
    tasks.add_task(process, run_id)
    return require("run", run_id)


@app.get("/runs/{run_id}")
def get_run(run_id: int) -> dict:
    """Status, statistics and passages."""
    run = require("run", run_id)
    return {**run, "progress": PROGRESS.get(run_id), "site": require("site", run["site_id"]),
            "passages": views.passages(run_id)}


@app.get("/runs/{run_id}/passages.csv")
def passages_csv(run_id: int) -> Response:
    """The evidence table as CSV."""
    require("run", run_id)
    out = io.StringIO()
    fields = ["id", "track_id", "cls", "direction", "t_a", "t_b", "speed_kmh", "conf"]
    writer = csv.DictWriter(out, fields, extrasaction="ignore")
    writer.writeheader()
    writer.writerows(views.passages(run_id))
    return Response(out.getvalue(), media_type="text/csv")


@app.get("/runs/{run_id}/stills/{passage_id}.jpg")
def still(run_id: int, passage_id: int) -> FileResponse:
    """Blurred evidence image of one vehicle."""
    passage = require("passage", passage_id)
    if passage["run_id"] != run_id:
        raise HTTPException(404, "no such passage in this run")
    return FileResponse(db.run_dir(run_id) / passage["still_path"])


@app.get("/sites/{site_id}/compare")
def compare_runs(site_id: int) -> dict:
    """Latest 'before' run against latest 'after' run."""
    site = require("site", site_id)
    result = views.comparison(site)
    if result is None:
        raise HTTPException(404, "needs one finished 'before' run and one finished 'after' run")
    return result
