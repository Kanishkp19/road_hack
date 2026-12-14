"use client";

import dynamic from "next/dynamic";
import { useState } from "react";
import { locate, searchPlace, type Pin, type Place } from "@/lib/geo";

const PinMap = dynamic(() => import("./PinMap"), { ssr: false, loading: () => <div className="pinmap" /> });

function usePicker(onChange: (pin: Pin) => void) {
  const [query, setQuery] = useState("");
  const [places, setPlaces] = useState<Place[]>([]);
  const [note, setNote] = useState<string | null>(null);

  async function attempt(busy: string, task: () => Promise<string | null>) {
    setNote(busy);
    try {
      setNote(await task());
    } catch (err) {
      setNote(err instanceof Error ? err.message : String(err));
    }
  }

  const mine = () => attempt("Finding your location…", async () => {
    const found = await locate();
    onChange({ lat: found.lat, lon: found.lon });
    return `Pinned your location, accurate to about ${found.accuracy} m. Tap the map to adjust.`;
  });

  const search = () => attempt("Searching…", async () => {
    const found = await searchPlace(query.trim());
    setPlaces(found);
    return found.length ? null : "No place found. Try a village or town name, then tap the map.";
  });

  function choose(place: Place) {
    onChange({ lat: place.lat, lon: place.lon });
    setPlaces([]);
    setNote(null);
  }

  return { query, setQuery, places, note, mine, search, choose };
}

export function LocationPicker({ pin, onChange }: { pin: Pin | null; onChange: (pin: Pin) => void }) {
  const p = usePicker(onChange);
  return (
    <div className="stack">
      <div className="row">
        <button type="button" onClick={p.mine}>Use my current location</button>
        <input type="search" aria-label="Search for a place" placeholder="Or search: village, school, road"
          style={{ flex: "1 1 200px", width: "auto" }} value={p.query} onChange={(e) => p.setQuery(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); void p.search(); } }} />
        <button type="button" className="secondary" onClick={p.search} disabled={p.query.trim().length < 3}>Search</button>
      </div>
      {p.places.length > 0 && (
        <ul className="results">
          {p.places.map((place) => (
            <li key={`${place.lat},${place.lon}`}>
              <button type="button" className="secondary" onClick={() => p.choose(place)}>{place.label}</button>
            </li>
          ))}
        </ul>
      )}
      {p.note && <p className="muted" role="status">{p.note}</p>}
      <PinMap pin={pin} onPick={onChange} />
      <p className="muted">{pin ? `Pin: ${pin.lat}, ${pin.lon}` : "No pin yet. Tap the map to place one."}</p>
    </div>
  );
}
