"use client";

import { useState } from "react";
import { LocationPicker } from "@/components/LocationPicker";
import { postJson } from "@/lib/api";
import type { Pin } from "@/lib/geo";
import type { Site } from "@/lib/types";

export function SitePin({ site, onSaved }: { site: Site; onSaved: () => void }) {
  const saved = site.lat !== null && site.lon !== null ? { lat: site.lat, lon: site.lon } : null;
  const [draft, setDraft] = useState<Pin | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function save() {
    try {
      await postJson(`/sites/${site.id}/location`, draft);
      setDraft(null);
      setError(null);
      onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  }

  return (
    <section className="card stack">
      <h2>Location</h2>
      <LocationPicker pin={draft ?? saved} onChange={setDraft} />
      {draft && <button type="button" onClick={save}>Save this pin</button>}
      {error && <p className="error" role="alert">{error}</p>}
    </section>
  );
}
