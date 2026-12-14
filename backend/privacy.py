"""Blur faces and number-plate areas in anything written for people to see."""
import argparse
from functools import cache
from pathlib import Path

import cv2
import numpy as np
import requests

from backend.detector import MODELS_DIR, Det

FACE_MODEL = MODELS_DIR / "face_detection_yunet_2023mar.onnx"
FACE_URL = (
    "https://media.githubusercontent.com/media/opencv/opencv_zoo/main/models/"
    "face_detection_yunet/face_detection_yunet_2023mar.onnx"
)
FACE_CONF = 0.6
HEAD_PART = 0.25  # top of every person box, in case the face model misses
PLATE_PART = 0.35  # bottom of every vehicle box, where plates sit
# Two-wheeler plates sit anywhere from headlight height down (checked on real footage).
TWO_WHEELER_PART = 0.75
VEHICLES = {"two_wheeler", "car", "auto", "bus", "truck"}
BLOCKS = 6

Box = tuple[float, float, float, float]


def _download(url: str, path: Path) -> None:
    # requests ships its own CA bundle; urllib fails on python.org Python without certificates.
    response = requests.get(url, timeout=60)
    response.raise_for_status()
    partial = path.with_suffix(".part")
    partial.write_bytes(response.content)
    partial.replace(path)


@cache
def _face_model() -> "cv2.FaceDetectorYN":
    if not FACE_MODEL.exists():
        MODELS_DIR.mkdir(parents=True, exist_ok=True)
        _download(FACE_URL, FACE_MODEL)
    return cv2.FaceDetectorYN.create(str(FACE_MODEL), "", (320, 320), FACE_CONF)


def _faces(image: np.ndarray) -> list[Box]:
    model = _face_model()
    model.setInputSize((image.shape[1], image.shape[0]))
    _, found = model.detect(image)
    return [] if found is None else [(x, y, x + w, y + h) for x, y, w, h in found[:, :4]]


def _pixelate(image: np.ndarray, box: Box) -> None:
    height, width = image.shape[:2]
    x1, y1 = max(int(box[0]), 0), max(int(box[1]), 0)
    x2, y2 = min(int(box[2]) + 1, width), min(int(box[3]) + 1, height)
    if x2 <= x1 or y2 <= y1:
        return
    region = image[y1:y2, x1:x2]
    small = cv2.resize(region, (BLOCKS, BLOCKS), interpolation=cv2.INTER_AREA)
    image[y1:y2, x1:x2] = cv2.resize(small, (x2 - x1, y2 - y1), interpolation=cv2.INTER_NEAREST)


def blur(image: np.ndarray, dets: list[Det]) -> np.ndarray:
    """Return a copy with faces, heads and vehicle plate areas pixelated."""
    output = image.copy()
    boxes = _faces(image)
    for d in dets:
        if d.cls == "person":
            boxes.append((d.x1, d.y1, d.x2, d.y1 + HEAD_PART * (d.y2 - d.y1)))
        elif d.cls in VEHICLES:
            part = TWO_WHEELER_PART if d.cls == "two_wheeler" else PLATE_PART
            boxes.append((d.x1, d.y2 - part * (d.y2 - d.y1), d.x2, d.y2))
    for box in boxes:
        _pixelate(output, box)
    return output


def main() -> None:
    """Blur one image: python -m backend.privacy frame.jpg -> frame.blur.jpg."""
    from backend.detector import Detector

    parser = argparse.ArgumentParser(description=main.__doc__)
    parser.add_argument("image", type=Path)
    path = parser.parse_args().image
    image = cv2.imread(str(path))
    if image is None:
        parser.error(f"cannot read image: {path}")
    out = path.with_suffix(".blur.jpg")
    cv2.imwrite(str(out), blur(image, Detector().detect(image)))
    print(out)


if __name__ == "__main__":
    main()
