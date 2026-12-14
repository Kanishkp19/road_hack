import type { Score, Site, Summary } from "./types";

export const COLOURS: Record<Score, string> = {
  grey: "#6b7280",
  green: "#15803d",
  yellow: "#b45309",
  red: "#b91c1c",
};

export const SCORE_TEXT: Record<Score, string> = {
  grey: "Not enough data",
  green: "Within limit",
  yellow: "Over limit",
  red: "Far over limit",
};

export const percent = (share: number | undefined) =>
  share === undefined ? "–" : `${Math.round(share * 100)}%`;

export const value = (n: number | undefined) => (n === undefined ? "–" : n.toFixed(1));

export const className = (cls: string) => cls.replace(/_/g, " ");

export function p85Text(s: Summary): string {
  if (s.p85 === undefined || !s.p85_ci90) return "–";
  return `${s.p85.toFixed(1)} (${s.p85_ci90[0]}–${s.p85_ci90[1]})`;
}

export const ROAD_TEXT: Record<Site["road_type"], string> = {
  village: "Village road",
  SH: "State Highway",
  NH: "National Highway",
};

export const PLACE_TEXT: Record<Site["place_type"], string> = {
  school: "Near a school",
  market: "Near a market",
  habitation: "Near homes",
  other: "Open stretch",
};
