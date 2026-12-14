import { Histogram } from "@/components/Histogram";
import { StatTiles } from "@/components/StatTiles";
import { StatsTable } from "@/components/StatsTable";
import { API } from "@/lib/api";
import { className } from "@/lib/format";
import type { RunDetail } from "@/lib/types";

const MAX_STILLS = 60;
const WARNINGS: Record<string, string> = {
  lines_far: "The lines are far from the camera, so vehicles look small there and speeds are less accurate. Film again from closer, or draw the lines nearer the camera.",
  lines_close: "The two lines are less than 10 m apart, so small timing errors make large speed errors. 20–30 m is better.",
};

function Stills({ run }: { run: RunDetail }) {
  return (
    <div className="stills">
      {run.passages.slice(0, MAX_STILLS).map((p) => (
        <figure key={p.id}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`${API}/runs/${run.id}/stills/${p.id}.jpg`} loading="lazy"
            alt={`Blurred still of a ${className(p.cls)} at ${p.speed_kmh} km/h`} />
          <figcaption><span>{className(p.cls)}</span><strong>{p.speed_kmh} km/h</strong></figcaption>
        </figure>
      ))}
    </div>
  );
}

export function RunResults({ run }: { run: RunDetail }) {
  const stats = run.stats!;
  const rejected = Object.entries(stats.rejected);
  return (
    <>
      {stats.warnings?.map((w) => WARNINGS[w] && <p key={w} className="notice" role="alert">{WARNINGS[w]}</p>)}
      <StatTiles stats={stats} />
      <section className="card stack">
        <h2>How fast vehicles went</h2>
        <Histogram bins={stats.histogram} limit={stats.limit_kmh} />
      </section>
      <section className="card stack">
        <div className="row between">
          <h2>By vehicle type</h2>
          <a href={`${API}/runs/${run.id}/passages.csv`} className="button secondary">Download CSV</a>
        </div>
        <StatsTable stats={stats} />
      </section>
      <section className="stack">
        <h2>Evidence stills</h2>
        <p className="muted">Faces and plate areas are blurred. Check each still before sharing it.</p>
        <Stills run={run} />
      </section>
      <p className="small">
        Not counted: {rejected.length ? rejected.map(([k, v]) => `${className(k)} ${v}`).join(", ") : "none"}. Video
        SHA-256: <code>{stats.video_sha256}</code>
      </p>
    </>
  );
}
