"""Compare tool speeds with ground truth: CSV columns pass,true_kmh,tool_kmh."""
import argparse
import csv
from pathlib import Path

CLOSE_KMH = 5.0


def errors(rows: list[tuple[float, float]]) -> dict:
    """MAE, mean bias, worst error and share within 5 km/h for (true, tool) pairs."""
    diffs = [tool - true for true, tool in rows]
    return {
        "n": len(diffs),
        "mae": round(float(sum(map(abs, diffs))) / len(diffs), 2),
        "bias": round(float(sum(diffs)) / len(diffs), 2),
        "max_error": round(float(max(map(abs, diffs))), 2),
        "within_5": round(int(sum(abs(d) <= CLOSE_KMH for d in diffs)) / len(diffs), 3),
    }


def report(path: Path) -> dict:
    """Errors overall and per 10 km/h true-speed group. Raises ValueError if empty."""
    with path.open(newline="") as handle:
        rows = [(float(r["true_kmh"]), float(r["tool_kmh"])) for r in csv.DictReader(handle)]
    if not rows:
        raise ValueError(f"no passes in {path}")
    groups = sorted({round(true, -1) for true, _ in rows})
    return {
        "all": errors(rows),
        **{f"{g:.0f} km/h": errors([r for r in rows if round(r[0], -1) == g]) for g in groups},
    }


def main() -> None:
    """Command line entry point."""
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("csv", type=Path)
    for name, result in report(parser.parse_args().csv).items():
        print(f"{name}: {result}")


if __name__ == "__main__":
    main()
