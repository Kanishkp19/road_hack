"use client";

import { useState, type FormEvent } from "react";
import { LocationPicker } from "@/components/LocationPicker";
import { SiteFields } from "@/components/SiteFields";
import { postJson } from "@/lib/api";
import type { Pin } from "@/lib/geo";
import { siteBody } from "@/lib/siteForm";

export function NewSiteForm({ onCreated }: { onCreated: () => void }) {
  const [pin, setPin] = useState<Pin | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    try {
      await postJson("/sites", siteBody(new FormData(form), pin));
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
