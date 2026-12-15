"""Screen a planned road layout against IRC curve and sight distance values.

A screening aid, not a road safety audit (IRC:SP:88). [H] marks our own heuristics.
"""
from math import cos, floor, pi, sqrt

from backend import alignment as al
from backend import trafficsim

SIDE_FRICTION = 0.15                                  # IRC:73-1980 para 9.4.1
SUPERELEVATION = {"plain_rolling": 0.07, "hilly": 0.10}  # IRC:73-1980 para 9.3.1
# IRC:66-1976 Table 1 = IRC:73-1980 Table 11, design values in metres
SSD_M = {20: 20, 25: 25, 30: 30, 40: 45, 50: 60, 60: 80, 65: 90, 80: 120, 100: 180}
REACTION_S = 2.5
# Distance from the centre line to the inner lane centre: IRC:73-1980 para 9.7.2 and Table 7
LANE_OFFSET_M = {"single": 0.0, "two": 1.75}
WARN_FACTOR = 1.15            # [H] measured radius error of a hand trace
MIN_BEND_POINTS = 4           # [H] fewer taps on a bend and its radius is unsure
OFF_ROAD_M = 30.0             # [H] a feature further than this is not on this road
SCHOOL_CROSSING_M = 100       # [H] unconfirmed: IRC:103 and IRC:SP:32 not read
MIN_LENGTH_M, MAX_LENGTH_M = 50, 20_000
NAMES = {"uturn": "U-turn", "merge": "merge", "crossing": "crossing", "school": "school"}
DISCLAIMER = ("Screening aid from a hand-traced layout. Not a road safety audit (IRC:SP:88) or a design check. "
              "Confirm every finding against the design drawings.")


def r_min(speed_kmh: float, terrain: str) -> float:
    """Minimum curve radius in metres, R = V^2 / 127(e+f)."""
    return speed_kmh**2 / (127 * (SUPERELEVATION[terrain] + SIDE_FRICTION))


def ssd(speed_kmh: int) -> int:
    """Published stopping sight distance for an IRC design speed."""
    return SSD_M[speed_kmh]


def ssd_formula(speed_kmh: float, friction: float) -> float:
    """SSD = 0.278 V t + V^2 / 254 f (shown for the report; the rules use the published table)."""
    return 0.278 * speed_kmh * REACTION_S + speed_kmh**2 / (254 * friction)


def setback(radius_m: float, sight_m: float, n_m: float) -> float:
    """Clear distance needed from the centre line on the inside of a bend (IRC:73-1980 para 9.7.2)."""
    inner = radius_m - n_m
    return radius_m - inner * cos(min(sight_m / (2 * inner), pi))  # capped so it never shrinks again


def safe_speed(radius_m: float, terrain: str) -> int:
    """Highest speed in km/h the radius supports, rounded down (advisory use is [H])."""
    return floor(sqrt(127 * radius_m * (SUPERELEVATION[terrain] + SIDE_FRICTION)))


def _where(origin: al.Point, line: list[al.Point], chainage: float) -> dict:
    along = al.chainages(line)
    i = next((i for i, s in enumerate(along) if s >= chainage), len(line) - 1) or 1
    a, b = line[i - 1], line[i]
    t = (chainage - along[i - 1]) / (along[i] - along[i - 1])
    lat, lon = al.to_latlon((a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])), origin)
    return {"chainage_m": round(chainage, 1), "lat": round(lat, 6), "lon": round(lon, 6)}


def _bend_row(number: int, bend: al.Bend, plan: dict, design: dict, taps: list[float], origin: al.Point) -> dict:
    traced = sum(bend.start_m <= s <= bend.end_m for s in taps)
    status = ("unsure" if traced < MIN_BEND_POINTS
              else "fail" if bend.radius_m < design["r_min_m"]
              else "warn" if bend.radius_m < WARN_FACTOR * design["r_min_m"] else "ok")
    radius = max(bend.radius_m, design["n_m"] + 1)
    return {
        "id": number, "start_m": round(bend.start_m, 1), "end_m": round(bend.end_m, 1),
        "deflection_deg": round(bend.deflection_deg, 1), "radius_m": round(bend.radius_m, 1),
        "traced_points": traced, "status": status,
        "safe_speed_kmh": safe_speed(bend.radius_m, plan["terrain"]),
        "setback_m": round(setback(radius, design["ssd_m"], design["n_m"]), 1),
        "setback_exact": design["ssd_m"] <= bend.end_m - bend.start_m,
        "path": [al.to_latlon(p, origin) for p in bend.path],
    }


def _curve_finding(row: dict, plan: dict, design: dict) -> dict:
    need, speed = round(design["r_min_m"]), plan["design_speed_kmh"]
    return {
        "rule": "curve_radius", "severity": "high" if row["status"] == "fail" else "medium", "bend": row["id"],
        "why": f"Bend radius about {row['radius_m']:.0f} m; {speed} km/h needs at least {need} m.",
        "change": f"Flatten the bend to at least {need} m radius, or design this stretch for "
                  f"{row['safe_speed_kmh']} km/h or less with curve warning signs.",
        "basis": f"IRC:73-1980 para 9.4.1, R = V^2 / 127(e+f), e = {design['e']:.2f}, f = {design['f']:.2f}",
    }


