# Gati Gawah (speed witness): build plan

Road Safety Hackathon 2027 (IIT Madras CoERS, Unstop). Theme: **Safer Speeds on Rural Roads and Highways**.
Submission closes **Sun 20 Dec 2026 23:59 IST**. Our own deadline is **20 Dec 17:00**. Shortlist 28 Dec, final pitch 9 Jan 2027.
Planned 14 Dec 2026. Team: 1 person (up to 4 allowed), working with Claude Code. Software only, ₹0.

Legend: **[V]** = checked against a live source on 14 Dec 2026 (links in §16). **[U]** = not verified, check before relying on it. **[E]** = estimate, confirm by measuring.

---

## 0. One-paragraph pitch

Roads through villages pass schools and markets, and vehicles speed on them. Nobody has *measured* those speeds, so the District Road Safety Committee (DRSC) has no evidence to act on. With Gati Gawah, anyone films the road for 10 minutes on a phone. They mark two lines a known distance apart. The software detects and tracks every vehicle and computes its speed by class. It then reports count, mean, 85th percentile (p85) and share over the limit. It suggests an IRC:99-2018 traffic-calming fix and produces a ready complaint letter (Hindi/English) with the evidence attached. After a fix, the road is re-filmed and the tool compares before and after. Positioning: CoERS's Sanjaya/DDHI shows DRSCs **where** crashes happen [V]. Gati Gawah adds **field speed evidence** for the spot and checks **whether the fix worked**. Video speed estimation itself is not new. The novelty is the citizen → committee evidence loop with a before/after check. Do not claim more than that.

---

## 1. Scope (minimum for the demo)

**In:** upload video → calibrate (2 lines + distance + limit + map pin) → background processing → per-vehicle speeds → stats per class → red/yellow/green score → fix suggestion → letter (EN/HI) → before/after comparison → public map. Face and plate blur on every *exported* image or video.
**Stretch (first to drop):** near-miss PET detector; IDD fine-tune for auto-rickshaw; homography mode.
**Not building:** accounts or auth, cloud hosting, auto-sending to government, plate reading (OCR), live/on-phone inference, any LLM.

---

## 2. Architecture and data flow

```
Phone video (.mp4/.mov, normal mode, 30/60 fps, on tripod/propped)
   │ upload (multipart)
   ▼
FastAPI (localhost:8000) ──► data/videos/<run>.mp4 + sha256 stored
   │ GET first frame JPEG
   ▼
Next.js calibrate page (canvas): user clicks line A, line B, enters distance_m, limit, road/place type, map pin
   │ POST calibrate → BackgroundTasks job (one at a time)
   ▼
pipeline.py
  PyAV decode → (frame ndarray, pts seconds)            # real per-frame timestamps, handles VFR
  detector.track(frame) → [(track_id, cls, box, conf)]  # THE ONLY SWAP POINT (YOLO26 + ByteTrack)
  speed.crossings(): bottom-centre of box crosses line A / line B → interpolated times
  speed.passages(): D / (tB − tA) → km/h, direction, majority class, sanity filters
  privacy.blur(): YuNet faces + plate boxes, applied only to evidence frames/clip written to disk
  stats → run.stats_json ; passages → SQLite
   ▼
Next.js pages: results (table + histogram), compare, letter (print → PDF), map (Leaflet/OSM)
```
Single process, single job at a time, SQLite file, local files. No queue or broker. `# ponytail: one job at a time; add a worker queue only if >1 concurrent upload is ever needed.`

---

## 3. Tech stack (pin exact versions on Day 1 with `pip freeze` / `npm ls`)

| Layer | Choice | Version seen 14 Dec 2026 | Notes |
|---|---|---|---|
| Python | CPython 3.12 (via `uv` or python.org) | — | Ultralytics CoreML export needs Python ≤3.13, numpy ≤2.3.5 [V] |
| Detector + tracker | `ultralytics[export-coreml]`, **YOLO26s → CoreML FP16**, ByteTrack (built in) | 8.4.216 (pepy, 20 Nov 2026) [V, cross-check on PyPI] | coremltools ≥9.0 [V]. AGPL-3.0 (see §5) |
| Video decode | `av` (PyAV) | 16.x [U exact] | used for pts timestamps; OpenCV `CAP_PROP_POS_MSEC` is unreliable on VFR |
| Image ops | `opencv-python` (pulled in by ultralytics) | 4.14 or 5.x, sources disagree [U] | blur, drawing, `cv2.FaceDetectorYN` (confirm it exists in the installed version) |
| Face blur | YuNet `face_detection_yunet_2023mar.onnx` (OpenCV Zoo) | MIT [V] | 2026may model targets OpenCV 5 ORT engine; use 2023mar with OpenCV 4.x. Detects ~10–300 px faces [V] |
| Plate blur | `open-image-models` `yolo-v9-t-384-license-plate-end2end` (ONNX) | repo MIT [V]; **weights licence not stated [U]** | fallback: blur the lower 30% of each car/truck/bus/auto box |
| API | FastAPI + uvicorn + python-multipart | FastAPI 0.165.1 (3 Dec 2026) [V-ish] | |
| DB | `sqlite3` (stdlib) | — | no ORM |
| Tests | pytest | — | |
| Frontend | Next.js 16.x (App Router, TypeScript strict) | 16.x is Active LTS; exact patch [U] | take the latest patch, as a security release came out on 3 Nov 2026 [V] |
| Map | `leaflet` + `react-leaflet`, OpenStreetMap tiles | [U versions] | load via `next/dynamic` with `ssr:false`. OSM attribution is required |
| PDF | Browser "Print → Save as PDF" of report/letter pages | — | no PDF library |
| Hindi font | Noto Sans Devanagari via `next/font/google` | — | |
| Fine-tune (stretch) | Kaggle or Colab free GPU | [U quotas] | |

