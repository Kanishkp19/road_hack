"""Monte Carlo of drivers on a traced road: speeds on bends and stopping for hidden conflicts.

Free-flow drivers, one at a time: no queues, no overtaking, so it suits low traffic. All
behaviour numbers are [H] screening assumptions, not calibrated to Indian traffic. A simple
model of ours, not SUMO.
"""
from math import acos, inf, sqrt
from random import Random

from backend import alignment as al

N_DRIVERS = 400
SEED = 0
DESIRED_MEAN, DESIRED_SD = 0.85, 0.10  # driver's wanted speed as a share of design speed
MIN_SHARE, MAX_SHARE, BUCKET = 0.4, 1.3, 0.05
LAT_ACCEL = 2.5            # m/s2 comfortable cornering
ACCEL, COMFORT_DECEL = 1.0, 2.0
BRAKE_DECEL = 0.35 * 9.81  # m/s2, longitudinal friction 0.35 (IRC:73 Table 11, 80-100 km/h)
HARD_DRAC = 3.0            # m/s2 needed to stop: counted as hard braking
REACTION_S = 2.5           # IRC:66-1976
STEP_M = 5.0
CLEAR_SIGHT_M = 300.0      # sight on open straight road
EDGE_SINGLE_M, EDGE_TWO_M = 2.0, 3.5  # centre line to an obstruction at the carriageway edge
P85 = 0.85


def bend_sight(radius: float, n_m: float, edge_m: float) -> float:
    """Sight distance along an inner lane with an obstruction `edge_m` from the centre line (inverse of the IRC set-back)."""
    inner = max(radius - n_m, 1.0)
    return 2 * inner * acos(max(0.0, min(1.0, (radius - edge_m) / inner)))


def _profile(cap: list[float], vmax: float) -> list[float]:
    """Speeds (m/s) every STEP_M: slow for bends at a comfortable rate, speed up at a gentle one."""
    v = [min(c, vmax) for c in cap]
    for i in range(len(v) - 2, -1, -1):
        v[i] = min(v[i], sqrt(v[i + 1] ** 2 + 2 * COMFORT_DECEL * STEP_M))
    for i in range(1, len(v)):
        v[i] = min(v[i], sqrt(v[i - 1] ** 2 + 2 * ACCEL * STEP_M))
    return v


def _drivers(rng: Random) -> list[float]:
    """Each driver's wanted share of design speed, in BUCKET steps."""
    shares = (min(max(rng.gauss(DESIRED_MEAN, DESIRED_SD), MIN_SHARE), MAX_SHARE) for _ in range(N_DRIVERS))
    return [round(s / BUCKET) * BUCKET for s in shares]


def _bend_at(bends: list[al.Bend], s: float) -> al.Bend | None:
    return next((b for b in bends if b.start_m <= s <= b.end_m), None)


def _see_distance(s_conflict: float, bends: list[al.Bend], sight) -> float:
    """Farthest distance at which a driver can see a conflict point.

    A bend between the driver and the point blocks the view beyond its start plus its own sight distance.
    """
    d = min(CLEAR_SIGHT_M, s_conflict) // STEP_M * STEP_M
    while d > 0:
        s = s_conflict - d
        limits = [max(b.start_m - s, 0.0) + sight(b) for b in bends if b.end_m > s and b.start_m < s_conflict]
        if d <= min(limits, default=CLEAR_SIGHT_M):
            return d
        d -= STEP_M
    return 0.0


def _stop_outcome(speed: float, sight_m: float) -> tuple[bool, bool]:
    """(hard braking needed, cannot stop) for a driver who sees the conflict at `sight_m` after reacting."""
    left = sight_m - speed * REACTION_S
    drac = speed**2 / (2 * left) if left > 0 else inf
    return drac > HARD_DRAC, drac > BRAKE_DECEL


def _share(flags: list[bool]) -> float:
    return round(sum(flags) / len(flags), 3)


def simulate(length_m: float, bends: list[al.Bend], rows: list[dict], conflicts: list[tuple[str, float]],
             design: dict) -> dict:
    """Per-bend expected speeds and per-conflict stopping outcomes, as built and with the set-back kept clear."""
    rng = Random(SEED)
    shares = _drivers(rng)
    count = int(length_m // STEP_M) + 1
    profiles: dict[float, list[float]] = {}
    for share in set(shares):
        cap = [sqrt(LAT_ACCEL * b.radius_m) if (b := _bend_at(bends, i * STEP_M)) else inf for i in range(count)]
        profiles[share] = _profile(cap, share * design["speed_kmh"] / 3.6)
    ssd = design["ssd_m"]
    built = lambda b: bend_sight(b.radius_m, design["n_m"], EDGE_TWO_M if design["n_m"] else EDGE_SINGLE_M)  # noqa: E731
    cleared = lambda b: max(built(b), ssd)  # noqa: E731
    out_bends = []
    for bend, row in zip(bends, rows):
        lo, hi = int(bend.start_m // STEP_M), int(bend.end_m // STEP_M) + 1
        speeds = sorted(min(profiles[s][lo:hi + 1]) * 3.6 for s in shares)
        out_bends.append({"id": row["id"], "p85_kmh": round(speeds[int(P85 * (len(speeds) - 1))]),
                          "share_over_safe": _share([v > row["safe_speed_kmh"] for v in speeds])})
    return {"drivers": N_DRIVERS, "bends": out_bends,
            "conflicts": [_conflict(kind, s, bends, profiles, shares, built, cleared, ssd) for kind, s in conflicts]}


def _conflict(kind: str, s: float, bends: list[al.Bend], profiles: dict, shares: list[float], built, cleared,
              ssd: float) -> dict:
    result: dict = {"kind": kind, "chainage_m": round(s, 1)}
    seen = _see_distance(s, bends, built)
    for name, see in (("built", seen), ("cleared", max(seen, min(_see_distance(s, bends, cleared), ssd)))):
        speeds = [profiles[sh][int(max(s - see, 0) // STEP_M)] for sh in shares]
        outcomes = [_stop_outcome(v, see) for v in speeds]
        result[name] = {"sight_m": round(see), "hard_brake": _share([o[0] for o in outcomes]),
                        "cannot_stop": _share([o[1] for o in outcomes])}
    return result
