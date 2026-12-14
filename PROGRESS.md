# Progress

## Done (14 Dec)
- Repo, AGPL-3.0, idea doc draft (docs/idea.md)
- Benchmark: YOLO26s CoreML, 48.9 fps over 10 min (README section 6)
- Pipeline, privacy blur, validate.py, SQLite + FastAPI, Next.js app (EN/HI letter, map, compare)
- 17 tests pass; end-to-end run in the browser; fresh-clone install, tests and build checked

- VS13 accuracy test: MAE 0.96 km/h over 21 passes (README section 6); far-line warning added
- Demo video at data/demo/speed_demo.mp4 (local only)
- UTFPR multi-vehicle test: 306/309 measured, MAE 2.65 km/h, motorbikes 9/10 (README section 6)

## Next (RESUME HERE)
- Next after speed: map/GPS (read video location, compare with pin), image/privacy items
- User: submit docs/idea.md on Unstop
- User: film own road (README "Filming"), then run it through the app
- User: ride test -> docs/validation/ride.csv -> validate.py -> set VALIDATION in frontend/lib/letter.ts
- Verify IRC:99-2018 clauses in backend/fixes.json; Hindi review; deck and demo video

## Gotchas
- Pexels clip is shot from a moving vehicle: benchmark/blur only, speeds from it are meaningless
- cv2 and av both bundle FFmpeg; macOS prints a duplicate-class warning
- Two-wheeler plates sit high: blur lower 75% of the box

## Not done
- Manual count recall check, night/rain/occlusion tests, annotated demo clip
- Real slow-mo and time-lapse files never tested
