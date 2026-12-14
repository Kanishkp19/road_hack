export interface Pin {
  lat: number;
  lon: number;
}

export interface Place extends Pin {
  label: string;
}

const PRECISION = 1e6;
const TIMEOUT_MS = 20_000;
const SEARCH_URL = "https://nominatim.openstreetmap.org/search";

const round = (n: number) => Math.round(n * PRECISION) / PRECISION;

export const toPin = (lat: number, lon: number): Pin => ({ lat: round(lat), lon: round(lon) });

const REASONS: Record<number, string> = {
  1: "Location permission was refused. Allow it in the browser's site settings, or tap the map instead.",
  2: "This device could not find its location. Tap the map or search for the place instead.",
  3: "Finding the location took too long. Try again outdoors, or tap the map instead.",
};

/** The device's position and its accuracy in metres; rejects with a readable reason. */
export function locate(): Promise<Pin & { accuracy: number }> {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error("This browser has no location support."));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => resolve({ ...toPin(coords.latitude, coords.longitude), accuracy: Math.round(coords.accuracy) }),
      (err) => reject(new Error(REASONS[err.code] ?? err.message)),
      { enableHighAccuracy: true, timeout: TIMEOUT_MS },
    );
  });
}

/** Look a place up in OpenStreetMap (India only). Call on an explicit user action, not per keystroke. */
export async function searchPlace(query: string): Promise<Place[]> {
  const params = new URLSearchParams({ q: query, format: "jsonv2", limit: "5", countrycodes: "in" });
  const response = await fetch(`${SEARCH_URL}?${params}`);
  if (!response.ok) throw new Error("Place search is unavailable right now. Tap the map instead.");
  const found = (await response.json()) as { lat: string; lon: string; display_name: string }[];
  return found.map((p) => ({ ...toPin(Number(p.lat), Number(p.lon)), label: p.display_name }));
}
