import { className, p85Text, percent, value } from "@/lib/format";
import type { Stats, Summary } from "@/lib/types";

function Row({ name, s }: { name: string; s: Summary }) {
  return (
    <tr>
      <th scope="row">{name}{s.low_sample && " *"}</th>
      <td>{s.n}</td>
      <td>{value(s.mean)}</td>
      <td>{p85Text(s)}</td>
      <td>{value(s.max)}</td>
      <td>{percent(s.share_over_limit)}</td>
    </tr>
  );
}

export function StatsTable({ stats }: { stats: Stats }) {
  return (
    <div className="scroll caps">
      <table>
        <thead>
          <tr><th>Vehicles</th><th>n</th><th>Mean km/h</th><th>p85 km/h (90% interval)</th><th>Max</th><th>Over limit</th></tr>
        </thead>
        <tbody>
          <Row name="All" s={stats.overall} />
          {Object.entries(stats.by_class).map(([cls, s]) => <Row key={cls} name={className(cls)} s={s} />)}
        </tbody>
      </table>
      <p className="muted">* fewer than 50 vehicles: treat with caution.</p>
    </div>
  );
}
