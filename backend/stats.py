"""Per-run statistics, map score and before/after comparison."""
import numpy as np

BOOTSTRAP_N = 1000
LOW_SAMPLE = 50
BIN_KMH = 5
SEED = 0  # same input gives the same interval


def _resample(speeds: list[float]) -> np.ndarray:
    rng = np.random.default_rng(SEED)
    return rng.choice(np.asarray(speeds), size=(BOOTSTRAP_N, len(speeds)), replace=True)


def _interval(values: np.ndarray) -> list[float]:
    low, high = np.percentile(values, [5, 95])
    return [round(float(low), 1), round(float(high), 1)]


def summary(speeds: list[float], limit: int) -> dict:
    """Count, mean, median, p85 with 90% interval, max and share over the limit."""
    if not speeds:
        return {"n": 0, "low_sample": True}
    values = np.asarray(speeds)
    return {
        "n": len(speeds), "low_sample": len(speeds) < LOW_SAMPLE,
        "mean": round(float(values.mean()), 1), "median": round(float(np.median(values)), 1),
        "p85": round(float(np.percentile(values, 85)), 1),
        "p85_ci90": _interval(np.percentile(_resample(speeds), 85, axis=1)),
        "max": round(float(values.max()), 1),
        "share_over_limit": round(float((values > limit).mean()), 3),
        "share_over_limit_10": round(float((values > limit + 10).mean()), 3),
    }


def histogram(speeds: list[float]) -> list[dict]:
    """Counts in 5 km/h bins from the slowest to the fastest vehicle."""
    if not speeds:
        return []
    bins = [int(s // BIN_KMH) for s in speeds]
    return [
        {"from": i * BIN_KMH, "count": bins.count(i)} for i in range(min(bins), max(bins) + 1)
    ]


def run_stats(passages: list[dict], limit: int) -> dict:
    """Overall, per-class and per-direction summaries for one run."""
    def grouped(key: str) -> dict:
        groups: dict[str, list[float]] = {}
        for p in passages:
            groups.setdefault(p[key], []).append(p["speed_kmh"])
        return {name: summary(values, limit) for name, values in groups.items()}

    speeds = [p["speed_kmh"] for p in passages]
    return {
        "limit_kmh": limit, "overall": summary(speeds, limit),
        "by_class": grouped("cls"), "by_direction": grouped("direction"),
        "histogram": histogram(speeds),
    }


def score(overall: dict, limit: int) -> str:
    """Map colour: grey (too few vehicles), green, yellow or red."""
    if overall["n"] < LOW_SAMPLE:
        return "grey"
    if overall["p85"] <= limit:
        return "green"
    return "yellow" if overall["p85"] <= limit + 10 else "red"


def compare(before: list[float], after: list[float], limit: int) -> dict:
    """Change (after minus before) in mean, p85 and share over limit, with 90% intervals."""
    if not before or not after:
        raise ValueError("both runs need at least one measured vehicle")
    metrics = {
        "mean": lambda v, axis=None: v.mean(axis=axis),
        "p85": lambda v, axis=None: np.percentile(v, 85, axis=axis),
        "share_over_limit": lambda v, axis=None: (v > limit).mean(axis=axis),
    }
    samples_b, samples_a = _resample(before), _resample(after)
    result = {}
    for name, fn in metrics.items():
        change = float(fn(np.asarray(after)) - fn(np.asarray(before)))
        spread = fn(samples_a, axis=1) - fn(samples_b, axis=1)
        low, high = np.percentile(spread, [5, 95])
        result[name] = {"delta": round(change, 3), "ci90": [round(float(low), 3), round(float(high), 3)]}
    return result
