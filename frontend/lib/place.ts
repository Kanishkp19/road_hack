import type { Pin } from "./geo";
import type { Site } from "./types";

export interface PlaceGuess {
  name: string;
  district: string;
  road_type: Site["road_type"];
  place_type: Site["place_type"];
  limit_kmh: number;
  /** False when the speed limit is only a suggestion, not read from the map. */
  limitFromMap: boolean;
}

type Tags = Record<string, string>;

const REVERSE_URL = "https://nominatim.openstreetmap.org/reverse";
const OVERPASS_URL = "https://overpass-api.de/api/interpreter";
const TIMEOUT_MS = 12_000;
// Suggestions only; the user checks them against the signboard.
const LIMITS = { school: 30, market: 30, habitation: 40, other: 50 };
const HIGHWAY_LIMITS = { village: 40, SH: 60, NH: 80 };

async function getJson<T>(url: string): Promise<T | null> {
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) });
    return response.ok ? ((await response.json()) as T) : null;
  } catch {
    return null; // the form still works, the user just fills it in
  }
}

function address(pin: Pin) {
  const params = new URLSearchParams({ lat: String(pin.lat), lon: String(pin.lon), format: "jsonv2", zoom: "17" });
  return getJson<{ address?: Tags }>(`${REVERSE_URL}?${params}`);
}

async function surroundings(pin: Pin): Promise<Tags[]> {
  const at = `${pin.lat},${pin.lon}`;
  // Two outputs, so that many shops cannot crowd the road out of the result.
  const query = `[out:json][timeout:10];way(around:60,${at})[highway];out tags 10;(nwr(around:250,${at})[amenity~"^(school|college|marketplace)$"];nwr(around:250,${at})[shop];way(around:150,${at})[landuse=residential];);out tags 40;`;
  const found = await getJson<{ elements: { tags?: Tags }[] }>(`${OVERPASS_URL}?data=${encodeURIComponent(query)}`);
  return found?.elements.map((e) => e.tags ?? {}) ?? [];
}

function roadType(roads: Tags[]): Site["road_type"] {
  const refs = roads.map((r) => r.ref ?? "").join(" ");
  if (/\bNH/.test(refs)) return "NH";
  return /\bSH|\bMSH/.test(refs) ? "SH" : "village";
}

function placeType(tags: Tags[]): Site["place_type"] {
  if (tags.some((t) => t.amenity === "school" || t.amenity === "college")) return "school";
  if (tags.some((t) => t.amenity === "marketplace" || t.shop)) return "market";
  return tags.some((t) => t.landuse === "residential") ? "habitation" : "other";
}

/** Best guess of the site details from OpenStreetMap. Every field can be edited. */
export async function describePlace(pin: Pin): Promise<PlaceGuess> {
  const [found, tags] = await Promise.all([address(pin), surroundings(pin)]);
  const a = found?.address ?? {};
  const roads = tags.filter((t) => t.highway);
  const road_type = roadType(roads);
  const place_type = placeType(tags);
  const mapped = Number(roads.find((r) => r.maxspeed)?.maxspeed);
  const nearSchoolOrHomes = place_type !== "other";
  const suggested = nearSchoolOrHomes ? LIMITS[place_type] : HIGHWAY_LIMITS[road_type];
  const road = a.road ?? roads.find((r) => r.name)?.name;
  const area = a.village ?? a.suburb ?? a.town ?? a.city_district ?? a.city;
  return {
    name: [road, area].filter(Boolean).join(", ").slice(0, 120),
    district: (a.state_district ?? a.county ?? a.city ?? "").replace(/ District$/i, "").slice(0, 80),
    road_type, place_type,
    limit_kmh: mapped >= 10 && mapped <= 120 ? mapped : suggested,
    limitFromMap: mapped >= 10 && mapped <= 120,
  };
}
