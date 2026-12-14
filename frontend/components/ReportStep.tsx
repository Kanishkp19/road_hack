"use client";

import Link from "next/link";
import { ProgressBar } from "@/components/ProgressBar";
import { SendLetter } from "@/components/SendLetter";
import { StatTiles } from "@/components/StatTiles";
import type { RunDetail, SiteDetail } from "@/lib/types";
import { useApi } from "@/lib/useApi";

const isProcessing = (run: RunDetail) => run.status === "processing";

function Letter({ run }: { run: RunDetail }) {
  const { data } = useApi<SiteDetail>(`/sites/${run.site_id}`);
  if (!data || !run.stats) return <p className="muted">Writing your letter…</p>;
  return <SendLetter site={data} stats={run.stats} date={run.created_at.slice(0, 10)} />;
}

export function ReportStep({ runId }: { runId: number }) {
  const { data, error } = useApi<RunDetail>(`/runs/${runId}`, isProcessing);
  if (error) return <p className="error" role="alert">{error}</p>;
  if (!data || data.status === "processing")
    return <ProgressBar title="Measuring speeds" done={data?.progress ?? null}
      note="You can leave this page open or come back later from Sites. Nothing needs to stay uploaded from your phone." />;
  if (data.status === "failed")
    return <p className="notice" role="alert">Measurement failed: {data.error}. <Link href={`/runs/${runId}/calibrate`}>Try again</Link></p>;
  if (!data.stats?.overall.n)
    return <p className="notice">No vehicle crossed both lines. <Link href={`/sites/${data.site_id}`}>Record again</Link> with the lines where traffic passes.</p>;
  return (
    <>
      <StatTiles stats={data.stats} />
      <p><Link href={`/runs/${runId}`}>See every vehicle, with photos</Link></p>
      <Letter run={data} />
    </>
  );
}
