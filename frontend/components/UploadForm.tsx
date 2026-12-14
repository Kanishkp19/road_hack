"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { api } from "@/lib/api";
import type { Run } from "@/lib/types";

export function UploadForm({ siteId }: { siteId: number }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const body = new FormData(event.currentTarget);
      const run = await api<Run>(`/sites/${siteId}/runs`, { method: "POST", body });
      router.push(`/runs/${run.id}/calibrate`);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="stack">
      <p className="muted">
        Film from a fixed, raised spot off the road, in normal video mode (1080p, 30 or 60 fps). Do not stand on the
        carriageway.
      </p>
      <label>Video (.mp4 or .mov)<input name="video" type="file" accept=".mp4,.mov,.m4v,video/*" required /></label>
      <label>This video was taken
        <select name="label">
          <option value="before">Before a fix</option>
          <option value="after">After a fix</option>
        </select>
      </label>
      <button type="submit" disabled={busy}>{busy ? "Uploading and checking…" : "Upload video"}</button>
      {error && <p className="error" role="alert">{error}</p>}
    </form>
  );
}