def _curve_rule(rows: list[dict], plan: dict, design: dict) -> list[tuple[float, dict]]:
    return [((r["start_m"] + r["end_m"]) / 2, _curve_finding(r, plan, design))
            for r in rows if r["status"] in ("fail", "warn")]


def _off_road(kind: str, offset: float) -> dict:
    return {
        "rule": "feature_off_road", "severity": "info", "bend": None,
        "why": f"The {NAMES[kind]} point is {offset:.0f} m from the traced road, so it was not checked.",
        "change": "Move the point onto the road, or extend the trace to reach it.",
        "basis": f"Our screening limit of {OFF_ROAD_M:.0f} m",
    }


def _conflict(kind: str, s: float, rows: list[dict], plan: dict, design: dict) -> dict | None:
    sight = design["ssd_m"]
    inside = [r for r in rows if r["start_m"] <= s <= r["end_m"]]
    near = inside or [r for r in rows if r["start_m"] - sight <= s <= r["end_m"] + sight]
    if not near:
        return None
    place = "on" if inside else "within one stopping distance of"
    return {
        "rule": "conflict_near_bend", "severity": "high" if inside else "medium", "bend": near[0]["id"],
        "why": f"The {NAMES[kind]} is {place} bend {near[0]['id']}. A driver coming round this bend may not see a "
               f"vehicle turning or a person crossing in time to stop (stopping distance at "
               f"{plan['design_speed_kmh']} km/h is {sight} m).",
        "change": f"Move it at least {sight} m clear of the bend, or lower the approach speed and add warning signs.",
        "basis": "Our screening rule, derived from stopping sight distance (IRC:66-1976); "
                 "no IRC minimum distance confirmed",
    }


def _school(s: float, crossings: list[float]) -> dict | None:
    if any(abs(s - c) <= SCHOOL_CROSSING_M for c in crossings):
        return None
    return {
        "rule": "school_no_crossing", "severity": "medium", "bend": None,
        "why": f"No crossing within {SCHOOL_CROSSING_M} m of the school along the road.",
        "change": "Add a marked pedestrian crossing near the school gate, with school zone signs.",
        "basis": f"Our screening value of {SCHOOL_CROSSING_M} m, unconfirmed (IRC:103-2012 and IRC:SP:32 not read)",
    }


def _feature_rules(plan: dict, design: dict, rows: list[dict], placed: list, line: list[al.Point],
                   origin: al.Point) -> list:
    crossings = [s for kind, s, d in placed if kind == "crossing" and d <= OFF_ROAD_M]
    out = []
    for kind, s, offset in placed:
        if offset > OFF_ROAD_M:
            finding = _off_road(kind, offset)
        elif kind == "school":
            finding = _school(s, crossings)
        else:
            finding = _conflict(kind, s, rows, plan, design)
        if finding:
            out.append((s, finding))
    return out


def _design(plan: dict) -> dict:
    speed = plan["design_speed_kmh"]
    return {"speed_kmh": speed, "ssd_m": ssd(speed), "r_min_m": round(r_min(speed, plan["terrain"]), 1),
            "e": SUPERELEVATION[plan["terrain"]], "f": SIDE_FRICTION, "n_m": LANE_OFFSET_M[plan["lanes"]]}


def check(plan: dict) -> dict:
    """Run all four rules on a plan (`RoadPlan` as a dict). Raises ValueError on an unusable length."""
    origin = tuple(plan["road"][0])
    line = al.clean([al.to_xy(p, origin) for p in plan["road"]])
    length = al.chainages(line)[-1]
    if not MIN_LENGTH_M <= length <= MAX_LENGTH_M:
        raise ValueError(f"trace a road between {MIN_LENGTH_M} m and {MAX_LENGTH_M // 1000} km long; "
                         f"this one is {length:.0f} m")
    design, taps = _design(plan), al.chainages(line)
    found_bends = al.bends(line)
    rows = [_bend_row(i, b, plan, design, taps, origin) for i, b in enumerate(found_bends, 1)]
    placed = [(f["kind"], *al.project(line, al.to_xy(f["at"], origin))) for f in plan["features"]]
    found = _curve_rule(rows, plan, design) + _feature_rules(plan, design, rows, placed, line, origin)
    conflicts = [(k, s) for k, s, d in placed if k != "school" and d <= OFF_ROAD_M]
    findings = [{**f, "where": _where(origin, line, s)} for s, f in sorted(found, key=lambda x: x[0])]
    warnings = [f"Bend {r['id']} has only {r['traced_points']} traced points; add points every 10 to 20 m "
                "for a reliable radius." for r in rows if r["status"] == "unsure"]
    return {"length_m": round(length, 1), "design": design, "bends": rows, "findings": findings,
            "warnings": warnings, "disclaimer": DISCLAIMER,
            "simulation": trafficsim.simulate(length, found_bends, rows, conflicts, design)}
