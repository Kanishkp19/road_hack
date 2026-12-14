"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { Histogram } from "@/components/Histogram";
import { StatsTable } from "@/components/StatsTable";
import { API } from "@/lib/api";
import { className } from "@/lib/format";
import type { RunDetail } from "@/lib/types";
import { useApi } from "@/lib/useApi";

const MAX_STILLS = 60;
const isProcessing = (run: RunDetail) => run.status === "processing";

function Results({ run }: { run: RunDetail }) {
  const stats = run.stats!;
  const rejected = Object.entries(stats.rejected);
  return (
    <>
      {stats.warnings?.includes("lines_far") && (
        <p className="error" role="alert">
          The lines are far from the camera, so vehicles look small there and speeds are less accurate. Film again from
          closer, or draw the lines nearer the camera.
        </p>
      )}
      {stats.warnings?.includes("lines_close") && (
        <p className="error" role="alert">
          The two lines are less than 10 m apart, so small timing errors make large speed errors. 20–30 m is better.
        </p>
      )}
      <StatsTable stats={stats} />
      <Histogram bins={stats.histogram} limit={stats.limit_kmh} />
      <p className="muted">
        Not counted: {rejected.length ? rejected.map(([k, v]) => `${className(k)} ${v}`).join(", ") : "none"}. Video
        SHA-256: <code style={{ wordBreak: "break-all" }}>{stats.video_sha256}</code>
      </p>
      <p><a href={`${API}/runs/${run.id}/passages.csv`}>Download all measurements (CSV)</a></p>
      <div className="stills">
        {run.passages.slice(0, MAX_STILLS).map((p) => (
          <figure key={p.id}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`${API}/runs/${run.id}/stills/${p.id}.jpg`} loading="lazy"
              alt={`Blurred still of a ${className(p.cls)} at ${p.speed_kmh} km/h`} />
            <figcaption>{className(p.cls)} · {p.speed_kmh} km/h</figcaption>
          </figure>
        ))}
      </div>
    </>
  );
}

export default function RunPage() {
  const { id } = useParams<{ id: string }>();
  const { data, error } = useApi<RunDetail>(`/runs/${id}`, isProcessing);
  if (error) return <p className="error" role="alert">{error}</p>;
  if (!data) return <p>Loading…</p>;
  return (
    <>
      <h1>Run {data.id}: <Link href={`/sites/${data.site_id}`}>{data.site.name}</Link></h1>
      {data.status === "uploaded" && <p><Link href={`/runs/${data.id}/calibrate`}>Draw the lines</Link> to start.</p>}
      {data.status === "processing" && <p role="status">Measuring… this page updates by itself.</p>}
      {data.status === "failed" && <p className="error" role="alert">Failed: {data.error}. <Link href={`/runs/${data.id}/calibrate`}>Try again</Link></p>}
      {data.status === "done" && data.stats && <Results run={data} />}
    </>
  );
}
