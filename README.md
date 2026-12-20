# Gati Gawah (speed witness)

Measure vehicle speeds from a phone video and turn them into evidence for the District Road Safety Committee.

Uses [Ultralytics YOLO26](https://github.com/ultralytics/ultralytics) (AGPL-3.0). This project is
licensed under AGPL-3.0; see `LICENSE`.

## 1. Theme and problem
Road Safety Hackathon 2027, theme *Safer Speeds on Rural Roads and Highways*. Speeding near schools
and markets is rarely measured, so complaints reach the committee without evidence.

## 2. Overview
Upload a video from a fixed phone, draw two lines a known distance apart, and get per-vehicle speeds,
mean, p85, share over the limit, a map colour, suggested traffic calming, a printable letter (English
or Hindi) and a before/after comparison.

**On a phone.** The Record page does it all on one screen: record in the browser (or pick a video), place
details filled from your location (OpenStreetMap; check them, the speed limit is often only a suggestion),
mark the two lines, then share the drafted letter. The Research page shows the method and test results.
To put it online, see [DEPLOY.md](DEPLOY.md).

**Location.** Set a site's pin with "Use my current location", a place search, or by tapping the map. If the
uploaded video carries a GPS tag, it pins an unpinned site, and a video recorded more than 500 m from the pin
is flagged. No API key is needed: the map and search use OpenStreetMap, and only the words you search for are
sent to it. Location works on `localhost` or HTTPS; browsers block it on a plain HTTP network address.

**Road check (before a road opens).** On "Check a plan", trace a planned road on the map, mark U-turns,
merges, crossings and schools, and pick the design speed. It flags bends tighter than the IRC:73-1980 minimum
radius, gives the set-back each bend needs for the IRC:66-1976 stopping sight distance, and flags conflict
points on or near a bend and schools without a crossing. The report prints, and each flagged spot can become a
measurement site with one button. A small built-in driver simulation (400 free-flowing drivers, our own model, not
SUMO) estimates the speed drivers will take through each bend and how many could not stop for a U-turn, merge or
crossing hidden by a bend, as built and with the set-back kept clear. Its behaviour numbers are assumptions; no queues
or overtaking. It is a **screening aid, not a road safety audit (IRC:SP:88)** or a design
check. The conflict rule and the 100 m school-crossing distance are our own heuristics, radii from a hand trace
carry about 10-15% error, heights and summits are not checked, and IRC:73-2023 has not been compared.
It has been tested on synthetic roads only, not against a real design drawing.

## 3. How it works
```
video -> PyAV (real frame times) -> YOLO26s + ByteTrack -> line crossings -> km/h
      -> statistics -> SQLite -> FastAPI -> Next.js (results, compare, letter, map)
evidence stills: faces and plate areas pixelated before anything is written
```
- Each vehicle's ground point (bottom centre of its box) crosses line A and line B. Crossing times are
  interpolated between frames; speed = 3.6 x distance / time.
- p85 carries a 90% bootstrap interval. Fewer than 50 vehicles is flagged as a low sample (map: grey).
- Videos below 24 fps, above 70 fps, or whose playback length disagrees with their frame times are refused.

## 4. Setup and run
The quick start below needs macOS on Apple silicon (Linux servers: DEPLOY.md), [uv](https://docs.astral.sh/uv/), Python 3.12 and Node 20.9 or newer.
```bash
uv venv -p 3.12 .venv
uv pip install -p .venv/bin/python -r backend/requirements.txt
.venv/bin/uvicorn backend.app:app
```
In a second terminal:
```bash
cd frontend
npm ci
npm run dev
```
Open http://localhost:3000. The first run downloads the YOLO26s weights and the YuNet face model into
`data/models/` and exports the CoreML package.

Command line, without the web app:
```bash
.venv/bin/python -m backend.pipeline clip.mp4 --line-a x1,y1,x2,y2 --line-b x1,y1,x2,y2 --d 25 --limit 50 --out data/out
```
Tests:
```bash
.venv/bin/python -m pytest backend/tests
```
Raw video is deleted after processing; set `KEEP_RAW=1` to keep it.

### Filming
- Fixed phone (tripod or wedged), raised if possible, 10-30 m back from the road, midway between the lines.
- Normal video mode, 1080p, 30 or 60 fps. No slow motion, no time-lapse, no zooming while recording.
- Mark two spots 20-30 m apart along the road (poles, chalk on the verge) and measure with a tape.
- Pick a stretch where traffic moves steadily: away from signals, speed breakers and junctions.
- Stay off the carriageway, and do not film people close up.

## 5. Data, components, cost and credits
All free. YOLO26 (Ultralytics, AGPL-3.0, trained on COCO), ByteTrack, OpenCV, YuNet face detector
(OpenCV Zoo, MIT), PyAV/FFmpeg, FastAPI, Next.js, Leaflet, map data (c) OpenStreetMap contributors.
Traffic-calming references: IRC:99-2018 and MoRTH circulars.

Accuracy test data (not in this repo): VS13, S. Djukanovic, N. Bulatovic and I. Cavor, "A dataset for
audio-video based vehicle speed estimation", TELFOR 2022.

Benchmark footage (not in this repo): "Highway motorbike and car traffic in rural setting" by
aksinfo7 universe, [Pexels licence](https://www.pexels.com/license/).

## 6. Results
### Throughput (MacBook Air M4, 16 GB, 2560x1440 input, imgsz 640, decode + detect + track)
| Model | Runtime | Run | Mean fps | Peak memory (RSS) |
|---|---|---|---|---|
| YOLO26n | CoreML FP16 | 60 s | 62.7 | 0.79 GB |
| YOLO26s | CoreML FP16 | 60 s | 51.1 | 0.79 GB |
| YOLO26s | PyTorch MPS | 60 s | 26.4 | 0.78 GB |
| YOLO26s | CoreML FP16 | 10 min | 48.9 (first min 42.0, last min 51.7) | 0.73 GB |

Chosen: **YOLO26s on CoreML**, the larger model that stays above 30 fps over 10 minutes, with no thermal slowdown seen (the first
minute was slower because other work was running on the machine). The 10-minute run loops a 49 s clip.
Memory used by the Neural Engine is not included.

### Accuracy
Tested on [VS13](https://slobodan.ucg.ac.me/science/vs13/), Citroen C4 Picasso folder: one car passing a
fixed roadside camera at cruise-control speeds from 35 to 101 km/h.

| Passes | Mean absolute error | Bias | Worst error | Within 5 km/h |
|---|---|---|---|---|
| 21 | 0.96 km/h | -0.3 km/h | 2.97 km/h | 100% |

What this does and does not show:
- The dataset gives no road distance, so it was calibrated (14.8 m) from 2 other passes. This tests
  detection, tracking and timing, **not** tape-measure error.
- One car, one camera position, daylight, empty road. No local ride test or manual count yet.
- Lines far from the camera are worse: mean error up to 2.7 km/h. The app warns about this.

Rerun it (the folder is 854 MB; the dataset states no licence, so it is not redistributed here):
```bash
.venv/bin/python -m backend.evaluate_vs13 data/vs13/CitroenC4Picasso
```
**Many vehicles.** Two videos of three-lane city traffic from the
[UTFPR dataset](https://pessoal.dainf.ct.utfpr.edu.br/rminetto/projects/vehicle-speed/) (Luvizon, Nassu
and Minetto; free for research use), with inductive-loop speeds. Road distance comes from the authors'
lane geometry ([vehicle-dsm](https://github.com/dluvizon/vehicle-dsm), MIT), 3.8-4.2 m between lines.

| Vehicles | Measured | Mean absolute error | Bias | Worst error | Within 5 km/h |
|---|---|---|---|---|---|
| All | 306 of 309 | 2.65 km/h | +0.64 km/h | 11.4 km/h | 90% |
| Motorbikes | 9 of 10 | 1.48 km/h | +0.79 km/h | 3.9 km/h | 100% |

- Lines were fixed before looking at any result. Speeds in this set are 16-62 km/h, daytime.
- The site is at a traffic light. Vehicles under 30 km/h read about 4 km/h low (mean error 4.2); at
  30 km/h and above the mean error was 2.4. Their speed changes between the lines and the sensor.
- Smoothing the tracked point over 3 to 15 frames changed nothing, so it was not added.
- One lane reads about 2.7 km/h low and another about 2.3 km/h high, whatever the line position, which
  points to the per-lane distance. Measure the distance where the vehicles actually drive.
- To rerun, put `Set01_video01`/`Set02_video01` (`.h264`, `.xml`) and the repo's `lanes.xml` and
  `matrix.txt` in one folder: `python -m backend.evaluate_utfpr data/utfpr`

For your own ride test: `python -m backend.validate ride.csv` (protocol in `PLAN.md` section 10).

### Known limitations
- Night, rain, occlusion, curves and crowds are untested.
- Auto-rickshaws are counted inside car or two-wheeler (no COCO class).
- Plate blur is a heuristic (lower 35% of each vehicle box, lower 75% for two-wheelers), and faces rely on a detector: check
  stills before sharing them.
- A time-lapse or re-rendered slow-motion file with normal-looking timestamps cannot be detected.
- IRC clause numbers in the suggestions are still to be confirmed; no costs are estimated.
- No accounts or authentication: run it locally only.

## 7. Demo and pitch
- Demo video (86 s): `demo_video.mp4` in the submitted Google Drive folder
- Pitch deck: [docs/deck.pdf](docs/deck.pdf)
- Idea document: [docs/idea.pdf](docs/idea.pdf)
- Code: https://github.com/Kanishkp19/road_hack
- Sample data: [samples/](samples/README.md). The ZIP also carries the YOLO26s and face model weights.

## 8. Who built what
Kanishk Pandey (team of one).
