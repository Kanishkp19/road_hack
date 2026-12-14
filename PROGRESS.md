# Progress

## Done
- Repo, AGPL-3.0, idea doc draft (docs/idea.md)
- Benchmark: YOLO26s CoreML, 48.9 fps over 10 min (README section 6)
- speed.py, stats.py, detector.py, pipeline CLI, privacy blur, validate.py
- SQLite + FastAPI, fixes.json
- Next.js pages: sites, upload, calibrate, results, compare, letter EN/HI, map

## Next (RESUME HERE)
- End-to-end run in the browser on the real clip
- User: film own road, ride test, then set VALIDATION in frontend/lib/letter.ts

## Gotchas
- Pexels clip is shot from a moving vehicle: benchmark/blur only, speeds from it are meaningless
- cv2 and av both bundle FFmpeg; macOS prints a duplicate-class warning

## Open
- IRC:99-2018 clause numbers unverified; Hindi letter needs a native-speaker review
- Manual count recall check not done
