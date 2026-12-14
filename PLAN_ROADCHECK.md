# Road check: implementation plan

"Check a road before it opens, measure it after it opens." A new part of Gati Gawah.
Written 15 Dec 2026. Submission closes 20 Dec 2026 23:59 IST (own deadline 20 Dec 17:00).

Markers: **[V]** read in the primary source on 15 Dec 2026 (see Sources). **[UNCONFIRMED]** not checked
in a primary source; treat as an assumption. **[H]** our own screening heuristic, not a standard.

---

## 1. Goal in plain words
Someone (a DRSC member, a PWD engineer, an NGO) traces a planned road, bypass or U-turn on the map
and enters its design speed. The app flags weak spots in the layout: bends too sharp for that speed,
U-turns, merges or crossings hidden on or just after a bend, and a school with no crossing near it.
It shows them on a risk map and prints a report: where, why, what to change before opening. Each
flagged spot gets a "Measure here after opening" button that creates a normal Gati Gawah site, so the
existing video tracker can measure real speeds at exactly the predicted spots.

It is a **screening aid**, not a road safety audit (IRC:SP:88) and not a design check by an engineer.
Road safety audits and professional design-review software already exist. What we add is a free,
map-based first look that anyone can run, linked to field speed measurement after opening.
The vision model is not used here: an unbuilt road has no video. This works from layout geometry only.

## 2. Scope
**In (build by 20 Dec):**
- Trace a road centre line on the map; drop points for U-turn, merge, crossing, school.
- Design speed (IRC values only), terrain (plain/rolling or hilly), lanes (single or two).
- Curve detection and radius estimate from the noisy trace.
- Checks: curve radius vs IRC minimum; stopping sight distance (SSD) set-back on each bend;
  conflict point (U-turn, merge, crossing) on a bend or within one SSD of it; school without a crossing.
- Risk map (coloured bends and flagged points) and a printable report (English).
- "Measure here after opening" creates a site through the existing `POST /sites`.
- Trace kept in the browser (localStorage) so a reload does not lose it.

**Out (later, say so in the docs):**
- Traffic simulation (SUMO with its surrogate safety measures device; FHWA SSAM) for near-collision points.
- Vertical geometry: flyover and summit visibility, gradients (needs elevations; SP:23).
- Roundabout geometry (entry deflection, circulating speed).
- Importing the alignment from a drawing (DXF/KML/GeoJSON) instead of tracing; typed radius overrides.
- Hindi report, saving checks on the server, intersection sight triangles, superelevation and
  transition-length checks, snow-bound terrain.

## 3. User flow (page `/check`, nav label "Check a plan")
1. **Find the area**: the existing `LocationPicker` (current location, place search, tap). Its pin centres the trace map.
2. **Describe the plan**: name, road type (village/SH/NH, needed only for "Measure here"), design speed
   (select: 20, 25, 30, 40, 50, 60, 65, 80, 100 km/h), terrain, lanes. Hint line: IRC:73 ruling design
   speeds in plain terrain are 100 (NH/SH), 80 (MDR), 65 (ODR), 50 (village roads) [V].
3. **Trace**: mode buttons `Road | U-turn | Merge | Crossing | School`, plus `Undo` and `Clear`.
   In Road mode each tap adds a centre-line point. Tapping is refused below zoom 17 with the note
   "Zoom in closer to trace accurately". Guidance text: "On bends, add a point every 10 to 20 m."
4. **Check**: button posts to `POST /roadcheck`. The map recolours: bends green/yellow/red, flagged
   points ringed. Below: summary tiles, a bend table and a findings list, then `Print or save as PDF`.
5. **After opening**: each finding and each bend row has "Measure here after opening" which creates a site
   (name `"<plan name>: <what> at km <chainage>"`, lat/lon of the spot, `limit_kmh` = design speed,
   `place_type` = `school` for school findings else `other`) and opens `/sites/<id>`, where the existing
   upload, results, letter and before/after flow takes over.

