"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { Badge } from "@/components/Badge";
import { CompareTable } from "@/components/CompareTable";
import { Fixes } from "@/components/Fixes";
import { RunList } from "@/components/RunList";
import { SitePin } from "@/components/SitePin";
import { UploadForm } from "@/components/UploadForm";
import { PLACE_TEXT, ROAD_TEXT } from "@/lib/format";
import type { SiteDetail } from "@/lib/types";
import { useApi } from "@/lib/useApi";

export default function SitePage() {
  const { id } = useParams<{ id: string }>();
  const { data, error, reload } = useApi<SiteDetail>(`/sites/${id}`);
  if (error) return <p className="error" role="alert">{error}</p>;
  if (!data) return <p className="muted">Loading…</p>;
  return (
    <>
      <header className="stack">
        <p className="eyebrow">{ROAD_TEXT[data.road_type]} · {PLACE_TEXT[data.place_type]} · {data.district || "district not set"}</p>
        <h1>{data.name}</h1>
        <div className="row"><Badge score={data.score} /><span className="muted">Speed limit {data.limit_kmh} km/h</span></div>
      </header>
      <div className="split">
        <section className="stack"><h2>Videos measured</h2><RunList runs={data.runs} /></section>
        <section className="card stack"><h2>Upload a video</h2><UploadForm siteId={data.id} /></section>
      </div>
      <section className="stack"><h2>Suggested fixes</h2><Fixes fixes={data.fixes} /></section>
      <section className="card stack"><h2>Before and after</h2><CompareTable siteId={data.id} /></section>
      <div className="split">
        <SitePin site={data} onSaved={reload} />
        <section className="card stack">
          <h2>Letter to the committee</h2>
          <p className="muted">Built from the latest measured video, ready to print or save as PDF.</p>
          <div className="row">
            <Link href={`/sites/${data.id}/letter?lang=en`} className="button">Open in English</Link>
            <Link href={`/sites/${data.id}/letter?lang=hi`} className="button secondary" lang="hi">हिन्दी में खोलें</Link>
          </div>
        </section>
      </div>
    </>
  );
}
