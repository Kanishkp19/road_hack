"""Video reading with real per-frame timestamps (phones record variable frame rate)."""
import re
from collections.abc import Iterator
from pathlib import Path

import av
import numpy as np

MIN_FPS = 24.0
MAX_FPS = 70.0  # above this it is a slow-motion capture
MAX_DURATION_GAP_S = 1.0
# ISO 6709 as written by phones, e.g. "+18.5204+073.8567+560.000/"
ISO6709 = re.compile(r"^([+-]\d{1,2}(?:\.\d+)?)([+-]\d{1,3}(?:\.\d+)?)")
LOCATION_KEYS = ("com.apple.quicktime.location.ISO6709", "location")


class VideoError(ValueError):
    """The file cannot be used for speed measurement; the message says why."""


def probe(path: Path) -> dict:
    """Check timestamps without decoding.

    Returns frame count, duration and frame-interval figures.
    Raises VideoError for unreadable, low-rate, slow-motion or re-timed files.
    """
    try:
        with av.open(str(path)) as container:
            stream = container.streams.video[0]
            pts = [float(p.pts * p.time_base) for p in container.demux(stream) if p.pts is not None]
            duration = container.duration / av.time_base if container.duration else 0.0
            created = container.metadata.get("creation_time")
            location = parse_location(container.metadata)
    except (av.error.FFmpegError, IndexError) as err:
        raise VideoError("not a readable video file; upload an .mp4 or .mov straight from the phone") from err
    meta = check_timestamps(sorted(pts), duration)
    return {**meta, "recorded_at": created, "location": location}


def parse_location(tags: dict) -> list[float] | None:
    """[lat, lon] from the video's GPS tag, or None if it has no usable one."""
    for key in LOCATION_KEYS:
        found = ISO6709.match(tags.get(key, ""))
        if found:
            lat, lon = float(found[1]), float(found[2])
            if -90 <= lat <= 90 and -180 <= lon <= 180 and (lat, lon) != (0.0, 0.0):
                return [lat, lon]
    return None


def check_timestamps(pts: list[float], duration: float) -> dict:
    """Validate sorted presentation times. Raises VideoError with the reason."""
    if len(pts) < 2:
        raise VideoError("video has fewer than 2 frames")
    gaps = np.diff(pts)
    if np.any(gaps <= 0):
        raise VideoError("frames share a timestamp; re-record in normal video mode")
    median = float(np.median(gaps))
    fps = 1.0 / median
    if fps < MIN_FPS - 0.5:
        raise VideoError(f"{fps:.0f} fps is too low; record at 30 or 60 fps")
    if fps > MAX_FPS:
        raise VideoError(f"{fps:.0f} fps looks like slow motion; use normal video mode")
    span = pts[-1] - pts[0] + median
    if duration and abs(duration - span) > MAX_DURATION_GAP_S:
        raise VideoError("playback time differs from frame times (slow-mo or time-lapse)")
    return {
        "frames": len(pts), "duration_s": round(span, 3), "fps": round(fps, 2),
        "median_dt_ms": round(median * 1000, 2),
        "p99_dt_ms": round(float(np.percentile(gaps, 99)) * 1000, 2),
    }


def frames(path: Path) -> Iterator[tuple[np.ndarray, float]]:
    """Yield (upright BGR image, time in seconds) for every frame."""
    with av.open(str(path)) as container:
        stream = container.streams.video[0]
        stream.thread_type = "AUTO"
        last = float("-inf")
        for frame in container.decode(stream):
            if frame.time is None or frame.time <= last:
                raise VideoError("timestamps go backwards; re-record the video")
            last = frame.time
            image = frame.to_ndarray(format="bgr24")
            turns = (round(frame.rotation / 90) % 4) if frame.rotation else 0
            yield (np.ascontiguousarray(np.rot90(image, turns)) if turns else image), last
