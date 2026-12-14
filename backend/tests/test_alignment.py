"""Geometry tests on synthetic roads."""
from math import cos, pi, radians, sin

import pytest

from backend import alignment as al
from backend.tests.roads import road, taps


def test_round_trip_latlon():
    origin = (13.0, 80.2)
    lat, lon = al.to_latlon(al.to_xy((13.012, 80.213), origin), origin)
    assert (lat, lon) == pytest.approx((13.012, 80.213), abs=1e-7)


def test_resample_evens_out_spacing():
    out = al.resample([(0, 0), (7, 0), (100, 0)])
    assert len(out) == 21
    assert [p[0] for p in out] == pytest.approx([5 * i for i in range(21)])


def test_headings_do_not_jump_at_180_degrees():
    line = [(0.0, 0.0)]
    for deg in range(170, 195, 5):
        line.append((line[-1][0] + cos(radians(deg)), line[-1][1] + sin(radians(deg))))
    heads = al.headings(line)
    assert max(abs(b - a) for a, b in zip(heads, heads[1:])) < 0.1
    assert heads[-1] > pi


@pytest.mark.parametrize("radius, turn", [(100, 90), (60, 120), (230, 45), (400, 30)])
def test_clean_arcs(radius, turn):
    found = al.bends(taps(road(("line", 150), ("arc", radius, turn), ("line", 150))))
    assert len(found) == 1
    assert found[0].radius_m == pytest.approx(radius, rel=0.03)
    assert found[0].deflection_deg == pytest.approx(turn, abs=3)


@pytest.mark.parametrize("radius, turn", [(100, 90), (60, 120)])
def test_noisy_arcs(radius, turn):
    line = road(("line", 150), ("arc", radius, turn), ("line", 150))
    close = 0
    for seed in range(40):
        found = al.bends(taps(line, noise_m=1.0, seed=seed))
        assert len(found) == 1
        close += abs(found[0].radius_m - radius) <= 0.15 * radius
    assert close >= 34


def test_noisy_straight_has_no_bends():
    line = road(("line", 1000))
    assert [al.bends(taps(line, noise_m=1.0, seed=seed)) for seed in range(30)] == [[]] * 30


def test_s_bend_is_two_bends():
    found = al.bends(taps(road(("line", 100), ("arc", 100, 60), ("line", 50), ("arc", 100, -60), ("line", 100))))
    assert [b.sign for b in found] == [1, -1]


def test_project_feature_onto_straight():
    chainage, offset = al.project([(0, 0), (200, 0)], (100, 20))
    assert chainage == pytest.approx(100, abs=1)
    assert offset == pytest.approx(20, abs=0.5)
