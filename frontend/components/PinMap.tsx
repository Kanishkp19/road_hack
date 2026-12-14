"use client";

import "leaflet/dist/leaflet.css";
import { useEffect } from "react";
import { CircleMarker, MapContainer, TileLayer, useMap, useMapEvents } from "react-leaflet";
import { toPin, type Pin } from "@/lib/geo";

const INDIA: [number, number] = [22.5, 79];
const PIN_ZOOM = 16;

function Controls({ pin, onPick }: { pin: Pin | null; onPick: (pin: Pin) => void }) {
  const map = useMap();
  useMapEvents({ click: (e) => { const at = e.latlng.wrap(); onPick(toPin(at.lat, at.lng)); } });
  useEffect(() => {
    if (pin) map.setView([pin.lat, pin.lon], Math.max(map.getZoom(), PIN_ZOOM));
  }, [map, pin]);
  return null;
}

export default function PinMap({ pin, onPick }: { pin: Pin | null; onPick: (pin: Pin) => void }) {
  return (
    <MapContainer className="pinmap" center={pin ? [pin.lat, pin.lon] : INDIA} zoom={pin ? PIN_ZOOM : 4}>
      <TileLayer url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' />
      <Controls pin={pin} onPick={onPick} />
      {pin && <CircleMarker center={[pin.lat, pin.lon]} radius={9}
        pathOptions={{ color: "#14171c", weight: 3, fillColor: "#f2b705", fillOpacity: 1 }} />}
    </MapContainer>
  );
}
