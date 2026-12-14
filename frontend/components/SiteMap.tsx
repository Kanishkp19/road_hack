"use client";

import "leaflet/dist/leaflet.css";
import Link from "next/link";
import { CircleMarker, MapContainer, Popup, TileLayer } from "react-leaflet";
import { COLOURS, SCORE_TEXT, value } from "@/lib/format";
import type { Site } from "@/lib/types";

const INDIA: [number, number] = [22.5, 79];

export default function SiteMap({ sites }: { sites: Site[] }) {
  const placed = sites.filter((s) => s.lat !== null && s.lon !== null);
  const first = placed[0];
  return (
    <MapContainer className="map" center={first ? [first.lat!, first.lon!] : INDIA} zoom={first ? 11 : 5}>
      <TileLayer url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' />
      {placed.map((s) => (
        <CircleMarker key={s.id} center={[s.lat!, s.lon!]} radius={10}
          pathOptions={{ color: COLOURS[s.score], fillOpacity: 0.8 }}>
          <Popup>
            <Link href={`/sites/${s.id}`}>{s.name}</Link><br />
            {SCORE_TEXT[s.score]}
            {s.latest?.stats && <><br />n {s.latest.stats.overall.n}, p85 {value(s.latest.stats.overall.p85)} km/h
              <br />{s.latest.created_at.slice(0, 10)}</>}
          </Popup>
        </CircleMarker>
      ))}
    </MapContainer>
  );
}
