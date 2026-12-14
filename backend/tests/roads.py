"""Synthetic roads in local metres for the road check tests."""
from math import cos, hypot, radians, sin
from random import Random

from backend.alignment import Point, resample

TAP_M = 15.0


def road(*parts: tuple) -> list[Point]:
    """Fine-grained line heading east from (0, 0). Parts: ("line", m) or ("arc", radius, degrees; + is left)."""
    x = y = heading = 0.0
    points = [(x, y)]
    for part in parts:
        if part[0] == "line":
            length, turn = part[1], 0.0
        else:
            length, turn = part[1] * radians(abs(part[2])), radians(part[2])
        steps = max(1, int(length))
        for _ in range(steps):
            heading += turn / steps
            mid = heading - turn / steps / 2
            x += length / steps * cos(mid)
            y += length / steps * sin(mid)
            points.append((x, y))
    return points


def taps(line: list[Point], noise_m: float = 0.0, seed: int = 0, every: float = TAP_M) -> list[Point]:
    """What a user would tap: a point every `every` metres plus the end, with Gaussian noise."""
    picked = resample(line, every)
    if hypot(picked[-1][0] - line[-1][0], picked[-1][1] - line[-1][1]) > 1:
        picked.append(line[-1])
    rng = Random(seed)
    return [(x + rng.gauss(0, noise_m), y + rng.gauss(0, noise_m)) for x, y in picked]