New installs to tell the user about: uv (optional), the Python packages above, Node LTS, and the npm packages above. Nothing paid.

---

## 4. Model choice for the MacBook Air M4 (16 GB, fanless)

### 4.1 Published numbers (Ultralytics CoreML docs, Apple M4, macOS 27.2, COCO val, imgsz 640) [V]
| Model | PyTorch CPU ms | CoreML FP32 ms | **CoreML FP16 ms** | CoreML INT8 ms | mAP50-95 (FP16) |
|---|---|---|---|---|---|
| YOLO26n | 25.6 | 21.0 | 6.0 | 6.0 | 40.9 |
| **YOLO26s** | 60.0 | 50.0 | **7.9** | 7.6 | **48.5** |
| YOLO26m | 137.2 | 127.6 | 14.3 | 11.3 | 53.2 |
Per the docs, FP32 does not use the Neural Engine. Export FP16 or INT8 for the ANE. Ultralytics loads CoreML models with `CPU_AND_NE` by default [V]. The docs give no MPS figure.

### 4.2 Decision
**YOLO26s, CoreML FP16, imgsz 640, run through Ultralytics `YOLO("yolo26s.mlpackage").track(..., tracker="bytetrack.yaml", persist=True)`.**
- Why s over n: +7.6 mAP for +1.9 ms. Small, distant two-wheelers are the main miss risk, and two-wheelers are 46.2% of deaths [V].
- Why CoreML FP16 over PyTorch MPS: it runs on the Neural Engine, which is much faster on paper (7.9 vs 60 ms CPU). It is also the lowest-power option, which matters on a fanless Air. FP16 costs nothing in accuracy against FP32 [V]. INT8 saves only 0.3 ms.
- Export: `yolo export model=yolo26s.pt format=coreml quantize=16` [V command form].
- Fallback order if the benchmark disappoints: YOLO26n CoreML FP16 → YOLO26s PyTorch `device="mps"` → YOLO26n PyTorch CPU.

### 4.3 Expected throughput [E]. These are estimates, so confirm them with `bench.py`
Per 1080p frame: PyAV decode ~3–6 ms + model 7.9 ms + ByteTrack ~1 ms + pre/post ~3 ms ≈ **15–20 ms → ~50–65 fps**. A 10-min 30 fps clip (18,000 frames) should take **~5–6 min**. Blur and writing the evidence clip add an estimated 20–40%. Thermal: the ANE draws little power, so throttling should be mild, but this is unmeasured. Process every frame: no `vid_stride`, because timing needs every frame.

### 4.4 Benchmark step (Day 1, must run before any other code)
`backend/bench.py <clip> --model {yolo26n,yolo26s} --runtime {coreml,mps} --seconds 60|600`
- Prints mean fps, fps in the first and last minute (throttling drop %), and peak memory.
- Accuracy check: count vehicles crossing a line by hand for 2 minutes, and compare the tool's count per class.
- **Decision rule:** take the largest model whose *sustained* (10-min) fps is ≥30 and whose manual-count recall is best. Tie → s. Write the numbers into README §6.
- Also confirm that `.track()` works with the `.mlpackage` and that `boxes.id` is populated. If not, use `.pt` with `device="mps"`.

### 4.5 Licensing (Ultralytics) [V]
- Ultralytics code and **all models trained with it** (including our fine-tunes and exports) are **AGPL-3.0** unless an Enterprise licence is bought. Serving it over a network/API also requires AGPL compliance or Enterprise.
- Consequences: the repo is **public on GitHub under AGPL-3.0** (`LICENSE` file at the root). The README states "Uses Ultralytics YOLO26 (AGPL-3.0)" and links the source. Any deployer (state, NGO) gets the source. A closed-source vendor integration would need an Enterprise licence or a detector switch (§4.7). That is the main licence-driven reason to switch.
- COCO-pretrained weights: credit Ultralytics and COCO.

