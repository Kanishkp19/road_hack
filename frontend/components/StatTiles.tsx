import { percent, value } from "@/lib/format";
import type { Stats } from "@/lib/types";

export function StatTiles({ stats }: { stats: Stats }) {
  const s = stats.overall;
  const over = (speed?: number) => (speed !== undefined && speed > stats.limit_kmh ? "figure bad" : "figure");
  return (
    <div className="tiles">
      <div>
        <span className="eyebrow">85th percentile</span>
        <span className={over(s.p85)}>{value(s.p85)}<small>km/h</small></span>
        <span className="muted">{s.p85_ci90 ? `90% interval ${s.p85_ci90[0]}–${s.p85_ci90[1]}` : ""}</span>
      </div>
      <div>
        <span className="eyebrow">Mean speed</span>
        <span className={over(s.mean)}>{value(s.mean)}<small>km/h</small></span>
        <span className="muted">limit {stats.limit_kmh} km/h</span>
      </div>
      <div>
        <span className="eyebrow">Over the limit</span>
        <span className="figure">{percent(s.share_over_limit)}</span>
        <span className="muted">fastest {value(s.max)} km/h</span>
      </div>
      <div>
        <span className="eyebrow">Vehicles</span>
        <span className="figure">{s.n}</span>
        <span className="muted">{s.low_sample ? "under 50: indicative only" : "enough to report"}</span>
      </div>
    </div>
  );
}
