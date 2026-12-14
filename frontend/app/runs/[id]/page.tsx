"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { RunResults } from "@/components/RunResults";
import type { RunDetail } from "@/lib/types";
import { useApi } from "@/lib/useApi";

const isProcessing = (run: RunDetail) => run.status === "processing";

function Status({ run }: { run: RunDetail }) {
  const calibrate = `/runs/${run.id}/calibrate`;
  if (run.status === "uploaded") return <p><Link href={calibrate} className="button">Draw the lines to start</Link></p>;
  if (run.status === "processing")
    return (
      <div className="card stack" role="status">
        <h2>Measuring speeds…</h2>
        <div className="progress" />
        <p className="muted">This takes about as long as the video. The page updates by itself.</p>
      </div>
    );
  if (run.status === "failed")
    return <p className="notice" role="alert">Measurement failed: {run.error}. <Link href={calibrate}>Try again</Link></p>;
  return null;
}

export default function RunPage() {
  const { id } = useParams<{ id: string }>();
  const { data, error } = useApi<RunDetail>(`/runs/${id}`, isProcessing);
  if (error) return <p className="error" role="alert">{error}</p>;
  if (!data) return <p className="muted">Loading…</p>;
  const km = data.video_meta?.km_from_pin;
  return (
    <>
      <header className="stack">
        <p className="eyebrow"><Link href={`/sites/${data.site_id}`}>← {data.site.name}</Link></p>
        <h1>Video {data.id}: {data.label} a fix</h1>
      </header>
      {km !== undefined && (
        <p className="notice" role="alert">
          This video was recorded about {km} km from the site&rsquo;s map pin. Check you uploaded it to the right site.
        </p>
      )}
      <Status run={data} />
      {data.status === "done" && data.stats && <RunResults run={data} />}
    </>
  );
}
