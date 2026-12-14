"""Two-line speed measurement: interpolated line crossings to km/h."""
from collections import Counter

from backend.detector import Det

Point = tuple[float, float]
Line = tuple[Point, Point]

MIN_KMH, MAX_KMH = 3.0, 160.0
MIN_DT_S = 0.1
MAX_GAP_S = 0.5
TIMED_CLASSES = {"two_wheeler", "car", "auto", "bus", "truck", "bicycle"}


def crossing(line: Line, p0: Point, t0: float, p1: Point, t1: float) -> float | None:
    """Time at which the move p0->p1 crosses `line` within its ends, else None."""
    (ax, ay), (bx, by) = line
    dx, dy = bx - ax, by - ay
    s0 = dx * (p0[1] - ay) - dy * (p0[0] - ax)
    s1 = dx * (p1[1] - ay) - dy * (p1[0] - ax)
    if s0 == s1 or (s0 < 0) == (s1 < 0):
        return None
    frac = s0 / (s0 - s1)
    x, y = p0[0] + frac * (p1[0] - p0[0]), p0[1] + frac * (p1[1] - p0[1])
    along = ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)
    return t0 + frac * (t1 - t0) if 0 <= along <= 1 else None


class _Track:
    def __init__(self) -> None:
        self.point: Point | None = None
        self.t = 0.0
        self.crossed: dict[str, float] = {}
        self.box_px: list[float] = []  # vehicle height at each line crossing
        self.votes: Counter = Counter()
        self.conf_sum = 0.0
        self.closed = False


class SpeedMeter:
    """Feed detections frame by frame; get one passage per vehicle that crosses both lines."""

    def __init__(self, line_a: Line, line_b: Line, distance_m: float) -> None:
        """`distance_m` is the measured road distance between the two lines."""
        self.lines = {"a": line_a, "b": line_b}
        self.distance_m = distance_m
        self.tracks: dict[int, _Track] = {}
        self.rejected: Counter = Counter()

    def update(self, dets: list[Det], t: float) -> list[dict]:
        """Process one frame at time `t` seconds and return newly completed passages."""
        done = []
        for det in dets:
            track = self.tracks.setdefault(det.track_id, _Track())
            track.votes[det.cls] += 1
            track.conf_sum += det.conf
            point = ((det.x1 + det.x2) / 2, det.y2)  # ground contact point
            if not track.closed and track.point is not None:
                passage = self._advance(det.track_id, track, point, t, det.y2 - det.y1)
                if passage:
                    done.append(passage)
            track.point, track.t = point, t
        return done

    def _advance(
        self, track_id: int, track: _Track, point: Point, t: float, height: float
    ) -> dict | None:
        if track.crossed and t - track.t > MAX_GAP_S:
            return self._reject(track, "lost_between_lines")
        for name, line in self.lines.items():
            when = crossing(line, track.point, track.t, point, t)
            if when is not None and name not in track.crossed:
                track.crossed[name] = when
                track.box_px.append(height)
        if len(track.crossed) < 2:
            return None
        return self._finish_passage(track_id, track)

    def _finish_passage(self, track_id: int, track: _Track) -> dict | None:
        cls = track.votes.most_common(1)[0][0]
        if cls not in TIMED_CLASSES:
            track.closed = True
            return None
        t_a, t_b = track.crossed["a"], track.crossed["b"]
        if abs(t_b - t_a) < MIN_DT_S:
            return self._reject(track, "lines_crossed_too_fast")
        speed = 3.6 * self.distance_m / abs(t_b - t_a)
        if not MIN_KMH <= speed <= MAX_KMH:
            return self._reject(track, "implausible_speed")
        track.closed = True
        return {
            "track_id": track_id, "cls": cls, "direction": "A_to_B" if t_a < t_b else "B_to_A",
            "t_a": round(t_a, 4), "t_b": round(t_b, 4), "speed_kmh": round(speed, 1),
            "conf": round(track.conf_sum / sum(track.votes.values()), 3),
            "box_px": min(track.box_px),
        }

    def _reject(self, track: _Track, reason: str) -> None:
        track.closed = True
        self.rejected[reason] += 1

    def finish(self) -> dict[str, int]:
        """Count vehicles that crossed only one line and return all rejection counts."""
        for track in self.tracks.values():
            cls = track.votes.most_common(1)[0][0]
            if not track.closed and track.crossed and cls in TIMED_CLASSES:
                self._reject(track, "only_one_line")
        return dict(self.rejected)