## 4. Files
Backend (stdlib maths only, no new dependency):
| File | Change |
|---|---|
| `backend/alignment.py` | NEW. Geometry: lat/lon to local metres and back, resampling, headings, smoothing, curve detection, circle fit, projecting a point onto the line. No standards in here. |
| `backend/roadcheck.py` | NEW. IRC constants and tables, `r_min`, `ssd`, `setback`, `safe_speed`, the four rules, `check(plan) -> dict`. |
| `backend/models.py` | ADD `Feature` and `RoadPlan` Pydantic models (section 5). |
| `backend/app.py` | ADD `POST /roadcheck` (stateless, returns `roadcheck.check(plan)`). CORS already allows POST + JSON. |
| `backend/tests/test_alignment.py` | NEW. Geometry tests (section 8). |
| `backend/tests/test_roadcheck.py` | NEW. Standards, rules and one API test (section 8). |

Frontend:
| File | Change |
|---|---|
| `frontend/app/check/page.tsx` | NEW. Form state, localStorage autosave, calls API, lays out steps 1 to 5. Keep under 150 lines; move state into a `useRoadCheck` hook in the same file or `frontend/lib/useRoadCheck.ts` if it grows. |
| `frontend/components/TraceMap.tsx` | NEW. Leaflet map (dynamic import, `ssr: false`, same pattern and tile layer as `PinMap.tsx`/`SiteMap.tsx`): click handler per mode, `Polyline` for the trace, `CircleMarker` per feature, result overlay (bend paths coloured with `COLOURS` from `lib/format.ts`), popups with the finding text. Reuse the `.map` CSS class. |
| `frontend/components/CheckReport.tsx` | NEW. Summary, bend table, findings list, disclaimer, `PrintButton`, "Measure here after opening" (uses `postJson` from `lib/api.ts` and `useRouter`). Wrap printable part in `.sheet` like the letter page. |
| `frontend/lib/types.ts` | ADD `RoadPlan`, `Feature`, `Bend`, `Finding`, `CheckResult` (mirror section 5). |
| `frontend/components/TopBar.tsx` | ADD `["/check", "Check a plan"]` to `LINKS`. |
| `frontend/app/research/page.tsx` | OPTIONAL: a short "Road check method" block with the formulas and limits. Skip if short of time. |
| `README.md`, `docs/idea.md`, `PROGRESS.md` | Update after it works (docs/idea.md already describes it as planned; switch the wording to built only when it is). |

Reused as is: `LocationPicker`, `lib/geo.ts` (`Pin`, `toPin`), `lib/api.ts` (`postJson`, `ApiError`),
`PrintButton`, print CSS (`.no-print`, `.sheet`), `COLOURS`, `POST /sites`, `backend/geo.py` (`EARTH_KM`).

## 5. Data model and API
No database change. Nothing is stored on the server.

`POST /roadcheck` request (`RoadPlan`):
```json
{
  "name": "Bypass near Rampur school",
  "design_speed_kmh": 80,
  "terrain": "plain_rolling",
  "lanes": "two",
  "road": [[13.0001, 80.2001], [13.0002, 80.2003]],
  "features": [{"kind": "uturn", "at": [13.001, 80.201]}]
}
```
Validation (Pydantic, 422 on failure): `name` 2 to 120 chars; `design_speed_kmh` in
`Literal[20, 25, 30, 40, 50, 60, 65, 80, 100]`; `terrain` in `plain_rolling | hilly`; `lanes` in
`single | two`; `road` 2 to 2000 points, each lat in [-90, 90], lon in [-180, 180]; `features` at most 200,
`kind` in `uturn | merge | crossing | school`. In `check()`: drop consecutive points closer than 0.5 m;
reject (raise `ValueError`, route returns 422) if the length is under 50 m or over 20 km.

