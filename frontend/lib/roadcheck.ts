import type { Bend, FeatureKind, Finding, Score } from "./types";

export const DESIGN_SPEEDS = [20, 25, 30, 40, 50, 60, 65, 80, 100];
// Below this zoom a tap is too coarse for a usable radius.
export const MIN_TRACE_ZOOM = 17;

export const FEATURE_TEXT: Record<FeatureKind, string> = {
  uturn: "U-turn",
  merge: "Merge",
  crossing: "Crossing",
  school: "School",
};

export const STATUS_SCORE: Record<Bend["status"], Score> = { fail: "red", warn: "yellow", ok: "green", unsure: "grey" };
export const STATUS_TEXT: Record<Bend["status"], string> = {
  fail: "Too sharp", warn: "Borderline", ok: "Meets minimum", unsure: "Add points",
};

export const SEVERITY_SCORE: Record<Finding["severity"], Score> = { high: "red", medium: "yellow", info: "grey" };
export const SEVERITY_TEXT: Record<Finding["severity"], string> = { high: "High", medium: "Medium", info: "Note" };

export const RULE_TEXT: Record<Finding["rule"], string> = {
  curve_radius: "sharp bend",
  conflict_near_bend: "conflict point near bend",
  school_no_crossing: "school without crossing",
  feature_off_road: "point off the road",
};

export const km = (metres: number) => (metres / 1000).toFixed(2);
