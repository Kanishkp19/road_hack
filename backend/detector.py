"""SWAP POINT: the only module that imports Ultralytics (YOLO26, AGPL-3.0)."""
import os
import sys
from pathlib import Path
from typing import NamedTuple

import numpy as np
from ultralytics import YOLO

# CoreML on a Mac; plain CPU on a server.
RUNTIME = os.environ.get("GATI_RUNTIME", "coreml" if sys.platform == "darwin" else "cpu")
MODELS_DIR = Path(__file__).resolve().parents[1] / "data" / "models"
CLASS_MAP = {
    "motorcycle": "two_wheeler", "car": "car", "bus": "bus", "truck": "truck",
    "bicycle": "bicycle", "person": "person",
    "cow": "animal", "dog": "animal", "horse": "animal", "sheep": "animal",
}


class Det(NamedTuple):
    """One detection; track_id is -1 when untracked."""

    track_id: int
    cls: str
    x1: float
    y1: float
    x2: float
    y2: float
    conf: float


class Detector:
    """Detector plus ByteTrack state. Use a new instance for every video."""

    def __init__(self, model: str = "yolo26s", runtime: str = RUNTIME) -> None:
        """Load `model` for `runtime` ('coreml', 'mps' or 'cpu'), exporting it on first use."""
        self.name = f"{model}-{runtime}"
        weights = MODELS_DIR / f"{model}.pt"
        if runtime == "coreml":
            package = MODELS_DIR / f"{model}.mlpackage"
            if not package.exists():
                MODELS_DIR.mkdir(parents=True, exist_ok=True)
                YOLO(weights).export(format="coreml", quantize=16, imgsz=640)
            self._model = YOLO(package, task="detect")
            self._args: dict = {}
        else:
            self._model = YOLO(weights)
            self._args = {"device": runtime}

    def track(self, frame: np.ndarray) -> list[Det]:
        """Detect and track vehicles, people and animals in a BGR frame."""
        result = self._model.track(
            frame, persist=True, tracker="bytetrack.yaml", verbose=False, **self._args
        )[0]
        return [d for d in _to_dets(result) if d.track_id >= 0]

    def detect(self, frame: np.ndarray, conf: float = 0.1) -> list[Det]:
        """Detect without tracking, at low confidence (used to decide what to blur)."""
        model = self._blur_model()
        return _to_dets(model.predict(frame, conf=conf, verbose=False, **self._args)[0])

    def _blur_model(self) -> YOLO:
        # Separate instance so prediction never disturbs the tracker state.
        if not hasattr(self, "_plain"):
            self._plain = YOLO(self._model.ckpt_path or self._model.model, task="detect")
        return self._plain


def _to_dets(result) -> list[Det]:
    boxes = result.boxes
    ids = boxes.id.int().tolist() if boxes.id is not None else [-1] * len(boxes)
    rows = zip(ids, boxes.cls.int().tolist(), boxes.xyxy.tolist(), boxes.conf.tolist())
    return [
        Det(tid, CLASS_MAP[result.names[cls]], *xyxy, conf)
        for tid, cls, xyxy, conf in rows
        if result.names[cls] in CLASS_MAP
    ]