Response (`CheckResult`):
```json
{
  "length_m": 1840.2,
  "design": {"speed_kmh": 80, "ssd_m": 120, "r_min_m": 229.1, "e": 0.07, "f": 0.15, "n_m": 1.75},
  "bends": [{
    "id": 1, "start_m": 410.0, "end_m": 585.0, "deflection_deg": 88.0, "radius_m": 103.0,
    "traced_points": 11, "status": "fail", "safe_speed_kmh": 53,
    "setback_m": 19.0, "setback_exact": true, "path": [[13.0, 80.2], [13.0, 80.2]]
  }],
  "findings": [{
    "rule": "curve_radius", "severity": "high", "bend": 1,
    "where": {"chainage_m": 497.5, "lat": 13.0, "lon": 80.2},
    "why": "Bend radius about 103 m; 80 km/h needs at least 229 m.",
    "change": "Flatten the bend to at least 229 m radius, or design this stretch for 50 km/h or less with curve warning signs.",
    "basis": "IRC:73-1980 para 9.4.1, R = V^2 / 127(e+f), e = 0.07, f = 0.15"
  }],
  "warnings": ["Bend 2 has only 3 traced points; add points every 10 to 20 m for a reliable radius."],
  "disclaimer": "Screening aid from a hand-traced layout. Not a road safety audit (IRC:SP:88) or a design check. Confirm every finding against the design drawings."
}
```
`status`: `fail` (radius < R_min), `warn` (R_min <= radius < 1.15 R_min, inside trace error), `ok`,
`unsure` (fewer than 4 traced points on the bend). `severity`: `high`, `medium`, `info`.
Rules: `curve_radius`, `conflict_near_bend`, `school_no_crossing`, `feature_off_road`.

## 6. Maths
All lengths in metres, speeds in km/h, angles in radians inside the code (degrees only in output).

### 6.1 Standards (all [V] unless marked)
| Quantity | Formula or value | Source |
|---|---|---|
| Minimum curve radius | `R_min = V^2 / (127 (e + f))` | IRC:73-1980 para 9.4.1 [V] |
| Side friction | `f = 0.15` | IRC:73-1980 para 9.4.1 [V] |
| Max superelevation | `e = 0.07` plain and rolling (also snow-bound), `e = 0.10` hilly not snow-bound | IRC:73-1980 para 9.3.1 [V] |
| Check: R_min with e 0.07 | 50 km/h 89.5 m, 65 km/h 151.2, 80 km/h 229.1, 100 km/h 357.9 | IRC:73 Table 16 lists 90, 155, 230, 360 (rounded up) [V] |
| Stopping sight distance | `SSD = 0.278 V t + V^2 / (254 f)`, `t = 2.5 s` | IRC:66-1976 paras 2.2-2.4 and IRC:73-1980 para 8.2 [V] |
| SSD design values (use these, do not recompute) | 20:20, 25:25, 30:30, 40:45, 50:60, 60:80, 65:90, 80:120, 100:180 m | IRC:66 Table 1 = IRC:73 Table 11 [V] |
| Longitudinal friction in that table | 0.40 (20-30), 0.38 (40), 0.37 (50), 0.36 (60, 65), 0.35 (80, 100) | same tables [V] |
| Set-back on a bend | `m = R - (R - n) cos(theta)`, `theta = S / (2 (R - n))` radians; S measured along the inner lane centre | IRC:73-1980 para 9.7.2 [V] |
| n | 0 on single-lane roads; half a lane on two-lane roads. Two-lane carriageway without kerbs 7.0 m, so `n = 1.75` | IRC:73 para 9.7.2 and Table 7 [V] |
| Eye and object height for SSD | 1.2 m and 0.15 m (only for the report text; no vertical check) | IRC:66 para 2.6 [V] |
| Ruling design speeds (hint only) | plain: NH/SH 100, MDR 80, ODR 65, village 50 | IRC:73 Table 2 [V] |
| Safe speed for a bend | `V_safe = sqrt(127 R (e + f))`, rounded down | inverse of the R_min formula [V formula; using it as an advisory speed is H] |
| Curve design tables | IRC:38-1988 "Guidelines for design of horizontal curves" | file is a 43 MB scan; contents not read [UNCONFIRMED] |
| Current edition | IRC:73-2023 "Geometric Design Standards for Non-Urban Roads" exists per IRC catalogue and a MoRTH circular; we read the 1980 text | values may have changed [UNCONFIRMED] |
| Road safety audit stages | IRC:SP:88 (2010 edition on law.resource.org; a 2019 revision with stages feasibility, detailed design, construction, pre-opening, existing road per secondary sources) | [UNCONFIRMED for 2019] |

Note found while checking: IRC:73 Table 11 prints "118" as the calculated SSD at 80 km/h, but its own
components are 56 + 72 = 128 (and the formula gives 127.6). The design value is 120. We use the design
values as published and say so in the report basis.

