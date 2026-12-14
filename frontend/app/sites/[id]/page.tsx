"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { Badge } from "@/components/Badge";
import { CompareTable } from "@/components/CompareTable";
import { UploadForm } from "@/components/UploadForm";
import type { Run, SiteDetail } from "@/lib/types";
import { useApi } from "@/lib/useApi";

function RunItem({ run }: { run: Run }) {
  const href = run.status === "uploaded" ? `/runs/${run.id}/calibrate` : `/runs/${run.id}`;
  return (
    <li>
      <Link href={href}>Run {run.id}</Link> · {run.label} · {run.status}
      {run.stats && ` · ${run.stats.overall.n} vehicles`}
    </li>
  );
}

export default function SitePage() {
  const { id } = useParams<{ id: string }>();
  const { data, error } = useApi<SiteDetail>(`/sites/${id}`);
  if (error) return <p className="error" role="alert">{error}</p>;
  if (!data) return <p>Loading…</p>;
  return (
    <>
      <h1>{data.name} <Badge score={data.score} /></h1>
      <p className="muted">{data.district} · {data.road_type} · {data.place_type} · limit {data.limit_kmh} km/h</p>
      <h2>Runs</h2>
      <ul>{data.runs.map((run) => <RunItem key={run.id} run={run} />)}</ul>
      <h2>Upload a video</h2>
      <UploadForm siteId={data.id} />
      <h2>Suggested fixes</h2>
      {data.fixes.length === 0 && <p className="muted">Shown when a run of 50+ vehicles is over the limit.</p>}
      <ul>
        {data.fixes.map((fix) => (
          <li key={fix.id}>
            {fix.measure.en} <span className="muted">({fix.reference}; {fix.cost_note})</span>
            {fix.caution && <div className="muted">{fix.caution.en}</div>}
          </li>
        ))}
      </ul>
      <h2>Before and after</h2>
      <CompareTable siteId={data.id} />
      <h2>Letter to the District Road Safety Committee</h2>
      <p>
        <Link href={`/sites/${data.id}/letter?lang=en`}>English</Link> ·{" "}
        <Link href={`/sites/${data.id}/letter?lang=hi`}>हिन्दी</Link>
      </p>
    </>
  );
}
