"""Video in; passages, statistics and blurred evidence stills out."""
import argparse
import csv
import hashlib
import json
from collections.abc import Callable
from pathlib import Path

import cv2
import numpy as np

from backend import privacy
from backend.detector import Det, Detector
from backend.speed import Line, SpeedMeter
from backend.stats import run_stats
from backend.video import frames, probe

FIELDS = ["track_id", "cls", "direction", "t_a", "t_b", "speed_kmh", "conf", "box_share", "still"]
# Vehicles smaller than this share of the frame height at a line are too far to time well
# (on the VS13 test, mean error rose from about 1 to 1.4-2.7 km/h below it).
MIN_BOX_SHARE = 0.09
# Lines closer than this amplify timing error (test error was 2.5-2.8 km/h at 3-6 m, 1.0 at 15 m).
MIN_DISTANCE_M = 10.0
STILL_PADDING = 0.6  # extra context around the vehicle, as a share of its box
RED = (0, 0, 255)


def sha256(path: Path) -> str:
    """Hex digest of a file, so the citizen's original can be verified later."""
    with path.open("rb") as handle:
        return hashlib.file_digest(handle, "sha256").hexdigest()


def save_still(image: np.ndarray, det: Det, dets: list[Det], text: str, out: Path) -> None:
    """Blur the whole frame, mark the vehicle and save the area around it."""
    canvas = privacy.blur(image, dets)
    x1, y1, x2, y2 = (int(v) for v in (det.x1, det.y1, det.x2, det.y2))
    cv2.rectangle(canvas, (x1, y1), (x2, y2), RED, 3)
    pad_x, pad_y = int((x2 - x1) * STILL_PADDING), int((y2 - y1) * STILL_PADDING)
    crop = canvas[max(y1 - pad_y, 0): y2 + pad_y, max(x1 - pad_x, 0): x2 + pad_x].copy()
    cv2.putText(crop, text, (8, 28), cv2.FONT_HERSHEY_SIMPLEX, 0.8, RED, 2)
    cv2.imwrite(str(out), crop)


def measure(
    video: Path, meter: SpeedMeter, detector: Detector, out: Path,
    progress: Callable[[float], None] = lambda seconds: None,
) -> list[dict]:
    """Run every frame through the detector and collect completed passages."""
    passages: list[dict] = []
    start = None
    for image, t in frames(video):
        start = t if start is None else start
        dets = detector.track(image)
        new = meter.update(dets, t - start)
        if new:
            everything = detector.detect(image)
        for passage in new:
            det = next(d for d in dets if d.track_id == passage["track_id"])
            passage["box_share"] = round(passage.pop("box_px") / image.shape[0], 3)
            passage["still"] = f"stills/{len(passages)}.jpg"
            text = f"{passage['speed_kmh']} km/h"
            save_still(image, det, everything + dets, text, out / passage["still"])
            passages.append(passage)
        progress(t - start)
    return passages


def warnings_for(passages: list[dict], distance_m: float) -> list[str]:
    """Reasons to distrust this run's speeds."""
    shares = [p["box_share"] for p in passages]
    found = ["lines_far"] if shares and np.median(shares) < MIN_BOX_SHARE else []
    return found + (["lines_close"] if distance_m < MIN_DISTANCE_M else [])


def analyse(
    video: Path, line_a: Line, line_b: Line, distance_m: float, limit: int, out: Path,
    detector: Detector | None = None, progress: Callable[[float], None] = lambda done: None,
) -> dict:
    """Full run: writes passages.csv, stats.json and stills/ under `out`.

    Raises VideoError if the video's timestamps cannot be trusted.
    """
    meta = probe(video)
    detector = detector or Detector()
    (out / "stills").mkdir(parents=True, exist_ok=True)
    meter = SpeedMeter(line_a, line_b, distance_m)
    duration = meta["duration_s"]
    passages = measure(video, meter, detector, out, lambda t: progress(min(t / duration, 1.0)))
    stats = {
        **run_stats(passages, limit), "rejected": meter.finish(), "video": meta,
        "video_sha256": sha256(video), "model": detector.name, "distance_m": distance_m,
        "warnings": warnings_for(passages, distance_m),
    }
    with (out / "passages.csv").open("w", newline="") as handle:
        writer = csv.DictWriter(handle, FIELDS)
        writer.writeheader()
        writer.writerows(passages)
    (out / "stats.json").write_text(json.dumps(stats, indent=2))
    return {"stats": stats, "passages": passages}


def parse_line(text: str) -> Line:
    """'x1,y1,x2,y2' in pixels to a line."""
    x1, y1, x2, y2 = (float(v) for v in text.split(","))
    return (x1, y1), (x2, y2)


def main() -> None:
    """Command line entry point."""
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("video", type=Path)
    parser.add_argument("--line-a", type=parse_line, required=True, help="x1,y1,x2,y2")
    parser.add_argument("--line-b", type=parse_line, required=True, help="x1,y1,x2,y2")
    parser.add_argument("--d", type=float, required=True, help="metres between the lines")
    parser.add_argument("--limit", type=int, default=50, help="speed limit in km/h")
    parser.add_argument("--out", type=Path, default=Path("data/out"))
    a = parser.parse_args()
    result = analyse(a.video, a.line_a, a.line_b, a.d, a.limit, a.out)
    print(json.dumps(result["stats"]["overall"]), "->", a.out)


if __name__ == "__main__":
    main()
