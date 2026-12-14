"""Traffic-calming suggestions: a filter over fixes.json."""
import json
from pathlib import Path

RULES = json.loads(Path(__file__).with_name("fixes.json").read_text())


def suggest(road_type: str, place_type: str, severity: str) -> list[dict]:
    """Rules matching the road, place and score ('yellow' or 'red'; others give none)."""
    return [
        rule for rule in RULES
        if road_type in rule["road_types"] and place_type in rule["place_types"]
        and severity in rule["severity"]
    ]
