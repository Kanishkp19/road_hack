CREATE TABLE IF NOT EXISTS site (
  id INTEGER PRIMARY KEY, name TEXT NOT NULL, district TEXT, lat REAL, lon REAL,
  road_type TEXT NOT NULL CHECK(road_type IN ('village','SH','NH')),
  place_type TEXT NOT NULL CHECK(place_type IN ('school','market','habitation','other')),
  limit_kmh INTEGER NOT NULL CHECK(limit_kmh BETWEEN 10 AND 120),
  created_at TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS run (
  id INTEGER PRIMARY KEY, site_id INTEGER NOT NULL REFERENCES site(id),
  label TEXT NOT NULL CHECK(label IN ('before','after')),
  status TEXT NOT NULL DEFAULT 'uploaded' CHECK(status IN ('uploaded','processing','done','failed')),
  error TEXT, video_sha256 TEXT, recorded_at TEXT, line_a TEXT, line_b TEXT,
  distance_m REAL CHECK(distance_m BETWEEN 5 AND 100),
  video_meta TEXT, stats TEXT, model TEXT, created_at TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS passage (
  id INTEGER PRIMARY KEY, run_id INTEGER NOT NULL REFERENCES run(id), track_id INTEGER, cls TEXT,
  direction TEXT, t_a REAL, t_b REAL, speed_kmh REAL, conf REAL, still_path TEXT);
