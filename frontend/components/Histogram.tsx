import type { Stats } from "@/lib/types";

const WIDTH = 900;
const HEIGHT = 260;
const TOP = 40;
const BASE = 220;
const BIN = 5;
const PAD_BINS = 3;

/** Bins on a continuous axis that always includes the limit, so one bar never fills the chart. */
function spread(bins: Stats["histogram"], limit: number) {
  const counts = new Map(bins.map((b) => [b.from, b.count]));
  const froms = [...counts.keys(), Math.floor(limit / BIN) * BIN];
  const start = Math.max(0, Math.min(...froms) - PAD_BINS * BIN);
  const length = (Math.max(...froms) - start) / BIN + PAD_BINS + 1;
  return Array.from({ length }, (_, i) => ({ from: start + i * BIN, count: counts.get(start + i * BIN) ?? 0 }));
}

export function Histogram({ bins, limit }: { bins: Stats["histogram"]; limit: number }) {
  if (!bins.length) return <p className="muted">No vehicles measured.</p>;
  const all = spread(bins, limit);
  const slot = WIDTH / all.length;
  const top = Math.max(...all.map((b) => b.count));
  const limitX = ((limit - all[0].from) / BIN) * slot;
  return (
    <div className="scroll">
    <svg className="chart" viewBox={`0 0 ${WIDTH} ${HEIGHT}`} width="100%" role="img"
      aria-label={`Number of vehicles by speed in km/h; the limit is ${limit}`}>
      <line x1="0" x2={WIDTH} y1={BASE} y2={BASE} stroke="var(--line-2)" />
      {all.map((b, i) => {
        const height = (b.count / top) * (BASE - TOP);
        return (
          <g key={b.from}>
            <rect x={i * slot + 3} y={BASE - height} width={slot - 6} height={height} rx="3"
              fill={b.from >= limit ? "var(--danger)" : "var(--ink-2)"}>
              <title>{`${b.from}–${b.from + BIN} km/h: ${b.count}`}</title>
            </rect>
            {b.count > 0 && <text x={i * slot + slot / 2} y={BASE - height - 6} textAnchor="middle" fontSize="13">{b.count}</text>}
            <text x={i * slot} y={BASE + 20} textAnchor="middle" fontSize="12" fill="var(--muted)">{i ? b.from : ""}</text>
          </g>
        );
      })}
      <line x1={limitX} x2={limitX} y1="14" y2={BASE} stroke="var(--ink)" strokeWidth="2" strokeDasharray="6 5" />
      <text x={limitX + 6} y="18" fontSize="13" fontWeight="600">limit {limit}</text>
      <text x={WIDTH} y={HEIGHT - 2} textAnchor="end" fontSize="12" fill="var(--muted)">km/h</text>
    </svg>
    </div>
  );
}
