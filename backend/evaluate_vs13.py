"""Accuracy test on a VS13 folder (one car per clip, known cruise-control speed).

VS13 gives speeds but no road distance, so the distance is calibrated from a few clips and the
error is reported on all the others.
"""
import argparse
import json
from pathlib import Path

from backend.detector import Det, Detector
from backend.speed import SpeedMeter
from backend.validate import errors
from backend.video import frames, probe

CALIBRATION_SPEEDS = (44, 74)


def track_clip(video: Path) -> list:
    """Per-frame tracked detections, cached next to the clip."""
    cache = video.with_suffix(".tracks.json")
    if cache.exists():
        return json.loads(cache.read_text())
    probe(video)
    detector = Detector()
    tracks = [(t, detector.track(image)) for image, t in frames(video)]
    cache.write_text(json.dumps(tracks))
    return tracks


def gap_seconds(tracks: list, ya: float, yb: float) -> float | None:
    """Time between the two horizontal lines for the clip's car, if both were crossed."""
    meter = SpeedMeter(((0, ya), (1920, ya)), ((0, yb), (1920, yb)), 10.0)
    found = [p for t, dets in tracks for p in meter.update([Det(*d) for d in dets], t)]
    cars = [p for p in found if p["cls"] in ("car", "truck", "bus")]
    return abs(cars[0]["t_b"] - cars[0]["t_a"]) if cars else None


def evaluate(clips: dict[int, list], ya: float, yb: float) -> dict:
    """Calibrate the distance, then report errors on the clips not used for it.

    Raises ValueError if the calibration clips are missing or unmeasured.
    """
    gaps = {speed: gap_seconds(tracks, ya, yb) for speed, tracks in clips.items()}
    known = [s / 3.6 * gaps[s] for s in CALIBRATION_SPEEDS if gaps.get(s)]
    if not known:
        raise ValueError("calibration clips are missing or the car did not cross both lines")
    distance = sum(known) / len(known)
    tested = [s for s in gaps if s not in CALIBRATION_SPEEDS]
    rows = [(float(s), 3.6 * distance / gaps[s]) for s in tested if gaps[s]]
    if not rows:
        raise ValueError("no test clip was measured")
    return {"distance_m": round(distance, 1), "tested": len(tested), **errors(rows)}


def main() -> None:
    """Command line entry point."""
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("folder", type=Path, help="unzipped VS13 vehicle folder")
    parser.add_argument("--ya", type=float, default=780, help="image row of line A")
    parser.add_argument("--yb", type=float, default=900, help="image row of line B")
    args = parser.parse_args()
    clips = {}
    for video in sorted(args.folder.glob("*.MP4")):
        speed = int(float(video.with_suffix(".txt").read_text().split()[0]))
        clips[speed] = track_clip(video)
    if not clips:
        parser.error(f"no .MP4 clips in {args.folder}")
    print(evaluate(clips, args.ya, args.yb))


if __name__ == "__main__":
    main()
