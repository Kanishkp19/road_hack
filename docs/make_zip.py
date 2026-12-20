"""Build submission/poc_repository.zip: committed files, model weights and a sample clip.

Pass the demo video's Drive link as the only argument to write it into the zipped README.
"""
import io
import subprocess
import sys
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
EXTRA = {
    "data/models/yolo26s.pt": "data/models/yolo26s.pt",
    "data/models/face_detection_yunet_2023mar.onnx": "data/models/face_detection_yunet_2023mar.onnx",
    "data/clips/pexels_30850336.mp4": "samples/traffic_sample.mp4",
}
PLACEHOLDER = "`demo_video.mp4` in the submitted Google Drive folder"


def main() -> None:
    """Write the ZIP from the current commit."""
    tar = subprocess.run(["git", "archive", "--format=zip", "HEAD", ".", ":!PROGRESS.md"],
                         cwd=ROOT, check=True, capture_output=True).stdout
    out = ROOT / "submission" / "poc_repository.zip"
    out.parent.mkdir(exist_ok=True)
    with zipfile.ZipFile(io.BytesIO(tar)) as src, zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as dst:
        for item in src.infolist():
            data = src.read(item)
            if item.filename == "README.md" and len(sys.argv) > 1:
                data = data.decode().replace(PLACEHOLDER, sys.argv[1]).encode()
            dst.writestr(item, data)
        for source, name in EXTRA.items():
            dst.write(ROOT / source, name)
    print(f"{out} ({out.stat().st_size / 1e6:.0f} MB)")


if __name__ == "__main__":
    main()
