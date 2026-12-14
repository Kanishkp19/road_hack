import type { Fix } from "@/lib/types";

export function Fixes({ fixes }: { fixes: Fix[] }) {
  if (!fixes.length) return <p className="empty">Suggestions appear once a video with 50 or more vehicles is over the limit.</p>;
  return (
    <ul className="split">
      {fixes.map((fix) => (
        <li key={fix.id} className="card stack">
          <h3>{fix.measure.en}</h3>
          <p className="muted">{fix.reference} · {fix.cost_note}</p>
          {fix.caution && <p className="notice">{fix.caution.en}</p>}
        </li>
      ))}
    </ul>
  );
}
