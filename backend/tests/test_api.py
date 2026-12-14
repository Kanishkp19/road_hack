"""API flow with a stand-in detector and a temporary data folder."""
import av
import pytest
from fastapi.testclient import TestClient

from backend import app as api
from backend import db, pipeline
from backend.fixes import suggest
from backend.tests.test_pipeline_smoke import FakeDetector, clip  # noqa: F401 (fixture)

LINES = {"line_a": [[0, 80], [320, 80]], "line_b": [[0, 180], [320, 180]], "distance_m": 10}
SITE = {"name": "Test school", "road_type": "village", "place_type": "school", "limit_kmh": 30}


@pytest.fixture
def client(tmp_path, monkeypatch):
    monkeypatch.setattr(db, "DATA_DIR", tmp_path / "data")
    monkeypatch.setattr(pipeline, "Detector", FakeDetector)
    monkeypatch.setattr(api, "Detector", FakeDetector)
    return TestClient(api.app)


def test_upload_calibrate_results(client, clip):  # noqa: F811
    site = client.post("/sites", json=SITE).json()
    with clip.open("rb") as handle:
        run = client.post(f"/sites/{site['id']}/runs", files={"video": ("a.mp4", handle)}).json()
    assert client.get(f"/runs/{run['id']}/frame.jpg").status_code == 200
    assert client.post(f"/runs/{run['id']}/calibrate", json=LINES).status_code == 202
    done = client.get(f"/runs/{run['id']}").json()
    assert done["status"] == "done", done["error"]
    passage = done["passages"][0]
    assert client.get(f"/runs/{run['id']}/stills/{passage['id']}.jpg").status_code == 200
    assert "43." in client.get(f"/runs/{run['id']}/passages.csv").text
    assert not list(db.run_dir(run["id"]).glob("video.*"))  # raw video deleted
    assert client.get(f"/sites/{site['id']}").json()["score"] == "grey"
    assert client.get(f"/sites/{site['id']}/compare").status_code == 404


def test_bad_input_is_refused(client):
    assert client.post("/sites", json={**SITE, "limit_kmh": 500}).status_code == 422
    site = client.post("/sites", json=SITE).json()
    bad = client.post(f"/sites/{site['id']}/runs", files={"video": ("a.mp4", b"not a video")})
    assert bad.status_code == 400
    assert client.get("/runs/99").status_code == 404


def test_restart_fails_leftover_runs(client):
    site = client.post("/sites", json=SITE).json()
    with db.connect() as conn:
        conn.execute("INSERT INTO run (site_id, label, status) VALUES (?, 'before', 'processing')", (site["id"],))
    with client:  # runs the startup hook
        assert client.get("/runs/1").json()["status"] == "failed"


def test_highways_never_get_a_hump():
    for place in ("school", "market", "habitation", "other"):
        ids = [r["id"] for r in suggest("NH", place, "red")]
        assert ids and "village-hump" not in ids


def _tagged(source, target, location):
    """Copy a clip, adding the GPS tag a phone would write."""
    with av.open(str(source)) as src, av.open(str(target), "w") as out:
        out.metadata["location"] = location
        stream = out.add_stream_from_template(src.streams.video[0])
        for packet in src.demux(src.streams.video[0]):
            if packet.dts is not None:
                packet.stream = stream
                out.mux(packet)


def test_should_pin_site_from_video_gps_and_flag_a_distant_video(client, clip, tmp_path):  # noqa: F811
    site = client.post("/sites", json=SITE).json()
    for name, location, far in (("a.mp4", "+18.5204+073.8567/", False), ("b.mp4", "+19.0760+072.8777/", True)):
        _tagged(clip, tmp_path / name, location)
        with (tmp_path / name).open("rb") as handle:
            run = client.post(f"/sites/{site['id']}/runs", files={"video": (name, handle)}).json()
        assert ("km_from_pin" in run["video_meta"]) is far
    assert client.get(f"/sites/{site['id']}").json()["lat"] == 18.5204


def test_should_move_pin_and_reject_bad_coordinates(client):
    site = client.post("/sites", json=SITE).json()
    path = f"/sites/{site['id']}/location"
    assert client.post(path, json={"lat": 12.9, "lon": 77.6}).json()["lat"] == 12.9
    assert client.post(path, json={"lat": 100, "lon": 0}).status_code == 422
