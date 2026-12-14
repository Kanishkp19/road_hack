"use client";

import { useState, type FormEvent } from "react";
import { LocationPicker } from "@/components/LocationPicker";
import { postJson } from "@/lib/api";
import type { Pin } from "@/lib/geo";

function toBody(form: FormData, pin: Pin | null) {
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

function SiteFields() {
  return (
    <div className="fields">
      <label>Place name<input name="name" required minLength={2} maxLength={120} placeholder="Govt. school gate, Wagholi" /></label>
      <label>District<input name="district" maxLength={80} placeholder="Pune" /></label>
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
      <label>Speed limit (km/h)<input name="limit_kmh" type="number" min={10} max={120} required placeholder="30" /></label>
    </div>
  );
}

export function NewSiteForm({ onCreated }: { onCreated: () => void }) {
  const [pin, setPin] = useState<Pin | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    try {
      await postJson("/sites", toBody(new FormData(form), pin));
      form.reset();
      setPin(null);
      setError(null);
      onCreated();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  }

  return (
    <form onSubmit={submit} className="stack">
      <SiteFields />
      <h3>Where is it?</h3>
      <p className="muted">Optional. If your video has GPS, the pin is filled in when you upload it.</p>
      <LocationPicker pin={pin} onChange={setPin} />
      <button type="submit">Add site</button>
      {error && <p className="error" role="alert">{error}</p>}
    </form>
  );
}