### 4.6 Alternatives (lightweight, laptop and phone)
| Model | Licence | Accuracy (COCO AP50-95) | Apple silicon / phone | Auto-rickshaw | Verdict |
|---|---|---|---|---|---|
| **YOLO26 n/s** (Ultralytics) | AGPL-3.0 / Enterprise [V] | 40.9 / 48.5 [V] | M4 CoreML FP16 6.0 / 7.9 ms [V]; official iOS CoreML path | no class (COCO) | **build on this** |
| **RF-DETR N/S/M** (Roboflow) | Apache-2.0 for N/S/M; XL/2XL under PML 1.0 [V] | Nano 48.4 @384 (repo), 48.0 (paper) [V] | T4 TRT FP16 2.32 ms [V]; native CoreML export in `rfdetr>=1.9.0` [V]; no M4 figure found | no | **main alternative**; pair with `supervision` ByteTrack [U licence] |
| D-FINE / DEIM / DEIMv2 (Atto/Femto/Pico) | Apache-2.0 (DEIMv2 via mirrors) [V-ish]; some OV-DEIM weights are CC BY-NC [V] | DEIMv2 edge variants vary [U] | ONNX/OpenVINO; no CoreML path found | no | research-grade tooling, more glue code |
| RT-DETR | original repo Apache-2.0 [U]; Ultralytics port AGPL | — | Ultralytics CoreML loads RT-DETR with `ALL` units [V] | no | no gain over RF-DETR |
| YOLOX / NanoDet-Plus | Apache-2.0 [U] | lower than above [U] | very light ONNX/NCNN for phones | no | only if a tiny on-phone model is needed |
| MediaPipe Object Detector (EfficientDet-Lite0) | Apache-2.0 [U] | low, weak on small objects [U] | runs in the browser or on the phone | no | future "live count on phone" |
None ships an auto-rickshaw class. IDD has `autorickshaw` [V]. Its licence is reported as "academic" (second-hand) [U].

### 4.7 Swap point and when to switch
- `backend/detector.py` exposes one function: `track(frame: np.ndarray) -> list[Det]` with `Det = (track_id:int, cls:str, x1,y1,x2,y2:float, conf:float)`. `cls` is already mapped to our classes {`two_wheeler`, `car`, `auto`, `bus`, `truck`, `bicycle`, `person`, `animal`}. Nothing else imports Ultralytics.
- COCO mapping: motorcycle→two_wheeler, car→car, bus→bus, truck→truck, bicycle→bicycle, person→person, cow/dog/horse/sheep→animal. Autos usually come out as car or motorcycle, so the README says "auto-rickshaws are counted inside car/two-wheeler unless the fine-tune lands".
- **Switch to RF-DETR when:** (a) a deployer needs non-AGPL terms; or (b) after the validation run, RF-DETR-S on the *same* clip gives ≥5 points better per-class recall at ≥30 fps sustained; or (c) building the on-phone version. **Not during 14–20 Dec** unless YOLO fails the Day-1 benchmark.

---

## 5. Speed maths

### 5.1 Two-line method (MVP)
- The user films with the phone fixed, ideally elevated (first floor or roadside wall), roughly perpendicular to the road, midway between the lines, 10–30 m back. Lines A and B are drawn across the road, perpendicular to traffic, **D = 20–30 m apart**. D is measured with a tape, or between fixed objects (poles, km stone). An OSM/satellite measurement is the low-accuracy fallback (±1 m [E]).
- Reference point per detection: **bottom-centre of the box**, the ground contact point.
- Crossing: for line P1→P2 and point Q, `s = cross(P2−P1, Q−P1)`. A sign change between consecutive frames k, k+1 is a crossing. The crossing time is `t = t_k + (t_{k+1}−t_k)·|s_k|/(|s_k|+|s_{k+1}|)`, interpolated with real pts. The point must also lie within the segment's extent, so vehicles crossing the extension of the line are ignored.
- Speed: `v = 3.6·D/|t_B − t_A|` km/h. Direction is the order (A→B or B→A).
- Class = majority vote over the track's frames. Conf = mean.
- Filters (drop and count as "rejected", reported): only one line crossed; `|Δt| < 0.1 s`; v < 3 or > 160 km/h; track lost and re-identified between the lines (id gap > 0.5 s). Persons and animals don't get speeds. They only feed the near-miss stretch.
- **Why this and not homography:** two lines need one measured distance, which a villager can do. The ground-point offset (bbox bottom ≠ the true contact point for tall or oblique vehicles) is a near-constant shift along the road. It **largely cancels** in t_B − t_A when both lines are seen from a similar angle. That's why the camera should sit midway and the lines should not be too far apart.
- **Homography (stretch):** the user clicks 4 ground points of a measured rectangle (road width × length). `cv2.findHomography` maps the bottom-centre to metres, and speed = slope of a least-squares fit of position vs pts over the track. It handles curved views and gives continuous speed, but needs two measurements and is easier to get wrong. Build it only if the two-line validation error is > 8%.