### 6.2 Rules
1. **Curve radius** [V threshold]: for each bend, `fail` if `radius < R_min`, `warn` if `< 1.15 R_min`
   (1.15 = measured trace error, section 6.4; [H]). Severity high / medium.
   Change text: "Flatten to at least {R_min} m, or design this stretch for {V_safe} km/h with curve warning signs."
2. **Sight set-back** [V formula]: for every bend, `m = setback(R, SSD, n)`. Reported as
   "Keep the inside of this bend clear of walls, trees, tall crops and buildings for {m} m from the centre line."
   The formula assumes the sight line lies within the curve, i.e. `SSD <= bend length`. If not, still
   report it with `setback_exact: false` and the note "sight line runs past the bend; this over-estimates
   the clearance". Shown in the bend table, not as a finding (we cannot see obstructions).
3. **Conflict near a bend** [H, built on the SSD definition]: project each U-turn, merge or crossing onto the
   line (chainage `s`, offset `d`). If `d > 30 m`: finding `feature_off_road` (info), skip. If `s` is inside
   a bend: high. If within one SSD before the bend start or after the bend end: medium.
   Why: "A driver coming round this bend may not see a vehicle turning or a person crossing in time to stop
   (stopping distance at {V} km/h is {SSD} m)." Change: "Move it at least {SSD} m clear of the bend, or
   lower the approach speed and add warning signs." No IRC clause found for a minimum U-turn distance from
   a curve (IRC:SP:84 not read) [UNCONFIRMED]; label the basis "derived from SSD, IRC:66".
4. **School without a crossing** [H]: for each school point, `feature_off_road` check as above, then
   finding medium if no crossing within `SCHOOL_CROSSING_M = 100` m along the road. Change: "Add a marked
   pedestrian crossing near the school gate, with school zone signs." Pedestrian facility guidance is
   IRC:103-2012 and school zones IRC:SP:32; neither was read, so the 100 m is [UNCONFIRMED] and must be
   labelled as our screening value.

### 6.3 Geometry pipeline (`backend/alignment.py`)
Constants (named, with these values; all tuned on the synthetic tests in section 8):
```
EARTH_M = 6_371_000          # same sphere as backend/geo.py
MIN_STEP_M = 0.5             # drop duplicate taps
STEP_M = 5.0                 # resample spacing
SMOOTH_M = 40.0              # heading moving-average window (odd count: int(40/5) | 1 = 9 samples)
BEND_CURVATURE = 1 / 600     # 1/m; a sample is "on a bend" above this (bends flatter than 600 m are ignored;
                             #   the largest R_min used is 357.9 m, so nothing that can fail is missed)
MIN_DEFLECTION = radians(20) # smaller turns are treated as trace wobble
JOIN_GAP_M = 40.0            # join same-direction bend pieces split by noise
OFF_ROAD_M = 30.0
MIN_BEND_POINTS = 4          # fewer traced taps on a bend -> status "unsure" + warning
```
Steps:
1. **Project** to a local plane around the first point `(lat0, lon0)`:
   `x = EARTH_M * radians(lon - lon0) * cos(radians(lat0))`, `y = EARTH_M * radians(lat - lat0)`.
   Inverse for output paths. Error under 0.1% over 20 km at Indian latitudes (fine for screening).
2. **Clean**: drop points closer than `MIN_STEP_M` to the previous one.
3. **Resample** at `STEP_M` along arc length (walk the polyline, carrying the remainder between segments).
   This removes the uneven spacing of taps. Keep, for every resampled point, its chainage `s`.
4. **Headings** of each resampled segment with `atan2(dy, dx)`, **unwrapped** (add the wrapped difference
   `(h - prev + pi) % (2 pi) - pi` to the previous value) so a bend past 180 degrees has no jump.
5. **Smooth** headings with a centred moving average of 9 samples (shrink the window at the ends).
6. **Curvature** `k_i = (h_{i+1} - h_i) / STEP_M` (signed: left positive).
7. **Label** each sample `+1`/`-1` if `|k| > BEND_CURVATURE` else 0. **Close gaps**: a run of 0s no longer
   than `JOIN_GAP_M` between two equal labels takes that label (this is what stops noise splitting a bend).
