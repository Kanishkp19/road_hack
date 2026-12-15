"""Standards, rules and API tests for the road check."""
import pytest
from fastapi.testclient import TestClient

from backend import alignment as al
from backend import app as api
from backend import roadcheck as rc
from backend.tests.roads import road, taps

ORIGIN = (13.0, 80.2)
END = 150 + 100 * 1.5708  # chainage where the 100 m, 90 degree arc ends


def latlon(line, s):
    """(lat, lon) of the point `s` metres along a fine synthetic line."""
    return al.to_latlon(al.resample(line, 1.0)[int(s)], ORIGIN)


def plan(speed=80, radius=100, features=()):
    """150 m straight, 90 degree left arc, 500 m straight; features are (kind, chainage)."""
    line = road(("line", 150), ("arc", radius, 90), ("line", 500))
    return {"name": "Test", "design_speed_kmh": speed, "terrain": "plain_rolling", "lanes": "two",
            "road": [al.to_latlon(p, ORIGIN) for p in taps(line)],
            "features": [{"kind": k, "at": latlon(line, s)} for k, s in features]}


def rules(result):
    return [(f["rule"], f["severity"]) for f in result["findings"] if f["rule"] != "curve_radius"]


def test_published_values():
    assert rc.r_min(50, "plain_rolling") == pytest.approx(89.5, abs=0.1)
    assert rc.r_min(80, "plain_rolling") == pytest.approx(229.1, abs=0.1)
    assert rc.r_min(100, "plain_rolling") == pytest.approx(357.9, abs=0.1)
    assert rc.r_min(50, "hilly") == pytest.approx(78.7, abs=0.1)
    assert [rc.ssd(v) for v in (50, 80, 100)] == [60, 120, 180]
    assert rc.ssd_formula(50, 0.37) == pytest.approx(61.4, abs=0.1)
    assert rc.ssd_formula(100, 0.35) == pytest.approx(182.0, abs=0.1)
    assert rc.setback(230, 120, 1.75) == pytest.approx(9.59, abs=0.01)
    assert rc.setback(90, 60, 1.75) == pytest.approx(6.80, abs=0.01)
    assert rc.setback(90, 60, 0) == pytest.approx(4.95, abs=0.01)
    assert [rc.safe_speed(r, "plain_rolling") for r in (60, 100)] == [40, 52]


def test_sharp_bend_fails():
    result = rc.check(plan())
    [bend] = result["bends"]
    assert bend["status"] == "fail"
    assert 97 <= bend["radius_m"] <= 103
    assert 51 <= bend["safe_speed_kmh"] <= 53
    [finding] = result["findings"]
    assert (finding["rule"], finding["severity"]) == ("curve_radius", "high")


def test_borderline_and_ok_bends():
    assert rc.check(plan(speed=50, radius=95))["bends"][0]["status"] == "warn"
    assert rc.check(plan(speed=40))["bends"][0]["status"] == "ok"


@pytest.mark.parametrize("s, expected", [
    (END + 50, [("conflict_near_bend", "medium")]),
    (150 + 78, [("conflict_near_bend", "high")]),
    (END + 300, []),
])
def test_uturn_near_bend(s, expected):
    assert rules(rc.check(plan(features=[("uturn", s)]))) == expected


def test_feature_off_road():
    data = plan()
    x, y = al.to_xy(data["road"][0], ORIGIN)
    data["features"] = [{"kind": "uturn", "at": al.to_latlon((x + 40, y - 60), ORIGIN)}]
    assert rules(rc.check(data)) == [("feature_off_road", "info")]


def test_school_needs_a_crossing():
    at = END + 250
    assert rules(rc.check(plan(features=[("school", at), ("crossing", at + 80)]))) == []
    assert rules(rc.check(plan(features=[("school", at), ("crossing", at + 150)]))) == [("school_no_crossing", "medium")]


def test_sparse_bend_is_unsure():
    line = road(("line", 150), ("arc", 60, 90), ("line", 150))
    data = {**plan(), "road": [al.to_latlon(p, ORIGIN) for p in taps(line, every=40)]}
    result = rc.check(data)
    assert result["bends"][0]["status"] == "unsure"
    assert result["warnings"]


def test_too_short_road():
    with pytest.raises(ValueError):
        rc.check({**plan(), "road": [ORIGIN, (13.00005, 80.2)]})


def test_api():
    client = TestClient(api.app)
    good = client.post("/roadcheck", json=plan(features=[("uturn", END + 50)]))
    assert good.status_code == 200
    assert {"bends", "findings", "design"} <= good.json().keys()
    for bad in ({"road": [ORIGIN]}, {"design_speed_kmh": 70}, {"road": [ORIGIN, (13.00009, 80.2)]},
                {"road": [ORIGIN, (95, 80.2)]}):
        assert client.post("/roadcheck", json={**plan(), **bad}).status_code == 422


def sim(speed=80, s=None):
    result = rc.check(plan(speed=speed, features=[("uturn", s)] if s else []))["simulation"]
    return result["conflicts"][0] if s else result


def test_simulation_is_repeatable_and_bend_speeds_are_capped():
    first = sim()
    assert first == sim()
    [bend] = first["bends"]
    assert bend["p85_kmh"] < 65 and first["drivers"] == 400  # a 100 m bend caps an 80 km/h road


def test_hidden_uturn_in_bend_is_dangerous_but_clearing_the_set_back_helps():
    c = sim(80, 150 + 78)
    assert c["built"]["cannot_stop"] > 0.9 and c["cleared"]["cannot_stop"] < 0.1
    assert c["cleared"]["sight_m"] <= 120  # the set-back only guarantees one stopping distance


def test_uturn_far_from_bends_is_not_a_problem():
    c = sim(80, END + 300)
    assert c["built"] == c["cleared"] and c["built"]["cannot_stop"] == 0
