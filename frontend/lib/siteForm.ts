import type { Pin } from "./geo";

/** The JSON body for POST /sites from a form containing SiteFields. */
export function siteBody(form: FormData, pin: Pin | null) {
  const text = (name: string) => String(form.get(name) ?? "").trim();
  return {
    name: text("name"),
    district: text("district"),
    road_type: text("road_type"),
    place_type: text("place_type"),
    limit_kmh: Number(text("limit_kmh")),
    lat: pin?.lat ?? null,
    lon: pin?.lon ?? null,
  };
}