8. **Bends** are runs of equal non-zero label with total deflection `|h_end - h_start| >= MIN_DEFLECTION`.
9. **Radius** of a bend: least-squares circle fit (Kasa) to the resampled points of the run after trimming
   `SMOOTH_M / 2` from each end (smoothing spreads a bend by about half the window on each side).
   Kasa: solve the 3x3 normal equations for `x^2 + y^2 + D x + E y + F = 0` (Gaussian elimination with
   partial pivoting, about 15 lines), `R = sqrt(D^2/4 + E^2/4 - F)`. Fall back to
   `R = max(run_length - SMOOTH_M, STEP_M) / deflection` if fewer than 3 points remain or the system is
   singular. Bend `start_m`/`end_m` are the untrimmed run ends.
10. **Project a feature**: nearest point over all original (cleaned) segments; return chainage and offset.
11. **traced_points** of a bend: number of cleaned taps with chainage inside `[start_m, end_m]`.

Why this way: three-point radius on raw taps swings wildly with 1 to 2 m of tap error; heading
smoothing plus a circle fit over the whole bend averages that error out. Prototype results (40 random
traces each, taps every 15 m, 1 m tap noise): R = 100 m, 90 degree bend: 38/40 within 15%; R = 60 m,
120 degrees: 37/40; R = 230 m, 45 degrees: 34/40, and 3/40 split into 2 bends. 30 noisy 1 km straights:
0 false bends. With 2 m tap noise gentle bends (R >= 230 m) become unreliable, hence the zoom 17 rule.

### 6.4 Noise in hand tracing
- Leaflet's metres per pixel at zoom z is about `156543 * cos(lat) / 2^z`: about 1.1 m at zoom 17 and
  0.55 m at zoom 18 at 25 degrees N. A tap is typically 1 to 3 px off, so zoom 17+ keeps error near 1 to 3 m.
  The UI refuses road taps below `MIN_TRACE_ZOOM = 17`.
- The radius is an estimate of the average radius of the bend; a bend with a tighter middle reads
  slightly flatter than its tightest part. The `warn` band (15%) and the disclaimer cover this.
- Bends with fewer than 4 taps are `unsure`, with a warning to add points.
- The report always says: "Radii are estimated from a hand trace (about 10 to 15% error); check
  borderline bends against the design drawing."

## 7. Report content
Header: plan name, date, design speed, terrain, lanes, SSD and R_min in use, total length.
Tiles: bends found, bends too sharp, conflict points near bends, schools without a crossing.
Bend table: id, km from start, deflection, estimated radius, needed radius, status, safe speed, set-back.
Findings: severity badge, where (km and lat/lon), why, what to change, basis.
Footer: disclaimer, method note (formulas and their IRC clauses), "Map data (c) OpenStreetMap contributors".
Print: map is hidden in print if it renders badly (`no-print`); the table carries the locations.

## 8. Tests (expected numbers)
Run only these files: `.venv/bin/python -m pytest -q backend/tests/test_alignment.py backend/tests/test_roadcheck.py`
(fast, no video, no model). The API test imports `backend.app`, which loads OpenCV; that is fine but it is
the slowest part.

`test_roadcheck.py`
- `r_min(50, "plain_rolling") == approx(89.5, abs=0.1)`; 80 -> 229.1; 100 -> 357.9; `r_min(50, "hilly")` -> 78.7.
- `ssd(50) == 60`, `ssd(80) == 120`, `ssd(100) == 180`; `ssd_formula(50, 0.37) == approx(61.4, abs=0.1)`,
  `ssd_formula(100, 0.35) == approx(182.0, abs=0.1)`.
