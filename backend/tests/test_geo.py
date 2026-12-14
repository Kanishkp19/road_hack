from backend.geo import distance_km
from backend.video import parse_location


def test_should_read_iphone_and_android_gps_tags():
    iphone = {"com.apple.quicktime.location.ISO6709": "+18.5204+073.8567+560.000/"}
    assert parse_location(iphone) == [18.5204, 73.8567]
    assert parse_location({"location": "-33.86+151.21/"}) == [-33.86, 151.21]


def test_should_ignore_missing_or_junk_gps_tags():
    assert parse_location({}) is None
    assert parse_location({"location": "nowhere"}) is None
    assert parse_location({"location": "+00.0000+000.0000/"}) is None
    assert parse_location({"location": "+95.0+073.0/"}) is None


def test_should_measure_distance_in_km():
    assert distance_km((18.0, 73.0), (18.0, 73.0)) == 0
    assert 110 < distance_km((18.0, 73.0), (19.0, 73.0)) < 112
