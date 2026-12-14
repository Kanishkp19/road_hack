"use client";

import "leaflet/dist/leaflet.css";
import { useEffect, useState } from "react";
import { CircleMarker, MapContainer, Polyline, Popup, TileLayer, Tooltip, useMap, useMapEvents } from "react-leaflet";
import { COLOURS } from "@/lib/format";
import { toPin, type Pin } from "@/lib/geo";
import { FEATURE_TEXT, MIN_TRACE_ZOOM, SEVERITY_SCORE, STATUS_SCORE, STATUS_TEXT } from "@/lib/roadcheck";
import type { CheckResult, LatLon, RoadPlan } from "@/lib/types";

const INDIA: LatLon = [22.5, 79];
const INK = "#14171c";

interface Props {
  plan: RoadPlan;
  pin: Pin | null;
  result: CheckResult | null;
  onTap: (at: LatLon) => void;
}

function Controls({ pin, onTap }: Pick<Props, "pin" | "onTap">) {
  const map = useMap();
  const [tooFar, setTooFar] = useState(false);
  useMapEvents({
    click: (e) => {
      setTooFar(map.getZoom() < MIN_TRACE_ZOOM);
      if (map.getZoom() < MIN_TRACE_ZOOM) return;
      const at = e.latlng.wrap();
      const point = toPin(at.lat, at.lng);
      onTap([point.lat, point.lon]);
    },
    zoomend: () => { if (map.getZoom() >= MIN_TRACE_ZOOM) setTooFar(false); },
  });
  useEffect(() => {
    if (pin) map.setView([pin.lat, pin.lon], MIN_TRACE_ZOOM);
  }, [map, pin]);
  return tooFar ? <p className="mapnote notice" role="status">Zoom in closer to trace accurately</p> : null;
}

function Trace({ plan }: { plan: RoadPlan }) {
  return (
    <>
      <Polyline positions={plan.road} interactive={false} pathOptions={{ color: INK, weight: 3 }} />
      {plan.road.map((at, i) => (
        <CircleMarker key={i} center={at} radius={3} interactive={false} pathOptions={{ color: INK }} />
      ))}
      {plan.features.map((f, i) => (
        <CircleMarker key={i} center={f.at} radius={8} interactive={false}
          pathOptions={{ color: INK, weight: 2, fillColor: "#f2b705", fillOpacity: 1 }}>
          <Tooltip permanent direction="top">{FEATURE_TEXT[f.kind]}</Tooltip>
        </CircleMarker>
      ))}
    </>
  );
}

function Overlay({ result }: { result: CheckResult }) {
  return (
    <>
      {result.bends.map((b) => (
        <Polyline key={b.id} positions={b.path} bubblingMouseEvents={false}
          pathOptions={{ color: COLOURS[STATUS_SCORE[b.status]], weight: 9, opacity: 0.8 }}>
          <Popup>Bend {b.id}: radius about {Math.round(b.radius_m)} m. {STATUS_TEXT[b.status]}.</Popup>
        </Polyline>
      ))}
      {result.findings.map((f, i) => (
        <CircleMarker key={i} center={[f.where.lat, f.where.lon]} radius={14} bubblingMouseEvents={false}
          pathOptions={{ color: COLOURS[SEVERITY_SCORE[f.severity]], weight: 3, fillOpacity: 0.1 }}>
          <Popup>{f.why} {f.change}</Popup>
        </CircleMarker>
      ))}
    </>
  );
}

export default function TraceMap({ plan, pin, result, onTap }: Props) {
  // Read once on mount: reopen a saved trace where it is.
  const [start] = useState(() => plan.road[Math.floor(plan.road.length / 2)]);
  return (
    <MapContainer className="map trace" center={start ?? INDIA} zoom={start ? MIN_TRACE_ZOOM : 4}
      doubleClickZoom={false}>
      <TileLayer url="https://tile.openstreetmap.org/{z}/{x}/{y}.png" maxZoom={19}
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' />
      <Trace plan={plan} />
      {result && <Overlay result={result} />}
      <Controls pin={pin} onTap={onTap} />
    </MapContainer>
  );
}