- `setback(230, 120, 1.75) == approx(9.59, abs=0.01)`; `setback(90, 60, 1.75)` -> 6.80; `setback(90, 60, 0)` -> 4.95.
- `safe_speed(60, "plain_rolling") == 40` (sqrt(1676.4) = 40.9, rounded down); `safe_speed(100, ...) == 52`.
- Synthetic plan (helper builds a road in local metres around (13.0, 80.2) and converts to lat/lon):
  150 m straight, 90 degree left arc of R = 100 m, 150 m straight, taps every 15 m.
  - design 80 -> 1 bend, `fail`, radius 97 to 103, safe speed 51 to 53, one `curve_radius` high finding.
  - Same layout with R = 95 m at design 50 -> `warn` (89.5 <= 95 < 1.15 x 89.5 = 102.9).
  - design 40 -> `ok` (R_min 57.3).
  - U-turn 50 m after the arc end, on the line, design 80 (SSD 120) -> `conflict_near_bend` medium.
    U-turn at the arc middle -> high. U-turn 300 m away -> none. U-turn 60 m off the line -> `feature_off_road`.
  - School with a crossing 80 m along the road -> no finding; crossing 150 m away -> `school_no_crossing`.
- API: valid plan -> 200 with keys `bends, findings, design`; one road point -> 422; design speed 70 -> 422;
  a 10 m road -> 422.

`test_alignment.py`
- Round trip lat/lon -> metres -> lat/lon within 1e-7 degrees.
- Resampling a 100 m straight with taps at 0, 7, 100 m gives 21 points 5 m apart.
- Unwrap: headings across the +-180 degree line give no jump bigger than 0.1 rad.
- Noise-free arcs: R = 100 / 90 deg, R = 60 / 120 deg, R = 230 / 45 deg, R = 400 / 30 deg -> exactly 1 bend each,
  radius within 3%, deflection within 3 degrees.
- Noisy arcs, 1 m Gaussian tap noise, `random.Random(seed)` for seeds 0 to 39: R = 100 / 90 deg and
  R = 60 / 120 deg -> one bend every time and at least 34 of 40 radii within 15%.
- 1 km straight with 1 m noise, seeds 0 to 29 -> no bends.
- S-bend (left R = 100, 60 deg, then right R = 100, 60 deg, 50 m straight between) -> 2 bends of opposite sign.
- Feature 20 m to the side of the middle of a 200 m straight -> chainage 100 +- 1, offset 20 +- 0.5.

No frontend test runner exists; verify the UI by hand (section 10).

## 9. Build order (commit and push after each step)
Tell the user the plan for each step and wait for "go ahead" before starting it.
1. `backend/alignment.py` + `test_alignment.py`. Commit `feat: add alignment geometry for the road check`.
2. `backend/roadcheck.py` (constants, `r_min`, `ssd`, `setback`, `safe_speed`, four rules, `check`) + its unit tests.
   Commit `feat: add IRC curve and sight distance rules for the road check`.
3. `models.py` + `POST /roadcheck` + API tests. Commit `feat: add road check endpoint`.
4. `types.ts`, `TraceMap.tsx`, `app/check/page.tsx`, `TopBar` link: trace, features, check, map overlay.
   Read `frontend/AGENTS.md` and the Next.js docs in `node_modules/next/dist/docs/` first.
   `npm run typecheck`. Commit `feat: add plan tracing page`.
5. `CheckReport.tsx` with print and "Measure here after opening". `npm run typecheck`.
   Commit `feat: add road check report and link to measurement`.
6. Docs: README section, `docs/idea.md` wording (built vs planned), PROGRESS.md, optional Research block.
   Commit `docs: describe the road check`.

Each commit: `git push origin main`. Never add `Co-Authored-By` lines or "Generated with Claude" text
to commits, PRs or docs.

## 10. Verification
- Unit and API tests above pass.
- Manual, desktop and 375 px wide: trace a real-looking bypass with one sharp bend, one gentle bend, a U-turn
  just after the sharp bend and a school without a crossing. Expect: sharp bend red, gentle green, U-turn
  flagged, school flagged. Change design speed to 40 and re-check: the sharp bend should turn green or yellow.
- Reload the page: the trace is still there (localStorage).
- "Measure here after opening" creates a site at the right pin with limit = design speed; it appears on `/map`.
- Print preview: one clean A4 report, no nav bar.
- `npm run build` once at the end (heavier; run on power, not in a hot room).
- Demo video idea (10%): 20 s of this flow after the speed-measurement part: "before opening, check the
  plan; after opening, measure the same spot".

## 11. Risks
- **Biggest: over-claiming.** Judges may read it as an audit tool. Every screen and the report carry the
  disclaimer; docs say "screening aid", name IRC:SP:88 audits as the real process, and the U-turn and
  school rules are labelled as our heuristics.
