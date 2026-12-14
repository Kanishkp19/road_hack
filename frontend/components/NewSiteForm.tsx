"use client";

import { useState, type FormEvent } from "react";
import { postJson } from "@/lib/api";

function toBody(form: FormData) {
  const text = (name: string) => String(form.get(name) ?? "").trim();
  const number = (name: string) => (text(name) ? Number(text(name)) : null);
  return {
    name: text("name"),
    district: text("district"),
    road_type: text("road_type"),
    place_type: text("place_type"),
    limit_kmh: Number(text("limit_kmh")),
    lat: number("lat"),
    lon: number("lon"),
  };
}

export function NewSiteForm({ onCreated }: { onCreated: () => void }) {
  const [error, setError] = useState<string | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    try {
      await postJson("/sites", toBody(new FormData(form)));
      form.reset();
      setError(null);
      onCreated();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  }

  return (
    <form onSubmit={submit}>
      <label>Place name<input name="name" required minLength={2} maxLength={120} /></label>
      <label>District<input name="district" maxLength={80} /></label>
      <label>Road type
        <select name="road_type">
          <option value="village">Village road</option>
          <option value="SH">State Highway</option>
          <option value="NH">National Highway</option>
        </select>
      </label>
      <label>What is nearby
        <select name="place_type">
          <option value="school">School</option>
          <option value="market">Market</option>
          <option value="habitation">Homes</option>
          <option value="other">Other</option>
        </select>
      </label>
      <label>Speed limit (km/h)<input name="limit_kmh" type="number" min={10} max={120} required /></label>
      <label>Latitude (optional, for the map)<input name="lat" type="number" step="any" min={-90} max={90} /></label>
      <label>Longitude<input name="lon" type="number" step="any" min={-180} max={180} /></label>
      <button type="submit">Add site</button>
      {error && <p className="error" role="alert">{error}</p>}
    </form>
  );
}
