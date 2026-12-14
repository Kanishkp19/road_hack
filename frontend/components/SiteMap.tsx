"use client";

import "leaflet/dist/leaflet.css";
import Link from "next/link";
import { CircleMarker, MapContainer, Popup, TileLayer } from "react-leaflet";
import { COLOURS, SCORE_TEXT, value } from "@/lib/format";
import type { Site } from "@/lib/types";

const INDIA: [number, number] = [22.5, 79];
const MAX_FIT_ZOOM = 15;

export default function SiteMap({ sites }: { sites: Site[] }) {
  const placed = sites.filter((s) => s.lat !== null && s.lon !== null);
  const points = placed.map((s): [number, number] => [s.lat!, s.lon!]);
  const view = points.length
    ? { bounds: points, boundsOptions: { maxZoom: MAX_FIT_ZOOM, padding: [48, 48] as [number, number] } }
    : { center: INDIA, zoom: 5 };
  return (
    <MapContainer className="map" {...view}>
      <TileLayer url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' />
      {placed.map((s) => (
        <CircleMarker key={s.id} center={[s.lat!, s.lon!]} radius={11}
          pathOptions={{ color: "#fff", weight: 3, fillColor: COLOURS[s.score], fillOpacity: 1 }}>
          <Popup>
            <Link href={`/sites/${s.id}`}>{s.name}</Link><br />
            {SCORE_TEXT[s.score]}
            {s.latest?.stats && <><br />{s.latest.stats.overall.n} vehicles, p85 {value(s.latest.stats.overall.p85)} km/h
              <br />{s.latest.created_at.slice(0, 10)}</>}
          </Popup>
        </CircleMarker>
      ))}
    </MapContainer>
  );
}
