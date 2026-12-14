import random

import pytest

from backend.detector import Det
from backend.pipeline import warnings_for
from backend.speed import SpeedMeter
from backend.stats import compare, score, summary
from backend.video import VideoError, check_timestamps

# 20 px per metre, lines 25 m apart, vehicles move down the image.
LINE_A = ((0, 200), (400, 200))
LINE_B = ((0, 700), (400, 700))
DISTANCE_M = 25.0


def drive(kmh, *, jitter=False, reverse=False, start=0, stop=900, cls="car", x=200):
    rng = random.Random(1)
    meter, passages, t = SpeedMeter(LINE_A, LINE_B, DISTANCE_M), [], 0.0
    px_per_s = kmh / 3.6 * 20
    while (y := start + px_per_s * t) < stop:
        y = stop - y if reverse else y
        passages += meter.update([Det(1, cls, x - 20, y - 40, x + 20, y, 0.9)], t)
        t += 1 / 30 + (rng.uniform(-0.012, 0.012) if jitter else 0)
    return passages, meter.finish()


@pytest.mark.parametrize("kwargs", [{}, {"jitter": True}, {"reverse": True}])
def test_measures_50_kmh(kwargs):
    passages, rejected = drive(50, **kwargs)
    assert passages[0]["speed_kmh"] == pytest.approx(50, abs=0.25)
    assert passages[0]["direction"] == ("B_to_A" if kwargs.get("reverse") else "A_to_B")
    assert rejected == {}


def test_one_line_only_is_rejected():
    assert drive(50, stop=500) == ([], {"only_one_line": 1})


def test_outside_segment_and_people_are_ignored():
    assert drive(50, x=900) == ([], {})
    assert drive(5, cls="person") == ([], {})


def test_implausible_speed_is_rejected():
    assert drive(250) == ([], {"implausible_speed": 1})


def test_far_lines_are_flagged():
    assert warnings_for([{"box_share": 0.05}], 25) == ["lines_far"]
    assert warnings_for([{"box_share": 0.2}], 25) == [] and warnings_for([], 25) == []
    assert warnings_for([], 8) == ["lines_close"]
    assert drive(50)[0][0]["box_px"] == 40


def test_stats_score_and_compare():
    speeds = [40.0] * 50 + [60.0] * 50
    stats = summary(speeds, limit=50)
    assert stats["p85"] == 60 and stats["share_over_limit"] == 0.5
    assert score(stats, 50) == "yellow" and score(stats, 30) == "red"
    assert score(summary([99.0], 30), 30) == "grey"
    assert compare(speeds, [40.0] * 100, 50)["p85"]["delta"] == -20


@pytest.mark.parametrize("pts, message", [
    ([i / 15 for i in range(30)], "too low"),
    ([i / 240 for i in range(30)], "slow motion"),
    ([0, 0.033, 0.033], "share a timestamp"),
])
def test_unusable_timestamps(pts, message):
    with pytest.raises(VideoError, match=message):
        check_timestamps(pts, 0)
