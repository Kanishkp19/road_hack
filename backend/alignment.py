"""Road centre-line geometry: local metres, resampling, bend detection. No design standards here."""
from bisect import bisect_left
from dataclasses import dataclass
from math import atan2, cos, degrees, hypot, pi, radians, sqrt
from itertools import accumulate

Point = tuple[float, float]

EARTH_M = 6_371_000          # same sphere as backend/geo.py
MIN_STEP_M = 0.5             # drop duplicate taps
STEP_M = 5.0                 # resample spacing
SMOOTH_M = 40.0              # heading moving-average window
BEND_CURVATURE = 1 / 600     # 1/m; flatter bends are ignored (the largest R_min used is 357.9 m)
MIN_DEFLECTION = radians(20)  # smaller turns are treated as trace wobble
JOIN_GAP_M = 40.0            # join same-direction bend pieces split by noise


@dataclass
class Bend:
    """One bend. `sign` is +1 for a left bend, -1 for a right bend."""

    start_m: float
    end_m: float
    deflection_deg: float
    radius_m: float
    sign: int
    path: list[Point]


def to_xy(point: Point, origin: Point) -> Point:
    """(lat, lon) to metres east and north of `origin`."""
    return (EARTH_M * radians(point[1] - origin[1]) * cos(radians(origin[0])),
            EARTH_M * radians(point[0] - origin[0]))


def to_latlon(xy: Point, origin: Point) -> Point:
    """Inverse of `to_xy`."""
    return (origin[0] + degrees(xy[1] / EARTH_M),
            origin[1] + degrees(xy[0] / (EARTH_M * cos(radians(origin[0])))))


def clean(points: list[Point]) -> list[Point]:
    """Drop points closer than MIN_STEP_M to the previous kept one."""
    kept = points[:1]
    for p in points[1:]:
        if hypot(p[0] - kept[-1][0], p[1] - kept[-1][1]) >= MIN_STEP_M:
            kept.append(p)
    return kept


def chainages(points: list[Point]) -> list[float]:
    """Distance along the line to each point."""
    steps = (hypot(b[0] - a[0], b[1] - a[1]) for a, b in zip(points, points[1:]))
    return list(accumulate(steps, initial=0.0))


def resample(points: list[Point], step: float = STEP_M) -> list[Point]:
    """Points every `step` metres along the line (the last part shorter than a step is dropped)."""
    along = chainages(points)
    out = []
    for i in range(int(along[-1] / step + 1e-9) + 1):
        s = i * step
        j = min(max(bisect_left(along, s), 1), len(points) - 1)
        a, b = points[j - 1], points[j]
        t = (s - along[j - 1]) / (along[j] - along[j - 1])
        out.append((a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])))
    return out


def headings(points: list[Point]) -> list[float]:
    """Direction of each segment in radians, unwrapped so there is no jump at +-180 degrees."""
    out: list[float] = []
    for a, b in zip(points, points[1:]):
        h = atan2(b[1] - a[1], b[0] - a[0])
        if out:
            h = out[-1] + (h - out[-1] + pi) % (2 * pi) - pi
        out.append(h)
    return out


def smooth(values: list[float], window: int = int(SMOOTH_M / STEP_M) | 1) -> list[float]:
    """Centred moving average; the window is clipped at the ends."""
    half = window // 2
    parts = (values[max(0, i - half):i + half + 1] for i in range(len(values)))
    return [sum(part) / len(part) for part in parts]


def _labels(curvature: list[float]) -> list[int]:
    """+1 / -1 where the line bends, 0 where straight, with short gaps inside a bend closed."""
    labels = [0 if abs(k) <= BEND_CURVATURE else (1 if k > 0 else -1) for k in curvature]
    max_gap = int(JOIN_GAP_M / STEP_M)
    last = None
    for i, label in enumerate(labels):
        if label:
            if last is not None and 0 < i - last - 1 <= max_gap and labels[last] == label:
                labels[last + 1:i] = [label] * (i - last - 1)
            last = i
    return labels


def _runs(labels: list[int]) -> list[tuple[int, int, int]]:
    """(first, last, sign) of each run of equal non-zero labels."""
    runs, start = [], 0
    for i in range(1, len(labels) + 1):
        if i == len(labels) or labels[i] != labels[start]:
            if labels[start]:
                runs.append((start, i - 1, labels[start]))
            start = i
    return runs


def _solve(matrix: list[list[float]]) -> list[float] | None:
    """Gaussian elimination with partial pivoting on an augmented 3x4 matrix."""
    for col in range(3):
        pivot = max(range(col, 3), key=lambda r: abs(matrix[r][col]))
        if abs(matrix[pivot][col]) < 1e-6:
            return None
        matrix[col], matrix[pivot] = matrix[pivot], matrix[col]
        for row in range(3):
            if row != col:
                factor = matrix[row][col] / matrix[col][col]
                matrix[row] = [a - factor * b for a, b in zip(matrix[row], matrix[col])]
    return [matrix[i][3] / matrix[i][i] for i in range(3)]


def fit_radius(points: list[Point]) -> float | None:
    """Least-squares (Kasa) circle radius, or None if the points do not define a circle."""
    if len(points) < 3:
        return None
    mx = sum(p[0] for p in points) / len(points)
    my = sum(p[1] for p in points) / len(points)
    rows = [(p[0] - mx, p[1] - my, 1.0) for p in points]
    rhs = [-(x * x + y * y) for x, y, _ in rows]
    matrix = [[sum(r[i] * r[j] for r in rows) for j in range(3)]
              + [sum(r[i] * z for r, z in zip(rows, rhs))] for i in range(3)]
    solved = _solve(matrix)
    if solved is None:
        return None
    d, e, f = solved
    square = d * d / 4 + e * e / 4 - f
    return sqrt(square) if square > 0 else None


def bends(points: list[Point]) -> list[Bend]:
    """Bends of a cleaned line given in local metres."""
    samples = resample(points)
    if len(samples) < 3:
        return []
    heading = smooth(headings(samples))
    curvature = [(b - a) / STEP_M for a, b in zip(heading, heading[1:])]
    trim = int(SMOOTH_M / 2 / STEP_M)
    found = []
    for first, last, sign in _runs(_labels(curvature)):
        # curvature[i] sits between segments i and i+1, i.e. at sample i+1
        deflection = abs(heading[last + 1] - heading[first])
        if deflection < MIN_DEFLECTION:
            continue
        run = samples[first + 1:last + 2]
        length = (last - first + 1) * STEP_M
        radius = fit_radius(run[trim:-trim]) or max(length - SMOOTH_M, STEP_M) / deflection
        found.append(Bend((first + 1) * STEP_M, (last + 1) * STEP_M, degrees(deflection), radius, sign, run))
    return found


def project(points: list[Point], p: Point) -> tuple[float, float]:
    """(chainage, offset) of the nearest place on the line to `p`."""
    best = (0.0, float("inf"))
    start = 0.0
    for a, b in zip(points, points[1:]):
        dx, dy = b[0] - a[0], b[1] - a[1]
        length = hypot(dx, dy)
        t = max(0.0, min(1.0, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / length**2))
        offset = hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy)
        if offset < best[1]:
            best = (start + t * length, offset)
        start += length
    return best
