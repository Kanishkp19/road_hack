"""Throughput and thermal benchmark: decode + detect + track on a looped clip."""
import argparse
import resource
import time
from collections import Counter
from itertools import cycle
from pathlib import Path

from backend.detector import Detector
from backend.video import frames

WINDOW_S = 60.0


def run(clip: Path, model: str, runtime: str, seconds: float) -> dict:
    """Process `clip` in a loop for `seconds` of wall time and summarise speed."""
    detector = Detector(model, runtime)
    detector.track(next(frames(clip))[0])  # warm-up, not timed
    stamps: list[float] = []
    seen: Counter = Counter()
    start = time.perf_counter()
    for path in cycle([clip]):
        for image, _ in frames(path):
            seen.update(d.cls for d in detector.track(image))
            stamps.append(time.perf_counter() - start)
            if stamps[-1] >= seconds:
                return summarise(detector.name, stamps, seen)


def summarise(name: str, stamps: list[float], seen: Counter) -> dict:
    """Mean, first-window and last-window fps, peak memory and boxes per frame."""
    total = stamps[-1]
    window = min(WINDOW_S, total)
    first = sum(s <= window for s in stamps) / window
    last = sum(s > total - window for s in stamps) / window
    return {
        "model": name, "seconds": round(total), "frames": len(stamps),
        "mean_fps": round(len(stamps) / total, 1),
        "first_min_fps": round(first, 1), "last_min_fps": round(last, 1),
        "drop_pct": round(100 * (first - last) / first, 1),
        "peak_rss_gb": round(resource.getrusage(resource.RUSAGE_SELF).ru_maxrss / 1024**3, 2),
        "boxes_per_frame": {k: round(v / len(stamps), 2) for k, v in seen.most_common()},
    }


def main() -> None:
    """Command line entry point."""
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("clip", type=Path)
    parser.add_argument("--model", default="yolo26s", choices=["yolo26n", "yolo26s"])
    parser.add_argument("--runtime", default="coreml", choices=["coreml", "mps"])
    parser.add_argument("--seconds", type=float, default=60)
    args = parser.parse_args()
    print(run(args.clip, args.model, args.runtime, args.seconds))


if __name__ == "__main__":
    main()