### 5.2 Timestamps and variable frame rate
- Phones record VFR. Use `frame.time` (pts × time_base) from PyAV for every frame, and **never** `frame_index / fps`.
- On upload, record: frame count, median Δt, p99 Δt, and any non-monotonic pts. Reject the file if pts is non-monotonic, if the median fps is < 24, or if it is a slow-mo/time-lapse file. iPhone slow-mo can store a time-remapped playback, so check that container duration ≈ last pts. Instruct users to use **normal video mode, 1080p, 30 or 60 fps**.
- 60 fps halves the timing error. Recommend it when the phone allows.

### 5.3 Error bounds [E, worked example, replace with measured values]
`σv/v = sqrt( (σD/D)² + (σt/Δt)² + (σx/D)² )`
- σD: tape ±0.2 m on 25 m → 0.8%. OSM ±1 m → 4%.
- σt: two interpolated crossings, each about ±5–10 ms at 30 fps (bbox jitter of a few px vs ~20 px/frame motion) → ±7–14 ms combined. At 60 km/h over 25 m (Δt = 1.5 s) → ≤1%. At 100 km/h (Δt = 0.9 s) → ≤1.6%.
- σx: the ground-point offset that does *not* cancel between the two lines, ±0.5 m per crossing → ±0.7 m/25 m → 2.8% (dominant).
- **Total ≈ ±3–5% → ±2–3 km/h at 60 km/h with a tape-measured D.** The README reports the *measured* error from §8 instead of this estimate.
- p85 uncertainty: bootstrap 1,000 resamples and report a 90% interval. Flag "low sample" when a class has n < 50 (our threshold, not a standard).

### 5.4 Stats per run (overall and per class and direction)
`n, mean, median, p85 (numpy.percentile linear), max, share_over_limit, share_over_limit+10`, histogram in 5 km/h bins, rejected count by reason, `video_sha256`, recording start time (from metadata if present), duration, fps summary, model + version.

### 5.5 Score (map colour)
- Grey: no run with n ≥ 50.
- Green: p85 ≤ limit.
- Yellow: limit < p85 ≤ limit + 10.
- Red: p85 > limit + 10.
The latest run decides the colour. Shown on the map with its date.

### 5.6 Fix suggestion (`backend/fixes.json`, rule table, no code logic beyond a filter)
Rules are keyed by `road_type` ∈ {village/ODR, SH, NH} × `place_type` ∈ {school, market, habitation, other} × severity (yellow/red). Each rule gives: measure, IRC:99-2018 clause reference, indicative cost, and a caution.
- Hard rule from the MoRTH 1987 circular: **no speed breakers/humps on National Highways**. Instead it suggests rumble strips [V that the circular says so; whether it still applies → check IRC:99-2018 and later circulars, see §14]. NH/SH → rumble strips + signage + school-zone markings. Village roads → speed table or hump per IRC:99-2018.
- Costs: **do not invent them.** On Day 5, fill `cost_note` from a citable source (a state PWD Schedule of Rates or an IRC/MoRTH document). If none is found, show "Cost to be estimated by PWD as per state SoR".

---

## 6. Privacy
- Blur applies to **everything written for humans**: evidence stills (one per passage, cropped at the line-B crossing), the annotated demo clip, and frames shown in the UI. Detection runs on raw frames in memory only.
- Faces: YuNet on the full frame (min ~10 px [V]). As a backup, also blur the top 25% of every `person` box, because YuNet misses tiny or turned heads.
- Plates: open-image-models detector on vehicle crops. Fallback: the lower 30% of each car/truck/bus/auto box.
- **Never** read plates (no OCR) and never store identities. The tool measures roads, not people. Say this in the letter and the pitch.
- Raw video is deleted after processing by default (`KEEP_RAW=0`). Its **SHA-256** is kept so the citizen's own original copy can be verified by the committee.
- The public map shows only aggregates (site name, date, n, p85, colour). No video is published.
- Filming guidance in the app: from a public place or with the owner's permission, never standing on the carriageway, no close-ups of people. Mention the DPDP Act 2023 as the frame for deployment [U: check applicability of the exemption for anonymised data].

---

