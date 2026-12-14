"""Video reading with real per-frame timestamps (phones record variable frame rate)."""
from collections.abc import Iterator
from pathlib import Path

import av
import numpy as np

MIN_FPS = 24.0
MAX_FPS = 70.0  # above this it is a slow-motion capture
MAX_DURATION_GAP_S = 1.0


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
    except (av.error.FFmpegError, IndexError) as err:
        raise VideoError(f"not a readable video file: {err}") from err
    meta = check_timestamps(sorted(pts), duration)
    return {**meta, "recorded_at": created}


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