- Trace accuracy: gentle bends and coarse taps give wrong radii. Mitigated by the zoom 17 rule, `unsure`
  status, the 15% warn band and the tests above. Planned roads are not on the base map, so the user traces
  from a drawing by eye; typed radii or drawing import are the real fix (later).
- Standards drift: values come from IRC:73-1980 and IRC:66-1976; IRC:73-2023 exists and was not read.
  Say "per IRC:73-1980" everywhere and list the 2023 edition as to be checked.
- Time: about 1.5 days of work with 5 days left, alongside the demo video, deck and field filming.
  Steps 1 to 3 alone are useful (API + tests); if time runs out, stop after step 4 with a minimal results
  list and skip the print polish.
- The plan ignores elevation, so flyovers and summit curves are not checked at all; say so.
- OSM tile usage policy: tracing makes many tile requests at high zoom; fine for a demo, not for heavy use.

## 12. Sources
- IRC:66-1976 Recommended practice for sight distance on rural highways: https://law.resource.org/pub/in/bis/irc/irc.gov.in.066.1976.pdf (paras 2.2-2.6, Table 1 read)
- IRC:73-1980 Geometric design standards for rural (non-urban) highways: https://law.resource.org/pub/in/bis/irc/irc.gov.in.073.1990.pdf (Tables 2, 7, 11, 12, 15, 16; paras 8.2, 9.3.1, 9.4.1, 9.7.2 read)
- IRC:38-1988 (not read, 43 MB scan): https://law.resource.org/pub/in/bis/irc/irc.gov.in.038.1988.pdf
- IRC:SP:88-2010: https://law.resource.org/pub/in/bis/irc/irc.gov.in.sp.088.2010.pdf (not read in full)
- IRC catalogue listing IRC:73-2023: https://www.irc.nic.in/WriteReadData/LINKS/Updated%20Catalogue,%202026(1)ed1ad28e-67a2-4bfe-82c1-4c3b75fa9107.pdf
- IRC:103-2012 pedestrian facilities (not read): https://law.resource.org/pub/in/bis/irc/irc.gov.in.103.2012.pdf
- IRC:SP:84-2014 (not read): https://law.resource.org/pub/in/bis/irc/irc.gov.in.sp.084.2014.pdf

## 13. Handover (for a fresh Claude Code chat)
- Project: `/Users/kanishk_pandey/Desktop/road_hack`, Gati Gawah, Road Safety Hackathon 2027 (IIT Madras CoERS),
  theme "Safer Speeds on Rural Roads and Highways". Read `PROGRESS.md`, `README.md`, `PLAN.md`, `docs/idea.md`
  and this file first. Team of one; the user prefers short replies.
- Constraints: free, no paid APIs, no LLM in the product, runs on a MacBook Air M4, AGPL-3.0, no new
  dependencies for this feature (stdlib maths in Python; react-leaflet already installed).
- The laptop overheats: run only the targeted pytest files and `npm run typecheck`; run `npm run build`
  once at the end; do not run the video pipeline or evaluation scripts for this feature.
- Backend: FastAPI in `backend/app.py`, Pydantic models in `backend/models.py`, tests with pytest in
  `backend/tests/`. Run: `.venv/bin/uvicorn backend.app:app`. Frontend: Next.js 16 in `frontend/` with
  breaking changes: read `frontend/AGENTS.md` and `node_modules/next/dist/docs/` before writing frontend code.
  Leaflet components must be loaded with `next/dynamic` and `ssr: false` (see `PinMap.tsx`, `SiteMap.tsx`).
- Working rules: tell the user the plan and wait for "go ahead" before each task. Commit and push to
  `origin main` after each working piece (section 9). Never add `Co-Authored-By` or "Generated with Claude"
  lines. Conventional commit messages.
- Do not claim the road check is a road safety audit or that it is novel as a design check. Keep every
  [UNCONFIRMED] and [H] label visible in the report basis text.
- Throwaway prototype used to set the constants and expected numbers (not part of the repo, may be gone):
  `/private/tmp/claude-501/s/953416790587/scratchpad/proto/c3.py` with the constants of `c4.py`.
- Start at section 9, step 1.
