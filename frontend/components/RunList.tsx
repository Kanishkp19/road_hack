import Link from "next/link";
import { value } from "@/lib/format";
import type { Run } from "@/lib/types";

const STATUS_TEXT: Record<Run["status"], string> = {
  uploaded: "Draw the lines to measure",
  processing: "Measuring…",
  done: "Measured",
  failed: "Failed, open to retry",
};

export function RunList({ runs }: { runs: Run[] }) {
  if (!runs.length) return <p className="empty">No videos yet. Upload the first one.</p>;
  return (
    <ul className="list">
      {runs.map((run) => (
        <li key={run.id}>
          <Link href={run.status === "uploaded" ? `/runs/${run.id}/calibrate` : `/runs/${run.id}`} className="item">
            <span>
              <strong>Video {run.id} · {run.label} a fix</strong>
              <span className="muted">
                {run.created_at.slice(0, 10)} · {STATUS_TEXT[run.status]}
                {run.stats && ` · vehicles: ${run.stats.overall.n}`}
              </span>
            </span>
            {run.stats?.overall.p85 !== undefined && (
              <span className="figure">{value(run.stats.overall.p85)}<small>km/h p85</small></span>
            )}
          </Link>
        </li>
      ))}
    </ul>
  );
}
