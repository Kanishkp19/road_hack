export type Lang = "en" | "hi";
export type Score = "grey" | "green" | "yellow" | "red";

export interface Summary {
  n: number;
  low_sample: boolean;
  mean?: number;
  median?: number;
  p85?: number;
  p85_ci90?: [number, number];
  max?: number;
  share_over_limit?: number;
  share_over_limit_10?: number;
}

export interface Stats {
  limit_kmh: number;
  overall: Summary;
  by_class: Record<string, Summary>;
  by_direction: Record<string, Summary>;
  histogram: { from: number; count: number }[];
  rejected: Record<string, number>;
  video: { duration_s: number; fps: number; frames: number };
  video_sha256: string;
  model: string;
  distance_m: number;
  warnings?: string[];
}

export interface Run {
  id: number;
  site_id: number;
  label: "before" | "after";
  status: "uploaded" | "processing" | "done" | "failed";
  error: string | null;
  recorded_at: string | null;
  video_meta: { km_from_pin?: number } | null;
  created_at: string;
  stats: Stats | null;
}

export interface Site {
  id: number;
  name: string;
  district: string;
  lat: number | null;
  lon: number | null;
  road_type: "village" | "SH" | "NH";
  place_type: "school" | "market" | "habitation" | "other";
  limit_kmh: number;
  score: Score;
  latest: Run | null;
}

export interface Fix {
  id: string;
  measure: Record<Lang, string>;
  reference: string;
  cost_note: string;
  caution: Record<Lang, string> | null;
}

export interface SiteDetail extends Site {
  runs: Run[];
  fixes: Fix[];
}

export interface Passage {
  id: number;
  cls: string;
  direction: string;
  speed_kmh: number;
  t_a: number;
}

export interface RunDetail extends Run {
  progress: number | null;
  site: Site;
  passages: Passage[];
}

export interface Change {
  delta: number;
  ci90: [number, number];
}

export interface Comparison {
  before: Run;
  after: Run;
  change: { mean: Change; p85: Change; share_over_limit: Change };
}

export type LatLon = [number, number];
export type FeatureKind = "uturn" | "merge" | "crossing" | "school";

export interface Feature {
  kind: FeatureKind;
  at: LatLon;
}

export interface RoadPlan {
  name: string;
  road_type: Site["road_type"];
  design_speed_kmh: number;
  terrain: "plain_rolling" | "hilly";
  lanes: "single" | "two";
  road: LatLon[];
  features: Feature[];
}

export interface Bend {
  id: number;
  start_m: number;
  end_m: number;
  deflection_deg: number;
  radius_m: number;
  traced_points: number;
  status: "fail" | "warn" | "ok" | "unsure";
  safe_speed_kmh: number;
  setback_m: number;
  setback_exact: boolean;
  path: LatLon[];
}

export interface Finding {
  rule: "curve_radius" | "conflict_near_bend" | "school_no_crossing" | "feature_off_road";
  severity: "high" | "medium" | "info";
  bend: number | null;
  where: { chainage_m: number; lat: number; lon: number };
  why: string;
  change: string;
  basis: string;
}

export interface StopOutcome {
  sight_m: number;
  hard_brake: number;
  cannot_stop: number;
}

export interface Simulation {
  drivers: number;
  bends: { id: number; p85_kmh: number; share_over_safe: number }[];
  conflicts: { kind: FeatureKind; chainage_m: number; built: StopOutcome; cleared: StopOutcome }[];
}

export interface CheckResult {
  length_m: number;
  design: { speed_kmh: number; ssd_m: number; r_min_m: number; e: number; f: number; n_m: number };
  bends: Bend[];
  findings: Finding[];
  warnings: string[];
  disclaimer: string;
  simulation: Simulation;
}
