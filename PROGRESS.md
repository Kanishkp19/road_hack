# Progress

## Done (14 Dec)
- Repo, AGPL-3.0, idea doc draft (docs/idea.md)
- Benchmark: YOLO26s CoreML, 48.9 fps over 10 min (README section 6)
- Pipeline, privacy blur, SQLite + FastAPI, Next.js app (EN/HI letter, map, compare)
- Speed accuracy (README section 6):
  - VS13, one car: MAE 0.96 km/h over 21 passes (`python -m backend.evaluate_vs13`)
  - UTFPR, many vehicles: 306/309 measured, MAE 2.65 km/h (`python -m backend.evaluate_utfpr`)
- Warnings for far or close lines; filming guidance; letter quotes the measured error with limits
- 18 tests pass

## Done (14 Dec, evening)
- GPS: current location, place search and tap-to-pin (no API key); video GPS tag pins a site or warns if >500 m away
- UI redesign; checked in browser at desktop and 375 px, `npm run build` passes, 23 tests pass

## Done (15 Dec)
- Record page (camera, auto-fill from location, letter, share), Research page, map speed zones
- Deployment files (DEPLOY.md); Docker image never built. Frame skipping rejected (worse accuracy)
- On-phone app: written into docs/idea.md as next phase only

## Done (15 Dec, night): road check
- `/check` page and `POST /roadcheck` built per PLAN_ROADCHECK.md; 23 targeted tests and typecheck pass
- Checked in the browser with a synthetic bypass (throwaway database): findings, 40 km/h re-check, reload,
  "Measure here", 375 px, print styles

## Done (15 Dec, later): driver simulation
- `backend/trafficsim.py`: Monte Carlo of drivers (own model, not SUMO); bend p85 speeds and stop outcomes at U-turns/merges/crossings, as built vs set-back kept clear; shown in the report; 26 targeted tests pass, typecheck passes
- Checked in the browser on a real OSM ghat road (NH 181 near Coonoor)

## RESUME HERE
- User: trace a real road by hand on your phone (tapping was only tested by script); compare with a drawing if you get one
- CPU-server accuracy untested (run it plugged in; it heats the laptop)
- User: test "Use my current location" and allow the permission; upload a real phone video with location on
- User: submit docs/idea.md on Unstop; film own road; ride test
- Verify IRC:99-2018 clauses in backend/fixes.json; Hindi review; deck and demo video (by 20 Dec 17:00)
- Not built: deleting a site or video; real SUMO (queues, overtaking), flyover sight lines, roundabouts, drawing import, Hindi check report

## Local only (gitignored, not on GitHub)
- data/clips (Pexels), data/vs13 (no stated licence), data/utfpr (research use), data/models
- data/demo/speed_demo.mp4 and how_it_works.mp4

## Gotchas
- Pexels clip is shot from a moving vehicle: benchmark/blur only, speeds from it are meaningless
- cv2 and av both bundle FFmpeg; macOS prints a duplicate-class warning
- Two-wheeler plates sit high: blur lower 75% of the box
- UTFPR .h264 files have no timestamps: 30.15 fps from the paper
- UTFPR per-lane distances come from the authors' geometry; one lane reads low, one high
- Smoothing the tracked point did not change accuracy

## Not done
- Manual count recall check, night/rain/occlusion tests
- Real slow-mo and time-lapse files never tested
