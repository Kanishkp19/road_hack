import type { Stats } from "@/lib/types";

const WIDTH = 900;
const HEIGHT = 220;
const BASE = 190;
const BIN = 5;

export function Histogram({ bins, limit }: { bins: Stats["histogram"]; limit: number }) {
  if (!bins.length) return null;
  const slot = WIDTH / bins.length;
  const top = Math.max(...bins.map((b) => b.count));
  return (
    <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} width="100%" role="img" aria-label="Number of vehicles by speed, in km/h">
      {bins.map((b, i) => {
        const height = (b.count / top) * (BASE - 20);
        return (
          <g key={b.from}>
            <rect x={i * slot + 2} y={BASE - height} width={slot - 4} height={height}
              fill={b.from >= limit ? "#b91c1c" : "#1d4ed8"}>
              <title>{`${b.from}–${b.from + BIN} km/h: ${b.count}`}</title>
            </rect>
            <text x={i * slot + slot / 2} y={BASE - height - 4} textAnchor="middle" fontSize="12">{b.count || ""}</text>
            <text x={i * slot + slot / 2} y={BASE + 16} textAnchor="middle" fontSize="12">{b.from}</text>
          </g>
        );
      })}
    </svg>
  );
}
