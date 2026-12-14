"use client";

import type { Change, Comparison } from "@/lib/types";
import { useApi } from "@/lib/useApi";

function Row({ name, change, scale, unit }: { name: string; change: Change; scale: number; unit: string }) {
  const show = (n: number) => `${n > 0 ? "+" : ""}${(n * scale).toFixed(1)}`;
  return (
    <tr>
      <th scope="row">{name}</th>
      <td>{show(change.delta)} {unit}</td>
      <td>{show(change.ci90[0])} to {show(change.ci90[1])}</td>
    </tr>
  );
}

export function CompareTable({ siteId }: { siteId: number }) {
  const { data } = useApi<Comparison>(`/sites/${siteId}/compare`);
  if (!data) return <p className="muted">Needs one measured “before” video and one measured “after” video.</p>;
  return (
    <>
      <div className="scroll">
        <table>
          <thead><tr><th>After minus before</th><th>Change</th><th>90% interval</th></tr></thead>
          <tbody>
            <Row name="Mean speed" change={data.change.mean} scale={1} unit="km/h" />
            <Row name="85th percentile" change={data.change.p85} scale={1} unit="km/h" />
            <Row name="Share over limit" change={data.change.share_over_limit} scale={100} unit="points" />
          </tbody>
        </table>
      </div>
      <p className="muted">
        This compares two videos. It shows the effect of a fix only if one was installed between them and traffic
        conditions were similar.
      </p>
    </>
  );
}
