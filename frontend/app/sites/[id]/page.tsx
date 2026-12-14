"use client";

import { useParams } from "next/navigation";
import { Badge } from "@/components/Badge";
import { CompareTable } from "@/components/CompareTable";
import { Fixes } from "@/components/Fixes";
import { RunList } from "@/components/RunList";
import { SendLetter } from "@/components/SendLetter";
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
        {data.latest?.stats?.overall.n ? (
          <SendLetter site={data} stats={data.latest.stats} date={data.latest.created_at.slice(0, 10)} />
        ) : (
          <p className="empty">The letter is drafted once a video has measured at least one vehicle.</p>
        )}
      </div>
    </>
  );
}