## 7. Data model (SQLite, `data/gati.db`)
```sql
CREATE TABLE site (id INTEGER PRIMARY KEY, name TEXT NOT NULL, district TEXT, lat REAL, lon REAL,
  road_type TEXT CHECK(road_type IN ('village','SH','NH')), place_type TEXT CHECK(place_type IN ('school','market','habitation','other')),
  limit_kmh INTEGER NOT NULL CHECK(limit_kmh BETWEEN 10 AND 120), created_at TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE run (id INTEGER PRIMARY KEY, site_id INTEGER NOT NULL REFERENCES site(id), label TEXT CHECK(label IN ('before','after')),
  status TEXT CHECK(status IN ('uploaded','processing','done','failed')) DEFAULT 'uploaded', error TEXT,
  video_sha256 TEXT, recorded_at TEXT, line_a TEXT, line_b TEXT, distance_m REAL CHECK(distance_m BETWEEN 5 AND 100),
  video_meta TEXT, stats TEXT, model TEXT, created_at TEXT DEFAULT CURRENT_TIMESTAMP);   -- line_*, video_meta, stats = JSON
CREATE TABLE passage (id INTEGER PRIMARY KEY, run_id INTEGER NOT NULL REFERENCES run(id), track_id INTEGER, cls TEXT,
  direction TEXT, t_a REAL, t_b REAL, speed_kmh REAL, conf REAL, still_path TEXT);
```
No user table and no auth. Stated as a limitation: a deployment would add authentication before anyone can mutate data.

## 8. API (FastAPI, all JSON unless noted)
| Method | Path | Does |
|---|---|---|
| POST | `/sites` | create site (validated body) |
| GET | `/sites` | list with latest score (map) |
| GET | `/sites/{id}` | site + runs |
| POST | `/sites/{id}/runs` | multipart video + label. Check extension/size (≤2 GB), hash, probe pts → `uploaded` or 400 with reason |
| GET | `/runs/{id}/frame.jpg` | blurred first frame for calibration |
| POST | `/runs/{id}/calibrate` | `{line_a:[[x,y],[x,y]], line_b:..., distance_m}` → start job → `processing` |
| GET | `/runs/{id}` | status, stats, rejected counts |
| GET | `/runs/{id}/passages.csv` | raw evidence table |
| GET | `/runs/{id}/stills/{passage_id}.jpg`, `/runs/{id}/clip.mp4` | blurred evidence |
| GET | `/sites/{id}/compare` | before vs after: Δmean, Δp85, Δshare over limit, with the two bootstrap intervals |
Letter and report are **Next.js pages** that render this JSON with two TSX templates (EN, HI) and print to PDF. No server templating.

---

