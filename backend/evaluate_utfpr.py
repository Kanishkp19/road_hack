"""Accuracy test on the UTFPR dataset: many cars and motorbikes, inductive-loop speeds.

Road distances come from the authors' per-lane road geometry (lanes.xml and matrix.txt from
github.com/dluvizon/vehicle-dsm, 60 units to the metre), not from the speeds being tested.
"""
import argparse
import json
import statistics
import xml.etree.ElementTree as ET
from pathlib import Path

import av
import numpy as np

from backend.detector import Det, Detector
from backend.speed import SpeedMeter
from backend.validate import errors

FPS = 30.15  # from the dataset paper; the raw .h264 files carry no timestamps
UNITS_PER_M = 60.0
LINE_A_Y, LINE_B_Y = 850, 450  # vehicles drive up the image, crossing A first
MATCH_FRAMES = 45


def lane_setups(folder: Path, ya: int, yb: int) -> dict[int, tuple]:
    """Per lane: the two line segments and the road distance between them in metres."""
    matrices = np.array([float(v) for v in (folder / "matrix.txt").read_text().split()])
    matrices = matrices.reshape(3, 3, 3)
    setups = {}
    for lane in ET.parse(folder / "lanes.xml").getroot().iter("lane"):
        number = int(lane.get("id"))
        points = {
            tag: (float(lane.find(tag).get("x")), float(lane.find(tag).get("y")))
            for tag in ("pTopLeft", "pTopRight", "pBotLeft", "pBotRight")
        }
        setups[number] = _lane(matrices[number - 1], points, ya, yb)
    return setups


def _lane(matrix: np.ndarray, p: dict, ya: int, yb: int) -> tuple:
    def edge(top: str, bottom: str, y: float) -> float:
        (x0, y0), (x1, y1) = p[top], p[bottom]
        return x0 + (x1 - x0) * (y - y0) / (y1 - y0)

    lines, along = [], []
    for y in (ya, yb):
        left, right = edge("pTopLeft", "pBotLeft", y), edge("pTopRight", "pBotRight", y)
        lines.append(((left, y), (right, y)))
        world = matrix @ [(left + right) / 2, y, 1]
        along.append(world[1] / world[2])
    return lines[0], lines[1], float(abs(along[0] - along[1])) / UNITS_PER_M


def track_video(video: Path) -> list:
    """Per-frame tracked detections, cached next to the video."""
    cache = video.with_suffix(".tracks.json")
    if cache.exists():
        return json.loads(cache.read_text())
    detector = Detector()
    with av.open(str(video)) as container:
        tracks = [
            (i / FPS, detector.track(frame.to_ndarray(format="bgr24")))
            for i, frame in enumerate(container.decode(video=0))
        ]
    cache.write_text(json.dumps(tracks))
    return tracks


def measure(tracks: list, setups: dict) -> list[dict]:
    """Passages for every lane, each tagged with its lane number."""
    meters = {lane: SpeedMeter(a, b, d) for lane, (a, b, d) in setups.items()}
    found = []
    for t, dets in tracks:
        for lane, meter in meters.items():
            for passage in meter.update([Det(*d) for d in dets], t):
                if passage["direction"] == "A_to_B":
                    found.append({**passage, "lane": lane})
    return found


def ground_truth(path: Path) -> list[dict]:
    """Vehicles that the loop detector gave a speed."""
    return [
        {
            "lane": int(v.get("lane")), "frame": int(v.get("iframe")),
            "moto": v.get("moto") == "True", "speed": float(v.find("radar").get("speed")),
        }
        for v in ET.parse(path).getroot().iter("vehicle")
        if v.find("radar") is not None
    ]


def match(passages: list[dict], truth: list[dict]) -> list[tuple[dict, dict]]:
    """Pair each labelled vehicle with at most one passage in the same lane, by timing."""
    pairs = [
        (round(p["t_a"] * FPS) - v["frame"], i, j)
        for i, v in enumerate(truth)
        for j, p in enumerate(passages)
        if v["lane"] == p["lane"] and abs(p["t_a"] * FPS - v["frame"]) <= MATCH_FRAMES
    ]
    typical = statistics.median(offset for offset, _, _ in pairs) if pairs else 0
    used_truth, used_passage, matched = set(), set(), []
    for _, i, j in sorted(pairs, key=lambda x: abs(x[0] - typical)):
        if i not in used_truth and j not in used_passage:
            used_truth.add(i)
            used_passage.add(j)
            matched.append((truth[i], passages[j]))
    return matched


def report(folder: Path) -> None:
    """Print coverage and speed errors for every video in `folder`."""
    setups = lane_setups(folder, LINE_A_Y, LINE_B_Y)
    print("lane distances (m):", {lane: round(s[2], 2) for lane, s in setups.items()})
    everything = []
    for video in sorted(folder.glob("*.h264")):
        truth = ground_truth(video.with_suffix(".xml"))
        matched = match(measure(track_video(video), setups), truth)
        everything += matched
        motos = sum(v["moto"] for v in truth)
        print(f"{video.stem}: measured {len(matched)}/{len(truth)} vehicles,"
              f" motorbikes {sum(v['moto'] for v, _ in matched)}/{motos}")
    for name, keep in (("all", (True, False)), ("motorbikes", (True,)), ("others", (False,))):
        rows = [(v["speed"], p["speed_kmh"]) for v, p in everything if v["moto"] in keep]
        if rows:
            print(name, errors(rows))


def main() -> None:
    """Command line entry point."""
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("folder", type=Path, help="videos, annotations, lanes.xml, matrix.txt")
    report(parser.parse_args().folder)


if __name__ == "__main__":
    main()
