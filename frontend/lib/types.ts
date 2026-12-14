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