## 9. Repo layout
```
road_hack/
  PLAN.md  PROGRESS.md  README.md  LICENSE (AGPL-3.0)  .gitignore (data/, *.mlpackage, *.pt, .env, node_modules)
  backend/
    requirements.txt
    app.py          # FastAPI routes + BackgroundTasks
    db.py           # sqlite3 connect + schema.sql exec
    schema.sql
    pipeline.py     # decode → track → crossings → stats → db
    detector.py     # SWAP POINT (YOLO26s CoreML + ByteTrack, class map)
    speed.py        # crossing interpolation, passages, filters, stats, bootstrap
    privacy.py      # YuNet + plate blur
    fixes.json
    bench.py        # throughput/thermal benchmark
    validate.py     # compare tool speeds vs ground-truth CSV → MAE/bias table
    tests/test_speed.py   tests/test_pipeline_smoke.py
  frontend/ (create-next-app, TS strict)
    app/page.tsx                 # sites list + new site
    app/sites/[id]/page.tsx      # upload, runs, compare
    app/runs/[id]/calibrate/page.tsx
    app/runs/[id]/page.tsx       # results + histogram (plain SVG, no chart lib)
    app/sites/[id]/letter/page.tsx  # ?lang=en|hi, print CSS
    app/map/page.tsx             # react-leaflet, dynamic ssr:false
    lib/api.ts                   # fetch wrapper with error handling
  docs/ idea.md  deck.pdf  validation/ (ground-truth CSVs, results)  failures/ (screens)
  data/ (gitignored: videos, stills, gati.db)
```
Files stay ≤300 lines and functions ≤30 lines (user's CLAUDE.md). Keep `PROGRESS.md` updated, and commit after each task (conventional commits).

---

## 10. Accuracy validation protocol
1. **Synthetic (unit):** generate tracks moving at known px/s with known pts (including VFR jitter) and check v within 0.5%. Covers crossing interpolation, direction, filters.
2. **Manual frame-step (10 vehicles):** in QuickTime, read the frame times when each vehicle's front wheel touches line A and line B, then compute by hand. This tests detection, tracking and the ground point, separately from GPS.
3. **Ride test (ground truth):** a helper rides or drives one two-wheeler and/or car past the filmed lines at **20, 30, 40, 50 km/h** (never above the posted limit), 3 passes each, both directions → 24+ passes.
   - Ground truth: a phone GPS speed logger (free app, GPX/CSV with timestamps) mounted on the vehicle. Hold a steady speed for ≥100 m before the lines. Also note the speedometer reading. Phone GPS at a steady speed is typically about ±1–2 km/h [U]. Speedometers usually read high.
   - Sync: clap or flash on camera + GPS timestamp. Note each pass time.
   - Safety: daylight, quiet road, helmet/seat belt, spotter with a phone, no traffic interaction, camera operator off the carriageway, abort if traffic appears.
   - Output: `docs/validation/ride.csv` (pass, true_kmh, tool_kmh) → `validate.py` prints MAE, mean bias, max error, and % within ±5 km/h, per speed.
   - **Target (ours):** MAE ≤ 3 km/h and |bias| ≤ 2 km/h. If missed: re-check D first, then camera placement, then try homography.
4. **Count accuracy:** manual count 5 min per class vs tool. Report recall/precision per class.
5. **Failure conditions to film and report honestly** (10 min each if possible): night (headlight glare → missed two-wheelers, merged boxes), rain (if none happens: write "not tested"), heavy occlusion (near-lane trucks hide far lane), hand-held shake (lines drift → speed error, so the app insists on a fixed phone), curves, overtaking at the line, crowds and animals on the road, low camera angle (ground-point error grows). Each gets a row in README §6: condition, what we saw, numbers, mitigation.

---

## 11. Schedule (one beginner + Claude Code; ~8–10 h/day)
Each day ends with a commit, a PROGRESS.md update and a "RESUME HERE" line.

**Mon 14 Dec (today, partial):** create repo + LICENSE + .gitignore + PROGRESS.md. **Draft the idea doc** (`docs/idea.md`, all 8 points; text in §13 below). Set up the Python env. Export yolo26n/s to CoreML. Film a 2-min test clip from a window or roadside. Run `bench.py` (60 s). *Check:* the benchmark table is printed and the model is chosen.
**Tue 15:** `speed.py` + `test_speed.py` (synthetic) green. `pipeline.py` CLI: `python -m backend.pipeline clip.mp4 --line-a ... --line-b ... --d 25` → passages CSV + stats JSON. Film the **real site**: 10 min daytime + 10 min after dark. **Submit/finalise the idea doc on Unstop if the form allows editing later.**
**Wed 16:** **Ride validation** (needs one helper + vehicle). Manual frame-step on 10 vehicles. `validate.py` numbers. 10-min sustained benchmark (thermal). `privacy.py`. *Check:* validation table filled.
**Thu 17:** FastAPI + SQLite endpoints. Next.js: sites, upload, calibrate canvas, results page. *Check:* full flow in the browser on the real clip.
**Fri 18:** compare page, fixes.json + verified IRC references, EN/HI letter pages (Hindi reviewed by a native speaker), map with colours. Film the "after/comparison" clip (see §12 honesty note). *Check:* letter prints to PDF in both languages, map shows ≥2 sites.
**Sat 19:** README (8 sections, real numbers, failures, credits). Deck (~10 slides). Record and edit the 2-min demo video. Stretch only if everything else is done: near-miss PET or IDD fine-tune.
**Sun 20:** fresh-clone test (run the README setup steps from zero on a clean folder), ZIP PoC, upload video (Google Drive, view access; the guidelines require Drive), deck PDF ≤50 MB. **Submit by 17:00.**

### Cut list (drop in this order when behind)
1. Near-miss PET (stretch).
2. IDD fine-tune / auto-rickshaw class → report autos inside car/two-wheeler, stated honestly.
3. Homography mode.
4. Annotated demo clip → blurred stills only.
5. Plate model → lower-30% box blur heuristic.
6. Map → coloured list of sites.
7. Next.js frontend → screens recorded from CLI + a static HTML report served by FastAPI.
**Never cut:** idea doc, speed pipeline, ride-validation numbers, failure reporting, README, demo video, the letter (EN at least).

---

## 12. Task breakdown with runnable checks
| # | Task | Done when (runnable check) |
|---|---|---|
| T1 | Repo, LICENSE AGPL-3.0, .gitignore, PROGRESS.md | `git log` shows the first commit; `git check-ignore data/x.mp4` matches |
| T2 | Env + export | `python -c "from ultralytics import YOLO; YOLO('yolo26s.mlpackage')('bus.jpg')"` prints boxes |
| T3 | bench.py | `python backend/bench.py clip.mp4 --model yolo26s --runtime coreml --seconds 60` prints fps, first/last-minute fps |
| T4 | speed.py | `pytest backend/tests/test_speed.py`: synthetic 50 km/h → 50±0.25, VFR jitter case, reverse direction, single-line reject |
| T5 | detector.py swap point | `python -m backend.detector clip.mp4 --frames 100` prints per-frame tracks with our class names |
| T6 | pipeline CLI | `python -m backend.pipeline clip.mp4 --line-a ... --d 25 --out out/` writes passages.csv + stats.json; n > 0 |
| T7 | VFR/probe guard | running it on a slow-mo or time-lapse file exits with a clear reason |
| T8 | privacy.py | `python -m backend.privacy frame.jpg` writes a blurred jpg; visual check on 5 frames with faces/plates |
| T9 | validate.py | `python backend/validate.py docs/validation/ride.csv` prints MAE/bias/max |
| T10 | db + API | `uvicorn backend.app:app` → `curl -F video=@clip.mp4 localhost:8000/sites/1/runs` returns a run id; `GET /runs/1` goes to `done` |
| T11 | smoke test | `pytest backend/tests/test_pipeline_smoke.py` on a 20-s fixture clip in the repo (blurred, own footage) |
| T12 | Frontend flow | `npm run build` passes (TS strict); manual: upload → calibrate → results |
| T13 | Compare + score | the compare page shows Δp85 with intervals; the map colour matches §5.5 for a hand-made case |
| T14 | Letters | `/sites/1/letter?lang=hi` prints a clean A4 PDF with numbers, sha256, method and accuracy line |
| T15 | fixes.json | each rule has an IRC clause ref; the NH rule never suggests a hump |
| T16 | README + credits | fresh clone → follow README → demo works with no unstated step |
| T17 (stretch) | PET near-miss | on a staged clip, a person crossing in front of a slow vehicle is flagged with PET < 1.5 s [U threshold] |
| T18 (stretch) | IDD fine-tune | licence OK in writing; val mAP for autorickshaw reported; swap `detector.py` weights only |

**Before/after honesty:** no real fix can be installed this week. The demo comparison uses either (a) the same road on the approach to an **existing** speed hump vs a stretch with none, or (b) the same site at two times (school hours vs evening). It is labelled "illustrative comparison, no intervention made by us" on screen and in the README.

**Near-miss PET (stretch) sketch:** within a road polygon, grid of 0.5 m cells (needs homography) or image cells. PET = min over shared cells of |t_vehicle_enter − t_person_exit|. Flag < 1.5 s. Report the count per hour, not individual events.

---

## 13. Deliverables mapped to marking weights
| Weight | Criterion | What earns it | Artefact |
|---|---|---|---|
| 25 | Road safety impact | WHO: +1% mean speed ≈ +4% fatal crash risk; pedestrian death risk 4.5× from 50 to 65 km/h [V]. India 2024: 1,77,175 deaths, 70.8% rural, two-wheelers 46.2%, pedestrians 20.6%, over-speeding ~70% [V]. Measured metric = Δp85 and Δshare over limit, with intervals | idea doc §6, deck slide 4, README §6 |
| 20 | PoC | working pipeline + UI, real clips, validation numbers, failures | ZIP + README |
| 10 | Novelty | citizen → DRSC evidence + letter + before/after loop. Complements Sanjaya/DDHI. Speed estimation itself is not claimed as new | deck slide 1 |
| 10 | Technical soundness | VFR pts, interpolated crossings, error budget, bootstrap p85, ride validation | README §3, §6 |
| 10 | Problem + evidence | stats above + own field measurement from a real village road | idea doc, deck |
| 10 | Feasibility | deployer: DRSC / DDHI district teams / NGOs / school SMCs. Cost: ₹0 software on a laptop; a phone + tape measure. Hosting later on a small VM (cost [U]) | idea doc §8, deck |
| 10 | Demo video ≤2:00 | 0:00–0:20 problem (real road footage) · 0:20–1:30 upload → lines → speeds → letter → map · 1:30–2:00 impact + validation number. Everything shown runs from the repo | video link |
| 5 | Scalability + cost | same code for any road; detector swap for phones; open-source AGPL | deck slide 6 |

**Idea doc (8 points)**, written on Day 1, in `docs/idea.md`: theme; problem (2–3 sentences); road users (two-wheelers, pedestrians, schoolchildren) and place (village roads through habitations on SH/ODR/NH); solution; novelty (as above, honest); safety impact + measurement (Δp85, share over limit, before/after); evidence (cited numbers + our field data); feasibility (deployer, ₹ rough cost, open source).
**README (8 sections):** theme+problem; overview; how it works (diagram §2, maths §5); setup+run (exact commands, model export, first-run downloads); data/components with cost and **credits** (Ultralytics YOLO26 AGPL-3.0, COCO, ByteTrack, OpenCV, YuNet/OpenCV Zoo MIT, open-image-models, PyAV/FFmpeg, FastAPI, Next.js, Leaflet, OSM © contributors, IDD if used, MoRTH/WHO/IRC sources); results (bench, validation, counts, failure table); demo + pitch links; who built what.
**Deck (~10):** novelty → solution → current stage → safety impact → feasibility & adoption → scalability → team → roadmap (phone-only inference, DDHI integration pilot, homography/PET, auto-rickshaw model).

---

## 14. Risks
| Risk | Mitigation |
|---|---|
| No helper or vehicle for the ride test | ask on Day 1. Fallback: the manual frame-step method + a car speedometer by a family member; state the reduced validation |
| Ground-point error at low or oblique camera angles | placement guide in the app, elevated filming, D ≤ 30 m, homography fallback |
| Small/distant two-wheelers missed, night failures | yolo26s, imgsz 960 test in bench, honest failure table, daytime-only claim |
| Autos misclassified | merge and declare. Fine-tune only as a stretch |
| CoreML + `.track()` incompatibility | MPS fallback (T2/T3 check Day 1) |
| Fanless throttling | ANE FP16. Measure the 10-min drop. Process at night/plugged in |
| AGPL obligations | public repo from Day 1, LICENSE, credits. RF-DETR swap documented |
| Plate-weights / IDD licence unclear | heuristic blur; skip IDD unless the licence allows it |
| IRC:99-2018 content and costs not verified | read the official PDF (law.resource.org) on Day 5. No invented costs |
| Over-claiming novelty/impact | "complements Sanjaya", "illustrative before/after", measured error stated |
| Privacy complaints from filmed people | blur, no OCR, raw deleted, aggregates only on the map |
| Scope creep / solo time | cut list. Idea doc done first. Submit at 17:00 not 23:59 |
| Unstop upload failure at the deadline | upload the draft on Day 2 if editable. Final by 17:00 |

## 15. Open questions (for the user)
1. Who can help with the ride test (person + vehicle + day)? Any teammates to add (up to 4)?
2. Which real road/village will be filmed, and is there an elevated spot with permission?
3. Can the Unstop submission be edited after the first upload? Is there a page/word limit or required format for the idea doc?
4. GitHub account for a public AGPL repo: OK to publish the code openly?
5. Is a Hindi native speaker available to review the letter?
6. IDD licence: register and read the terms before downloading anything? (Default: skip.)
7. Which district's DRSC should the sample letter be addressed to, and who is the correct addressee there?
8. Demo video voice-over language: English, Hindi, or both with subtitles?

## 16. Sources (checked 14 Dec 2026)
- Ultralytics CoreML (M4 tables, export args, requirements): https://docs.ultralytics.com/integrations/coreml/
- YOLO26 model page (sizes, mAP, licence notes): https://docs.ultralytics.com/models/yolo26/
- Ultralytics licence: https://www.ultralytics.com/license · Tracking: https://docs.ultralytics.com/modes/track/
- Ultralytics version: https://pepy.tech/project/ultralytics
- RF-DETR: https://arxiv.org/abs/2511.09554, https://blog.roboflow.com/rf-detr-nano-small-medium/, CoreML export https://rfdetr.roboflow.com/latest/cookbooks/export-coreml/
- DEIMv2: https://github.com/Intellindust-AI-Lab/DEIMv2 (licence via mirrors/HF cards)
- YuNet: https://github.com/opencv/opencv_zoo/tree/main/models/face_detection_yunet
- open-image-models: https://github.com/ankandrew/open-image-models · fast-alpr: https://pypi.org/project/fast-alpr/
- IDD detection classes: https://mobility.iiit.ac.in/idd95k_blog.php, https://datasetninja.com/idd-detection
- MoRTH 2024 via PolicyEdge: https://www.policyedge.in/p/morth-road-accidents-report-2024-highways-over-speeding-and-young-adults-remain-key-risks
- WHO fact sheet (dated 20 Jul 2026; now says ~1.16 million deaths/yr): https://www.who.int/news-room/fact-sheets/detail/road-traffic-injuries
- IRC:99-2018: https://law.resource.org/pub/in/bis/irc/irc.gov.in.099.2018.pdf · MoRTH 1987 circular (no speed breakers on NH): https://morth.gov.in/sites/default/files/comprehensive_compendium_circular/604.10-23.09.1987.pdf · MoRTH 2019 circular (traffic calming per IRC:99-2018 on NH): https://morth.gov.in/sites/default/files/comprehensive_compendium_circular/604.44-20.09.2019%20Road%20Safety%20Measures%20on%20Stretches%20of%20National%20Highways-%20Regarding.pdf
- CoERS DDHI/Sanjaya: https://coers.iitm.ac.in/ddhi-2-2/, https://www.iitm.ac.in/happenings/press-releases-and-coverages/iit-madras-centre-excellence-road-safety-launches-sanjaya
- Next.js support policy: https://nextjs.org/support-policy · FastAPI version: https://pepy.tech/projects/fastapi
- Guidelines PDF (rules summarised by the user, not re-read): https://d8it4huxumps7.cloudfront.net/uploads/submissions_case/6b1a6a2a00aba_online_hackathon_submission_guidelines_1.pdf
