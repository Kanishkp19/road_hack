"""Whole pipeline on a generated clip, with a stand-in detector (no model needed)."""
import av
import numpy as np
import pytest

from backend.detector import Det
from backend.pipeline import analyse
from backend.privacy import blur
from backend.validate import report
from backend.video import frames

FPS = 30


class FakeDetector:
    name = "fake"

    def __init__(self):
        self.i = -1

    def track(self, image):
        self.i += 1
        y = 40 + self.i * 4  # 4 px per frame; 100 px = 10 m, so 43.2 km/h
        return [Det(1, "car", 140, y - 30, 180, y, 0.9)]

    def detect(self, image):
        return []


@pytest.fixture
def clip(tmp_path):
    path = tmp_path / "clip.mp4"
    with av.open(str(path), "w") as out:
        stream = out.add_stream("libx264", rate=FPS)
        stream.width, stream.height, stream.pix_fmt = 320, 240, "yuv420p"
        for i in range(50):
            image = np.full((240, 320, 3), i * 4, dtype=np.uint8)
            out.mux(stream.encode(av.VideoFrame.from_ndarray(image, format="bgr24")))
        out.mux(stream.encode())
    return path


def test_pipeline_writes_evidence(clip, tmp_path):
    out = tmp_path / "out"
    result = analyse(clip, ((0, 80), (320, 80)), ((0, 180), (320, 180)), 10, 30, out, FakeDetector())
    assert result["passages"][0]["speed_kmh"] == pytest.approx(43.2, abs=0.2)
    assert (out / "stills/0.jpg").exists() and (out / "passages.csv").exists()
    assert result["stats"]["video"]["fps"] == 30
    assert len(list(frames(clip))) == 50


def test_blur_hides_plate_area():
    image = np.random.default_rng(0).integers(0, 255, (100, 100, 3), dtype=np.uint8)
    out = blur(image, [Det(1, "car", 10, 10, 90, 90, 0.9)])
    assert out[75:90, 20:80].std() < image[75:90, 20:80].std() / 2
    assert np.array_equal(out[:40], image[:40])


def test_validation_report(tmp_path):
    path = tmp_path / "ride.csv"
    path.write_text("pass,true_kmh,tool_kmh\n1,30,32\n2,40,39\n")
    assert report(path)["all"] == {"n": 2, "mae": 1.5, "bias": 0.5, "max_error": 2.0, "within_5": 1.0}


def test_should_report_progress(clip, tmp_path):  # noqa: F811
    done = []
    analyse(clip, ((0, 80), (320, 80)), ((0, 180), (320, 180)), 10, 30, tmp_path,
            detector=FakeDetector(), progress=done.append)
    assert done == sorted(done) and 0 < done[-1] <= 1.0
